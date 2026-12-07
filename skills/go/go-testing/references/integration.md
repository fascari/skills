# Integration tests

Applies when a test exercises one adapter (repository, queue client) against real infrastructure. Examples assume testify suites, GORM and YAML fixtures; adapt names to your stack.

## Tag

Tag every integration file:

```go
//go:build integration
```

Run them with `go test -tags integration ./...`. The default suite never needs Docker or a database.

## Suite shape

```go
//go:build integration

type RepositorySuite struct {
    testsuite.Suite
    repo repository.Repository
}

func TestRepositorySuite(t *testing.T) { testsuite.Run(t, &RepositorySuite{}) }

func (s *RepositorySuite) SetupSuite() {
    s.Suite.SetupSuite()
    s.Suite.ConfigureFixtures("default")
    s.repo = repository.NewRepository(s.DB)
}

func (s *RepositorySuite) TestFindByID_ShouldReturnLoanWhenExists() {
    got, err := s.repo.FindByID(context.Background(), testdata.LoanID)
    s.Require().NoError(err)
    s.Require().Equal(testdata.ActiveLoan(), got)
}
```

Fixtures are static YAML under `testdata/fixtures/<name>/`:

```yaml
- id: '2a8fa59d-cab7-47d8-ad07-c45b4d1d1279'
  member_id: MEM001
  status: active
```

## Fixture lifecycle

The suite reloads fixtures once per `Test...` method, not per subtest. Subtests inside one method share database state, so a mutation in row N is visible in row N+1.

- Write a separate `Test...` method for each scenario that creates, updates or deletes. Each starts from fresh fixtures and can reuse the same rows.
- Use a table only when every row targets isolated records (different ids, different codes). State that independence in the case names.
- Read-only and rejected cases are safe in a table because they mutate nothing.

```go
// Bad: rows mutate the same record, so later rows are forced onto other records
func (s *Suite) TestUpdate_ShouldAdjustRelatedRecord() { /* table of mutating rows */ }

// Good: separate methods, fresh fixtures, same rows
func (s *Suite) TestUpdate_ShouldAdjustWhenOverlapping()   { /* ... */ }
func (s *Suite) TestUpdate_ShouldNotAdjustWhenNoConflict() { /* ... */ }
```

## Database assertions

Never write a raw query inline in a test body. Verify side effects through a helper in a dedicated `assert/` package; YAML stays in `testdata/`, Go helpers do not.

```
internal/lending/repository/
├── testdata/fixtures/
└── repositorytest/assert/loan.go
```

Each helper takes `t *testing.T` and the database handle first, calls `t.Helper()` first, asserts with `require`, and has a name that reads as a sentence (`LoanReturned`).

```go
func LoanReturned(t *testing.T, db *gorm.DB, loanID string) {
    t.Helper()
    var status string
    err := db.Raw("SELECT status FROM loans WHERE id = ?", loanID).Scan(&status).Error
    require.NoError(t, err)
    require.Equal(t, string(domain.StatusReturned), status, "loan %s should be returned", loanID)
}
```

Call the helper from the test body or from a table closure; which one is a readability choice. Delegating to the helper is not optional.

Done when every integration file carries the build tag, no mutating table shares rows across cases, and no test body contains a raw query.
