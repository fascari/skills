<!-- go-skills:start -->
## Go skills

Go version: 1.22. Check command: `bash .agents/skills/go-gates/scripts/check.sh --all`.

- Writing or editing `.go` files: load `go-style`; load `go-errors` when creating or handling errors; load `go-modern` for idioms.
- Writing or editing `*_test.go`, fixtures or mocks: load `go-testing`.
- Goroutines, channels, locks or context cancellation: load `go-concurrency`.
- Adding, moving or splitting packages or files: load `go-design`.
- After changes: run the `go-gates` check before reporting done.
- Review: run `review-change`; it uses `go-review` for Go standards.
<!-- go-skills:end -->
