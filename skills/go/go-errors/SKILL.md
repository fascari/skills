---
name: go-errors
description: Error handling rules for Go code. Load when returning, wrapping, creating or comparing errors, deciding whether to log or return, designing error types, or converting external numeric input into narrower integer types.
---

# Go errors

`go-style` holds the preferences: an error names its operation (4), absence and failure are different answers (5) and a log helps to diagnose without a secret (6). `go-gates` fails an error that is logged and returned, a swallowed one, an empty value returned as success and a comparison with `==`. This skill holds the rest.

- An error dropped with `_ =` is a decision. Drop one only when nothing could act on it, such as closing a file that was only read.
- Give a struct error an `Is` method when callers match it with `errors.Is` by type.

```go
func (e ErrNotFound) Is(target error) bool {
    _, ok := target.(ErrNotFound)
    return ok
}
```

- Prove an external number finite and in range before it narrows (`float64` to `int64`, `int64` to `int32`), once, at the boundary that can reject it, and check the sign before rounding. The linter sees integer to integer only, so a float passes unnoticed. Read `references/numeric-narrowing.md` before writing or reviewing such a conversion, or any comparison of a float with an integer maximum.

For services that map errors to HTTP codes, see `go-service-architecture`.

Done when every dropped error has a reason, and every external number is validated before it narrows.

Sources: the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) (Apache-2.0) and Dave Cheney's ["Don't just check errors, handle them gracefully"](https://dave.cheney.net/2016/04/27/dont-just-check-errors-handle-them-gracefully).
