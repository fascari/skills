---
name: go-testing
description: Conventions for writing and reviewing Go tests. Load when creating or editing *_test.go files, table-driven tests, mocks, test data, fixtures, integration or end-to-end tests, or when deciding what to test.
---

# Go testing

`go-style` holds the three preferences that matter most here: each test fails against a plausible wrong implementation (10), the critical path is tested with its failed writes (11) and values are compared whole (12). `go-gates` fails `assert`, single-line table rows, `time.Sleep`, test files with no test or no source file of the same name, and an untagged test that opens a database or a remote address.

## What to test

List the plausible wrong implementations first: a dropped check, an error answered as success, two swapped fields, the first write kept when the second fails. Write one test for each that would hurt a user, and no second test for a branch another one covers.

After the suite is green, break the critical path once (drop the check, return nil in place of the error) and see a test fail. Then restore it.

## Naming

- Functions read `TestSubject_ShouldOutcome`, with an underscore before `Should`. For a method the subject is `Type_Method`, as in `TestLoan_Renew_ShouldExtendDueDate`. Subtests read `"should outcome when condition"`.
- The outcome holds for every row of a table. A name past about 50 characters means a qualifier belongs in the subtest name.
- Ticket ids stay out of names. The gate misses one written in a table's `name` field.

## Where a test runs

- **Default suite:** no tag, and no database, remote network or system service. A local `httptest` server is fine.
- **Integration:** `//go:build integration` for a real database, a remote address or a system service.
- Code under test takes its clock as a dependency and never calls `time.Now()` itself.

A test file is named after its source file, and a tagged one may take another name because the default suite already uses that one. Helpers and factories live in the test file of the entity they build, or in a `<pkg>test` package when several packages use them.

## References

- Read `references/mocks.md` when generating or editing mocks.
- Read `references/test-data.md` when extracting factories, adding `testdata/` files or JSON payloads.
- Read `references/integration.md` when writing tests against a database or other real infrastructure.
- Read `references/e2e-http.md` when testing an assembled HTTP service from its public edge.

Done when each plausible wrong implementation on the critical path has a test that was seen failing.

Sources: Fowler's [Test Coverage](https://martinfowler.com/bliki/TestCoverage.html), Google's [Test Behaviors, Not Methods](https://testing.googleblog.com/2014/04/testing-on-toilet-test-behaviors-not.html) and Kent Beck on [how deep to test](https://stackoverflow.com/a/153565).
