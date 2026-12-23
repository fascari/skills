# Invariants

The canonical base shape every service in this layout satisfies, whether hand built or generated from a scaffold. `go-gates arch` checks it. Universal invariants always hold and fail the gate. Objective-varying concerns are checked only when the project uses them and only warn.

## Universal invariants (ERROR)

| # | Invariant | Why |
|---|---|---|
| U1 | `internal/bootstrap/` holds base wiring (config, router, server, logger) | one composition seam, not wiring scattered in `main.go` |
| U2 | Composition goes through `cmd/{app}/modules/` or uber/fx | dependency injection is explicit and testable |
| U3 | Every `internal/app/{domain}/` has a `domain/` layer | plain business types, no framework tags |
| U4 | Use cases are per operation: `usecase/{operation}/` with `usecase.go`, `types.go`, `errors.go` | no monolithic `usecase/service.go` |
| U5 | Handlers are per operation: `handler/{operation}/` with `handler.go` and `dto.go`. `dto.go` exposes `toResponse(...)`, and `handler.go` never builds response structs inline | one endpoint per package, and mapping stays a pure testable function |
| U6 | Handlers hold the concrete use case, never a handler-local `service` or `UseCase` interface | interfaces to mock belong in the use case layer |
| U7 | No hand-written `fake*`, `stub*` or `mock*` structs in tests, because mocks come from mockery | generated doubles stay in sync |
| U8 | Handler tests assert the whole response against golden `testdata/`, with no field-by-field float asserts | missing or extra fields are caught |
| U9 | No `gock` or `http.Transport` monkeypatching | use the `httptest` upstream stub |
| U10 | Each `handler/{operation}/` owns its route: `handler.go` declares a `const path` and exposes `func RegisterRoutes(r chi.Router, h Handler)`, and the module only calls `handler.RegisterRoutes` and holds no literal route | the route lives next to its handler and the module is pure composition |

## Layout

```
cmd/{app}/
  main.go                 references bootstrap.* and modules.* only
  modules/{domain}.go     composes use cases and handlers
internal/
  bootstrap/              router.go, server.go, logger.go, config
  app/{domain}/
    domain/               entities, enums, errors.go
    usecase/{operation}/  usecase.go, types.go, errors.go, mocks/, testdata/
    handler/{operation}/  handler.go, dto.go, testdata/
    errormapping.go       one domain error code to HTTP status map
    repository/           only when the objective needs persistence
pkg/                      reusable kit: httpjson, httpparam, apperror, httperror, handlertest, logger
```

## HTTP response rendering

Success and error paths both use shared seams, with no ad-hoc JSON or status logic in a handler.

- Each handler's `dto.go` exposes `toResponse(output) Response`, plus small helpers using a generic `slices.Map` for lists. The handler calls `httpjson.Write(w, status, toResponse(output))`.
- Cross-cutting HTTP concerns live in `pkg/` once: `httpjson` (write JSON), `httpparam` (parse and bound query parameters), `apperror` (coded errors), `httperror` (`Render(w, err, Mapping)`).
- Error mapping is centralized per domain. See `http-errors.md`.

## Full-stack layout

When the service ships a browser UI served by the Go binary, the frontend is a self-contained subproject under `web/` so the repo root stays language-neutral.

```
web/
  app/              source (index.html, src/)
  static/           generated bundle, gitignored, served or embedded by Go
  package.json      with lockfile, tsconfig and build config
```

- No `package.json`, `tsconfig*` or `node_modules` at the repo root.
- The build tool's root points at `app` and its output at `../static`, and Go reads the same `web/static` path.
- The task runner calls the frontend with a prefix (`npm --prefix web run ...`) so Go commands keep running from the repo root.

## Objective-varying concerns (WARN)

Declare intent in the project's `AGENTS.md` so reviewers know a choice is deliberate.

| Concern | Baseline when used |
|---|---|
| HTTP router | `chi` with a middleware chain (request id, structured logger, recoverer) wired in `bootstrap` |
| Logging | one structured logger (`log/slog`, zap, zerolog or a kit logger) |
| Dependency injection | `cmd/{app}/modules` constructor wiring, or fx, consistent across domains |
| Persistence | a `repository/` layer whose tests are integration tests with YAML fixtures, with side effects asserted through an `assert/` package |
| External HTTP | a typed client in `internal/{svc}client`, tested through the `httptest` upstream stub with golden fixtures under `internal/app/{domain}/test/e2e/{operation}/` |
| Events and async | only when the objective requires it, never speculative |

## Test baseline

Prefer the cheapest tier that proves the behavior. Unit tests dominate, while integration and e2e tests cover wiring and external contracts. See `go-testing` for the rules of each tier.

- **Unit:** pure and fast, generated mocks for collaborators, factories in `_test.go` or a `<pkg>test` sibling, whole-object assertions, no I/O.
- **Handler:** a real use case with mocked collaborators through a reusable handler test suite, asserting the whole JSON against an embedded golden file.
- **External HTTP:** a local `httptest.Server` upstream stub that records requests and serves per-route golden bodies.
- **Integration and e2e:** a generic harness drives the assembled router against the upstream stub, with a real database and YAML fixtures when persistence is in scope. One package per HTTP operation. Files carry `//go:build integration` when they reach a real database, and no tag when every upstream is a local `httptest` server.
