---
name: go-concurrency
description: Go concurrency rules. Load when writing or reviewing goroutines, channels, mutexes, errgroup or WaitGroup, context cancellation, producer and consumer code, or tests that use the race detector.
---

# Go concurrency

Use channels to coordinate work and mutexes to protect shared state. Pick by what is being solved: handing values between goroutines or signalling calls for a channel, while guarding memory several goroutines touch calls for a mutex.

## Every goroutine can be stopped and waited on

A goroutine with no channel, no `context.Context` and no `sync.WaitGroup` or `errgroup` tying it to its caller leaks the moment the caller returns. Nothing can observe whether it finished, panicked or still runs.

```go
// Bad: fire and forget
go worker.Run()

// Good: cancel it, wait for it, observe its error
g, ctx := errgroup.WithContext(ctx)
g.Go(func() error {
    return worker.Run(ctx)
})
if err := g.Wait(); err != nil {
    return err
}
```

Start no goroutine from `init()`. It runs before `main`, before flags are parsed, before the program decided it wants that goroutine. A loop that serves a channel selects on `ctx.Done()` so cancellation ends it.

```go
for {
    select {
    case <-ctx.Done():
        return
    case msg := <-c.messages:
        c.handle(ctx, msg)
    }
}
```

## The sender owns the channel

The producer creates the channel, sends, and closes it. Encode that in the types so the compiler enforces it: the producer takes `chan<- T` and does `defer close(ch)`, the consumer takes `<-chan T` and drains with `for range`. Closing from the receiver then fails to compile.

Cancellation reaches the producer through `select` on `ctx.Done()`. The deferred `close` still runs, so the consumer's `range` ends instead of blocking forever.

## Buffer size is a wait contract

Capacity 0 makes send and receive wait for each other. Capacity N lets the producer run ahead by at most N values. Choose it for the waiting behavior you want, not as a speed knob.

## Compose with the caller

A `Run` function starts the producer as the only `errgroup` worker and consumes on the caller's goroutine. A second completion channel and a separate consumer goroutine are redundant with `errgroup.Wait`.

A buffered completion signal does not protect memory. Data written by one goroutine and read by another still needs a mutex or a channel handoff, and `go test -race` is how you check it.

## A panic in a goroutine ends the process

`recover` works only in the goroutine that panicked. A server's recover middleware covers the request goroutine and nothing that goroutine starts, so a panic in work started inside a request ends every session. `sync.WaitGroup.Go` documents it as "The function f must not panic", and `errgroup` neither recovers nor forwards a panic.

Contain it where the goroutine starts and turn it into the error of that unit of work. Capture the stack inside the goroutine, since it is gone after the recover.

```go
func safely(f func() error) (err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("panic: %v\n%s", r, debug.Stack())
        }
    }()
    return f()
}

for i, u := range urls {
    wg.Go(func() {
        errs[i] = safely(func() error { return fetch(ctx, u) })
    })
}
wg.Wait()
```

Test it: one unit of work panics, its error comes back, the other units finish and the process survives.

## Testing

- Run concurrent code under `go test -race`.
- Do not test language channel semantics (closed and nil channel behavior, blocking rules). Those belong to the Go spec and add no regression value to your package.
- A deliberate race or copylocks anti-example must not fail the default suite. Read `references/race-fixtures.md` before adding one.

## References

- Read `references/race-fixtures.md` when adding an anti-example that must fail the race detector or vet.
- Read `references/sequential-feed-progress.md` when consuming an ordered, cursor-based feed (poll since a cursor, apply in order, advance).

Done when each goroutine has an owner that can stop and wait for it and contains its own panic, each channel has exactly one closer, and the package passes `go test -race`.

Enforced by go-gates: a goroutine with no `recover()` (S18, warning), `init()` side effects, `os.Exit` and `log.Fatal` outside `main` (revive deep-exit), `go vet` copylocks, `go test -race`.

Sources: the [`sync.WaitGroup.Go` doc](https://pkg.go.dev/sync#WaitGroup.Go), the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) (Apache-2.0), [Effective Go](https://go.dev/doc/effective_go) and the Go blog post ["Share Memory By Communicating"](https://go.dev/blog/share-memory-by-communicating).
