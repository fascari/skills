---
name: go-testing
description: Conventions for writing and reviewing Go tests. Load when creating or editing *_test.go files, table-driven tests, mocks, test data, fixtures, integration or end-to-end tests, or when deciding what to test.
---

# Go testing

## Quality bar

Every unit test is fast, independent, repeatable, self-validating and timely.

- **Fast.** No I/O, sleep or real network. A test that needs a database or a network is an integration test behind `//go:build integration`.
- **Independent.** Each test arranges its own mocks and data. Order never matters.
- **Repeatable.** Inject the clock. Code under test never calls `time.Now()` directly.
- **Self-validating.** Use `require` for every assertion in plain tests. A failing `assert` lets the test continue and cascade into nil panics. Testify suite methods (`s.Equal`, `s.Require()`) already stop on failure.
- **Timely.** Write the test with the code.

## Naming

- Functions read `TestSubject_ShouldOutcome`, with an underscore before `Should`. For a method the subject is `Type_Method`, as in `TestLoan_Renew_ShouldExtendDueDate`. Subtests read `"should outcome when condition"`.
- The predicate describes the observable outcome and holds for every row of a table. If rows assert opposite behaviors, split the function or use a neutral predicate.
- Keep the predicate short. Drop context the group already implies and implementation detail. A name past about 50 characters means a qualifier belongs in the subtest name.
- Name scenarios by behavior. Ticket ids never appear in test names, fixtures or payload filenames. Put an essential real-world identifier in a comment next to the fixture.
- When a field has a production format (UUID, prefixed code), use that format with a numeric suffix (`MEM001`, `MEM002`) instead of `member-A`, taken from the code or fixtures.
- Primary and foreign keys come from a named constant or a factory output. Leave a key you do not care about at zero.
- Give same-type fields distinct values so a swap fails.

## File placement

A test file matches its source file: `loan.go` pairs with `loan_test.go`. Use `package loan` for whitebox access instead of creating `export_test.go`. Name no test file after a feature, a ticket, an implementation detail or a role: a file with no `Test` function (`consts_test.go`) is not a test, so constants and helpers live in the test file that uses them.

## Table-driven or individual

Use a table when cases share setup, act and assert and differ only in input and output. Use separate functions when cases need different mocks or state, or when a table would need `setup`, `mockBehavior` and `customAssert` fields on most rows. Readability decides.

Write every row as a multiline literal: one field per line, aligned, closing brace on its own line.

```go
tests := []struct {
    name     string
    quantity int
    want     float64
}{
    {
        name:     "should return zero for small loans",
        quantity: 2,
        want:     0,
    },
}
```

## Assertions

Compare against a complete expected value. Field-by-field checks silently miss new fields and obscure intent.

```go
// Bad
require.Len(t, got, 1)
require.Equal(t, "BOOK001", got[0].BookID)

// Good
require.Equal(t, []domain.Loan{ActiveLoan()}, got)
```

## Comments

Test names, subtest strings and variable names are the documentation. Write no doc comments and no Arrange/Act/Assert markers. Add one only when the behavior is non-obvious and the comment explains why the test is built that way.

## What to test

Choose tests by what breaks the business when it is wrong. Coverage finds untested code and is not a target: chasing it yields tests that run code without constraining behavior.

Cover the critical path: the happy path, the few cases that change what a caller sees, rules that protect security or money, and transaction rollback on writes. For each test ask which plausible wrong implementation it fails against.

- Test behaviors, not methods: name tests for outcomes, and give a method with no business rule none. Assert what a caller observes through the public API, never which internal function ran.
- Skip a second test for a branch another test covers, one row per bound of a range check, and tests of shared helpers or library behavior.
- Skip code that only copies fields, wires collaborators or returns a constant. First check whether the type system can make the mistake impossible.
- Keep a unit test in its layer. Prove a mapping or a client through its own interface with mocks, never by starting a server, an SDK session or a fake upstream: that is an integration test.
- Never write a tautology: if a stub returning the expected value would pass the test, delete it. Enum parse round trips are tautologies unless the parser transforms input (case folding, aliases).
- A surviving mutant on a critical-path suite is acceptable. Name it in the report, add no test to chase it.

Done when every kept test fails against a plausible wrong implementation and none restates its subject.

## References

- Read `references/mocks.md` when generating or editing mocks.
- Read `references/test-data.md` when extracting factories, adding `testdata/` files or JSON payloads.
- Read `references/integration.md` when writing tests against a database or other real infrastructure.
- Read `references/e2e-http.md` when testing an assembled HTTP service from its public edge.
- Use `go-modern` for idioms in test files.

Enforced by go-gates as failures: `assert` calls, single-line table rows, `export_test.go` and `_internal_test.go` files, and hand-written doubles when the project generates mocks. `time.Sleep` in a test file fails through golangci `forbidigo`. Reported as warnings: `time.Now` in tests, bare integer keys, ticket ids in names.

Sources: [Google Go Style Guide](https://google.github.io/styleguide/go/), Fowler's [Test Coverage](https://martinfowler.com/bliki/TestCoverage.html), Google's [Test Behaviors, Not Methods](https://testing.googleblog.com/2014/04/testing-on-toilet-test-behaviors-not.html) and Kent Beck on [how deep to test](https://stackoverflow.com/a/153565).
