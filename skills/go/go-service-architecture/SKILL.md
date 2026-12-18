---
name: go-service-architecture
description: Opt-in profile for Go HTTP services built as domains with a use case and a handler per operation, an explicit composition root and a shared kit. Load only when the project already uses this layout or the user asks to adopt it.
---

# Go service architecture (opt-in profile)

This is one opinionated layout for HTTP services, not a Go standard. Apply it only when the project already follows it or the user asks to adopt it. In any other codebase, follow that codebase's structure and use `go-design` for package boundaries.

## The layout

```
cmd/{app}/
  main.go                 boots only: bootstrap.* and modules.*
  modules/{domain}.go     composes use cases and handlers
internal/
  bootstrap/              config, router, server, logger
  app/{domain}/
    domain/               entities, enums, errors.go; no framework tags
    usecase/{operation}/  usecase.go, types.go, errors.go
    handler/{operation}/  handler.go, dto.go
    errormapping.go       one domain error code to HTTP status map
    repository/           only when persistence is needed
pkg/                      reusable kit packages
```

## The rule that holds it together

Dependencies point inward: `cmd` to `internal/app` to `internal` to `pkg`. A domain never imports another domain. Shared concepts move to infrastructure, or domains coordinate through the composition root.

Each layer owns one representation and none leaks:

| Type | Lives in | Never appears in |
|---|---|---|
| Domain type | `domain/` | no restriction, it is the shared type |
| Model (storage tags) | `repository/` | use case, handler, domain |
| DTO (JSON tags) | `handler/{operation}/` | use case, repository, domain |

Business rules live in the domain or use case layer. Handlers only parse and respond. Repositories only persist and load.

## Working in the layout

1. Locate the domain and operation you are changing. Create a new domain only for a concept with its own lifecycle, rules and tables.
2. Make the change in the owning layer.
3. Run the gate against the project root and fix every `ERROR`:

```bash
go run github.com/fascari/go-gates/cmd/go-gates@v0.1.0 arch <repo-root>
```

Exit 0 means no universal invariant is violated, exit 1 means at least one `ERROR`, and a `WARN` flags an optional concern to confirm. Through `go run`, a nonzero exit prints `exit status N` and exits 1, so read that line. The gate costs no tokens, so run it before asking for any model review.

Done when the gate exits 0 and no model, DTO or storage type crossed a layer boundary.

## References

- Read `references/layers.md` when adding or reviewing domain, use case, repository or handler code.
- Read `references/wiring.md` when changing the composition root, bootstrap or dependency injection.
- Read `references/http-errors.md` when adding a domain error or mapping errors to HTTP responses.
- Read `references/invariants.md` when the gate reports a failure, or when scaffolding a service.
- Error philosophy is in `go-errors`, tests in `go-testing`, general package design in `go-design`.

Sources: *Clean Architecture* by Robert C. Martin, *Domain-Driven Design* by Eric Evans and "Package Oriented Design" by Bill Kennedy.
