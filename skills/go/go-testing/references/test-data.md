# Test data

Applies to any Go project. Factory layout uses a neutral library domain (Book, Member, Loan).

## Factory or literal

Extract a named factory when either trigger holds:

- **Reuse.** More than one test, subtest or package needs the value. A factory called once is indirection with nothing to amortise it.
- **Complexity.** The value is an entity, aggregate or nested composite whose literal would bury the one field the test is about.

Otherwise inline the literal, multiline with one field per line, next to the case name. When an input's relevant properties are not obvious, fix that with a descriptive case name, not a separate file. Keep comparing full structures.

## JSON

JSON longer than one line goes in a `testdata/` file read through `embed`, never in a multi-line Go string or constant. This holds for inputs, stub responses and expected results alike. One-line JSON may stay inline.

## Where factories live

Not in `testdata/`. The go tool ignores that directory, so Go code there never reaches `go vet` or the linter. Reserve `testdata/` for static assets read through `embed` or `os.ReadFile`.

Put the factories of an entity in the test file of that entity (`loan_test.go` holds `ActiveLoan`), where every test of the package sees them. A test file that holds only factories has no test, so `go-gates` rejects it. When several packages need them, create a sibling helper package named `<pkg>test`, as `net/http/httptest` does in the standard library.

## Layout

In a helper package, name each file after the entity it constructs, never by role (`inputs.go`, `expected.go`, `errors.go` are wrong).

```
pkg/lending/
├── loan.go
├── loan_test.go              tests of Loan and the Loan factories
├── member.go
├── member_test.go            tests of Member and the Member factories
└── testdata/
    └── receipt.pdf           static assets only
```

When several packages share the factories, promote them to a sibling package with the same one-file-per-entity layout (`lendingtest/loan.go`, `lendingtest/member.go`).

Each entity file:

- holds every factory the tests need for that entity, in every state
- keeps the constants (ids, mock timestamps) its entity owns
- does not split inputs from expected outputs.

Name a factory for the specific state it builds, not just the type.

```go
const (
    LoanID   int64 = 1
    MemberID int64 = 10
)

func ActiveLoan() domain.Loan {
    return domain.Loan{
        ID:       LoanID,
        MemberID: MemberID,
        Status:   domain.StatusActive,
    }
}

func ReturnedLoan() domain.Loan {
    return domain.Loan{
        ID:       LoanID,
        MemberID: MemberID,
        Status:   domain.StatusReturned,
    }
}
```

Split one entity across files only when the file grows large or the variants are conceptually distinct. Entities used across several domains move to one shared factory package with the same one-file-per-entity rule.

Done when no test builds a composite value that clears a trigger inline, and no Go code lives under `testdata/`.

Source: the Go wiki page [Test Comments](https://go.dev/wiki/TestComments), section "Identify the Input".
