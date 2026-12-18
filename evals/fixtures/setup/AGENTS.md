<!-- go-skills:start -->
## Go skills

Go version: 1.22. Check command: `go-gates check --all`, as the `go-gates` skill describes. No waivers.

- Writing or editing `.go` files: load `go-style`, `go-errors` when creating or handling errors, and `go-modern` for idioms.
- Writing or editing `*_test.go`, fixtures or mocks: load `go-testing`.
- Goroutines, channels, locks or context cancellation: load `go-concurrency`.
- Creating, moving or splitting a package or file: load `go-design`.
- After changes: run `go-gates` before reporting done.
- Review: run `review-change`, which uses `go-review` for Go standards.
<!-- go-skills:end -->
