---
name: go-design
description: Go package and file design. Load every time a change creates a package or a file, and when splitting one, naming a package, choosing where a type lives, deciding dependency direction between packages, or reviewing package boundaries.
---

# Go package design

Before the first file, write the list of files to create, the types in each and the one role of each file. A file or a type whose role needs "and" is two. `codebase-design` names the smells to look for in that list.

## Packages

- A package is named for what it provides (`clock`, `money`), never for what it holds. The linter rejects `utils`, `common`, `misc` and `types`, and misses `helpers`, `shared`, `base`, `core` and `model`, which are just as wrong.
- Programs depend on application code, application code on infrastructure, infrastructure on small kit packages, never the reverse.
- When `go-gates` reports a domain that imports another, declare the interface in the domain that needs it, with its own types, and write the adapter in the composition root. Moving the shared type to a common package only hides the coupling.
- Outside `internal/app/`, the gate knows the domains only from the `Domains:` line that `setup-go-skills` records. Without it, prove the direction with `go list -f '{{.ImportPath}}: {{.Imports}}' ./...`.

## Files

- The public handle and its constructor sit in the file named after the package.
- Errors sit in `errors.go`.
- A type sits in the file of what it models, with its methods. `go-gates` rejects `types.go` and `utils.go`, and accepts `types.go` only for the contract of a use case.

Done when each file has one role, no import breaks the direction, and the import list was read rather than assumed.

For a layered service layout with fixed package locations, see `go-service-architecture`.

Sources: Bill Kennedy's ["Design Philosophy On Packaging"](https://www.ardanlabs.com/blog/2017/02/design-philosophy-on-packaging.html) and ["Package Oriented Design"](https://www.ardanlabs.com/blog/2017/02/package-oriented-design.html).
