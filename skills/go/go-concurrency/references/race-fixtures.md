# Intentional race fixtures

Use this when a package needs an anti-example that must fail `-race` or `go vet` on purpose, for teaching or for proving a check works, without breaking the default suite.

## Why not `testdata/`

The go tool ignores `testdata/`. Go code placed there never reaches `go list ./...`, `go vet` or the linter, so an anti-example hidden there is also invisible to every check that would run it. Reserve `testdata/` for static assets read with `embed` or `os.ReadFile`.

## Use build tags in sibling packages

Put each anti-example in its own sibling package behind a `//go:build` tag named after the package. Without the tag, `./...` does not list the package, so the default suite stays green. With the tag, the check fails the way you intend.

```go
//go:build racefix

package racefix
```

```bash
go test -race -tags racefix ./internal/channels/racefix
go test -race -tags unprotected ./internal/counter/unprotected
go vet -tags mutexcopy ./internal/counter/mutexcopy
```

Document the exact command next to the package so a reader can reproduce the failure.

Done when `go test ./...` passes without tags and each tagged command fails for the stated reason.
