# End-to-end HTTP tests

Applies when testing an assembled HTTP service from its public edge. Vocabulary: an integration test exercises one adapter against real infrastructure, and an e2e test drives the whole service with every upstream stubbed. A service with no database of its own has e2e tests and no integration tests, so do not label an e2e test "integration" to match a folder name.

An e2e test drives the assembled router (real handlers, real use cases, a real downstream client) against a stubbed upstream. It sees what a production caller sees and never reaches into internals to assert state.

## Location

One package per HTTP operation, never one monolithic suite file.

```
internal/lending/test/
├── lendingsuite/suite.go      domain suite: router, upstream stub, drive helpers
└── e2e/
    └── checkout/
        ├── checkout_test.go
        └── testdata/
            ├── upstream/      what the stubbed upstream serves
            ├── response/      golden HTTP response body
            └── payload/       request body for write operations
```

Keep one generic, dependency-free harness per repository, built on `net/http/httptest`: an upstream stub server, an API server, `GET` and `POST` helpers returning `Response{Status, Body}`, and `RequireJSON(status, golden, response)`. The harness absorbs the boilerplate. Add no HTTP-assertion library such as `httpexpect`.

When the service has real infrastructure behind it, tag every file `//go:build integration`. When it can run in-process (an `httptest` fake per upstream, an in-memory fake for a cache, the real router chain), the suite needs no tag and no Docker.

```go
func (s *CheckoutSuite) TestCheckout_ShouldReturnLoan() {
    s.UpstreamServes(s.ReadFile("testdata/upstream/book.json"))

    resp := s.POST("/v1/loans", s.ReadFile("testdata/payload/checkout.json"))

    s.RequireJSON(http.StatusCreated, s.ReadFile("testdata/response/loan.json"), resp)
}
```

## Rules

- **Assert the whole body against a golden file**, never field by field. A test that reads in-memory state to check fields bypassed the handler layer and is not e2e, so move that assertion to a unit test of the layer it exercises.
- **Act and assert are separate statements.** The call returns a value, and each assertion is a method with no return value. Do not chain assertions off the call.
- **Wait at the HTTP boundary** when an async pipeline drives the state: poll a read endpoint with a ticker until a deadline. Never use a fixed `time.Sleep`.
- **Test idempotent replay** for any domain that retries or replays upstream messages: deliver the same payload twice and assert the observable response is unchanged.
- **A request no route matches fails the test.** That makes "the upstream was not called" free, so scenarios never assert zero hits.
- **Do not duplicate coverage across layers.** Adapter edge cases (status mapping, malformed bodies, timeouts) are unit-tested at the adapter. The e2e scenario proves wiring and what the caller sees, once per behavior.

## Base suite

- The suite owns the lifecycle and test packages embed it. A package declares `type XSuite struct{ e2e.Suite }` with `Test` methods, and one `TestX` runs it with testify's `suite.Run`. The base boots the app in `SetupSuite`, resets stubs and caches in `SetupTest`, and releases everything with `t.Cleanup`.
- Use one suite per test file. A suite that needs another boot configuration goes in its own file.
- Keep the shared suite limited to what several consumers use. A helper serving one test package lives beside that package's scenario file.
- Test files hold only scenarios: stub the upstream, act, assert. Wiring, request building, decoding, golden comparison and transport live in the suite package.
- Build the app through the production entry points, from an env file with placeholders for stub addresses. Adding an upstream then adds lines to the env file and no suite code.
- The env file defines every variable the CI env file defines. A missing one is read from the developer's shell and makes the suite depend on the machine.
- Compare whole results with goldens embedded per test package (`//go:embed testdata`), so any extra or missing field fails with a diff. Regenerate golden files with an `-update` flag instead of writing them by hand.
- Prove a scenario can fail. After the suite is green, break the behavior it guards (unregister a handler, drop a middleware, accept an extra input), watch it go red, then restore. A mutation that does not compile proves nothing, so make it compile.

Done when each operation has its own package, every response is checked against a golden file, and each scenario has been seen failing once.
