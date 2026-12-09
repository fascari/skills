---
name: go-design
description: Go package and file design. Load every time a change creates a package or a file, and when splitting one, naming a package, choosing where a type lives, deciding dependency direction between packages, or reviewing package boundaries.
---

# Go package design

A package provides a capability. It does not contain a category of things. If you struggle to name a package, it is not focused on one purpose. If its name describes what it holds instead of what it provides, restructure it.

## Names

Name a package for what it provides. These names are never acceptable: `utils`, `helpers`, `common`, `misc`, `shared`, `base`, `core`, `types`, `model`. They become dumping grounds and create project-wide coupling.

| Instead of | Use | Because it provides |
|---|---|---|
| `utils/money.go` | `money/` | monetary operations |
| `helpers/filter.go` | `filter/` | filtering |
| `common/clock.go` | `clock/` | a time abstraction |
| `types/pagination.go` | `paginator/` | pagination logic |

## Files inside a package

A package is one unit and its files keep it readable. When a file grows large or mixes roles, split it into cohesive files of the same package, each named for its role.

- One file per cohesive role. Group a type with its constructor, methods and helpers.
- A type lives in the file of the resource it models: `users.go` holds `User` and `FetchUser`, and `Options` sits beside `New` in `client.go`. There is no `types.go`. Only errors get their own file (`errors.go`), and a small unexported helper used by several files may too.
- Keep the public handle and its lifecycle in the file that shares the package name.
- Splitting files changes no behavior, exported symbol or import.
- `main` only boots: read config, build the logger and infrastructure, call an importable composition function, serve. Anything a test needs to assemble the service lives outside `main`, because `main` cannot be imported.

If you cannot name a file for a single role, the logic probably belongs in another package.

## Dependency direction

Dependencies point inward: programs depend on application code, application code on infrastructure, infrastructure on small kit packages, never the reverse.

- Application domains do not import each other. When two domains share logic, extract the concept into an infrastructure package, or define interfaces on the consumer side and let the composition root connect them.
- An orchestration loop that coordinates a low-level adapter with application state, such as a feed poller driving an HTTP adapter and a state engine, gets its own package. It depends downward on the adapter and inverts its dependency on the application through consumer-side interfaces. Embedding it in the adapter couples infrastructure to the application.
- A provisional path in a plan or design note does not override these boundaries.

## No single point of dependency

A shared "common types" package that many packages import couples the whole project, since any change can break unrelated code.

- Define types next to the code that uses them.
- Decouple with interfaces.
- Accept some duplication over tight coupling.
- Keep domain types in the domain's own package, not in a shared one.

## Review checklist

When creating or reviewing a package, confirm each item:

1. **Location.** It sits where its layer's import rules say it should.
2. **Dependencies.** It imports only from allowed layers, and any cross-level import is justified.
3. **Policy.** A kit or infrastructure package sets no application policy (logging framework, config format, specific database).
4. **Name.** It says what the package provides.
5. **Focus.** It solves one problem.
6. **Portability.** A kit package could be reused in another project unchanged.

Done when every item holds for each package touched.

For a layered service layout with fixed package locations and import rules, see `go-service-architecture`. For general module and interface design, see `codebase-design`.

Sources: Bill Kennedy's ["Design Philosophy On Packaging"](https://www.ardanlabs.com/blog/2017/02/design-philosophy-on-packaging.html) and ["Package Oriented Design"](https://www.ardanlabs.com/blog/2017/02/package-oriented-design.html).
