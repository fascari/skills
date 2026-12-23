---
name: go-concurrency
description: Go concurrency rules. Load when writing or reviewing goroutines, channels, mutexes, errgroup or WaitGroup, context cancellation, producer and consumer code, or tests that use the race detector.
---

# Go concurrency

**Every goroutine has an owner that can stop it and wait for it.** One that nothing cancels or waits for leaks when its caller returns, and nobody learns whether it finished or failed.

**Cancellation reaches every wait.** A loop, a send, a receive and a wait for a free slot select on `ctx.Done()`. A cancelled batch stops and says so, rather than failing each item that is left.

```go
select {
case slots <- struct{}{}:
case <-ctx.Done():
    return ctx.Err()
}
```

**In a server, a goroutine contains its own panic.** `recover` works only in the goroutine that panicked, so a recover middleware does not cover work a request starts, and one panic ends every session. In a command-line program, letting it crash can be right. `go-gates` warns about each goroutine with no `recover`, so answer the warning either way.

```go
func safely(f func() error) (err error) {
    defer func() {
        if r := recover(); r != nil {
            err = fmt.Errorf("panic: %v\n%s", r, debug.Stack())
        }
    }()
    return f()
}

g, ctx := errgroup.WithContext(ctx)
g.Go(func() error {
    return safely(func() error {
        return worker.Run(ctx)
    })
})
return g.Wait()
```

Test it: one unit of work panics, its error comes back and the other units finish.

Run the gates with `--race`, which the default run leaves out.

- Read `references/race-fixtures.md` when adding an anti-example that must fail the race detector or vet.
- Read `references/sequential-feed-progress.md` when consuming an ordered, cursor-based feed.

Done when each goroutine has an owner that stops it and waits for it, each blocking wait ends on cancellation, each `recover` warning has an answer, and the tests pass with `--race`.

Source: the [`sync.WaitGroup.Go` doc](https://pkg.go.dev/sync#WaitGroup.Go).
