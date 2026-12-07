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
- The predicate describes the observable outcome and holds for every row of a table. If rows assert opposite behaviors, split the function or use a neutral predicate (`ShouldDispatchByAvailability`).
- Keep the predicate short. Drop context the group already implies and drop implementation detail (`ShouldCallFilteredRepoMethod`). A name past about 50 characters means a qualifier belongs in the subtest name.
- Name scenarios by behavior. Ticket ids never appear in test names, fixtures or payload filenames. Put an essential real-world identifier in a comment next to the fixture.
- When a field has a production format (UUID, prefixed code), use that format with a numeric suffix (`MEM001`, `MEM002`) instead of `member-A`.
- Primary and foreign keys come from a named constant or a factory output. Leave a key you do not care about at zero.
- Give fields of the same type distinct values so a swap between them fails.

## File placement

A test file matches its source file: `loan.go` pairs with `loan_test.go`. Add to the existing test file. Use `package loan` for whitebox access instead of creating `export_test.go`. Name no test file after a feature, a ticket or an implementation detail.

## Table-driven or individual

Use a table when cases share setup, act and assert and differ only in input and output. Use separate functions when cases need different mocks or state, or when a table would need `setup`, `mockBehavior` and `customAssert` fields on most rows. Readability decides.

Write every row as a multiline literal: one field per line, aligned, closing brace on its own line. This holds for one-field rows too.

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
require.Equal(t, "book-1", got[0].BookID)

// Good
require.Equal(t, []domain.Loan{ActiveLoan()}, got)
```

## Comments

Test names, subtest strings and variable names are the documentation. Write no doc comments and no Arrange/Act/Assert markers. Add a comment only when all three hold: the behavior is non-obvious, the comment explains why the test is built that way, and removing it would force the reader to trace business logic.

## What to test

Cover the critical path: the happy path, the few cases that change what a caller sees, rules that protect security or money, and transaction rollback on writes. For each test ask which plausible wrong implementation it fails against.

- Skip a second test for a branch another test covers, one row per bound of a range check, and tests of shared helpers or library behavior.
- Skip code that only copies fields, wires collaborators or returns a constant. First check whether the type system can make the mistake impossible.
- Never write a tautology: if a stub returning the expected value would pass the test, delete the test. Enum parse round trips are tautologies unless the parser transforms input (case folding, aliases, format parsing).
- A surviving mutant on a critical-path suite is acceptable. Name it in the report and do not add tests to chase it.

Done when every kept test fails against a plausible wrong implementation and none restates its subject.

## References

- Read `references/mocks.md` when generating or editing mocks.
- Read `references/test-data.md` when extracting factories, adding `testdata/` files or JSON payloads.
- Read `references/integration.md` when writing tests against a database or other real infrastructure.
- Read `references/e2e-http.md` when testing an assembled HTTP service from its public edge.
- Use `go-modern` for idioms in test files.

Enforced by go-gates: `time.Sleep` and `time.Now` in unit tests, hand-written fake, stub or mock structs, bare integer primary keys, ticket ids in test names, `assert` calls, single-line table rows, `export_test.go` and `_internal_test.go` files.

Sources: [Google Go Style Guide](https://google.github.io/styleguide/go/).
