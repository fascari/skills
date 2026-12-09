---
name: go-errors
description: Error handling rules for Go code. Load when returning, wrapping, creating or comparing errors, deciding whether to log or return, designing error types, or converting external numeric input into narrower integer types.
---

# Go errors

## Log or return, never both

Handle an error once. Return it with context and let one boundary (a handler, a job runner, `main`) log it, or log it where nothing above can act, such as a background job. Logging and then returning makes every layer print the same failure.

```go
// Bad
log.Error("failed to find loan", "error", err)
return err

// Good
return fmt.Errorf("finding loan %s: %w", id, err)
```

## Wrap with the failed operation

Add context that names the operation and the input that identifies it, and keep the cause with `%w`: `fmt.Errorf("finding member by id %s: %w", id, err)`. Do not repeat words like "failed to" at every layer.

Shared kit and infrastructure packages, the ones reused across domains, return the root cause unwrapped and never panic. They do not know the operation the caller is running, so the calling layer adds that context.

## Typed errors

Use a sentinel (`ErrNotFound`) when the caller only needs identity. Use a struct error when the caller needs data, and give it an `Is` method so `errors.Is` matches on type.

```go
type ErrNotFound struct{ ID string }

func (e ErrNotFound) Error() string {
    return fmt.Sprintf("not found: %s", e.ID)
}

func (e ErrNotFound) Is(target error) bool {
    _, ok := target.(ErrNotFound)
    return ok
}
```

Compare with `errors.Is`. Extract a typed error with `errors.AsType[T](err)` on Go 1.26 and later, or `errors.As` before it. Never use `==` or a type switch on a wrapped error.

For services that map errors to HTTP codes, error code constants and per-domain mappings belong to `go-service-architecture`.

## No silent zero values

When `err == nil`, the returned value is valid and usable. A lookup that finds nothing returns an explicit not-found error, never `Loan{}, nil`. A zero struct is indistinguishable from a real empty entity, so every caller would need defensive checks the compiler cannot enforce.

```go
// Bad
if errors.Is(err, store.ErrRecordNotFound) {
    return domain.Loan{}, nil
}

// Good
if errors.Is(err, store.ErrRecordNotFound) {
    return domain.Loan{}, ErrNotFound{ID: id}
}
```

## Error is a failure channel

A returned `error` means "this failed and the caller must handle it". Do not use the error position to hand back state the caller merely reads, and do not return blind pairs such as `(bool, error)` where the second value is an attribute of one result. Return a small value type that names each field.

```go
type ConnectionStatus struct {
    Connected bool
    LastError error
}

type StatusSource interface {
    Status() ConnectionStatus
}
```

Define that value type where its consumer owns it (the use case or port). If a lower adapter must stay free of app imports, keep its primitive signature and bridge to the richer type in the composition root with a small unexported adapter. Do not make infrastructure import an application type to fix a readability smell.

## Numeric input at a trust boundary

A value from an external feed, request body, queue payload or config file must be proven finite and in range before any narrowing conversion (`float64` to `int64`, `int64` to `int32`). Validate once at the boundary that owns rejection, reuse its existing rejection path, and trust the value afterwards. Read `references/numeric-narrowing.md` before writing or reviewing such a conversion, especially one that compares a float against an integer maximum.

Done when no function logs and returns the same error, no shared kit or infrastructure package wraps an error or panics, no success path returns a zero value for a missing result, and every external number is validated before it narrows.

Enforced by go-gates: `errors.Is` over `==` (errorlint), integer narrowing (gosec G115), unchecked errors (errcheck).

Sources: the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) (Apache-2.0), [Effective Go](https://go.dev/doc/effective_go) and Dave Cheney's ["Don't just check errors, handle them gracefully"](https://dave.cheney.net/2016/04/27/dont-just-check-errors-handle-them-gracefully).
