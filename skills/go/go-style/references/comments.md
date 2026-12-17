# Comments

Default: no comments. Code explains itself through naming and structure. A comment is a failure to express intent in code, tolerated only in these three categories:

1. **Intent.** The why is not derivable from structure: a business rule, a deliberate trade-off, a decision that would look wrong without context.
2. **Consequence.** The obvious alternative would break something non-local (concurrency, ordering, an external contract).
3. **Foreign code.** A call into third-party, generated or legacy code whose behavior cannot be made self-explanatory by renaming.

Everything else is noise: restating a name, mandated comments, changelog or journal comments (version control has the history), position markers, closing-brace comments, and comments that compensate for code that should be rewritten.

## Rules

- Write no package doc comment. The package name is the documentation.
- Document an exported symbol only when its name alone cannot convey purpose or usage. Being exported is not a reason.
- Put no inline comments in function bodies outside the three categories.
- When the project's own linter forces a comment to exist (for example revive's `exported` rule with no config), write the shortest comment that satisfies it, in one of the three categories where possible. A comment that only restates the name is still a defect.
- Measure what the linter forces by running the real lint on the real files, never on a comment-stripped copy. A grouped `var (...)` or `const (...)` block needs a comment on each exported name. Add comments only where that run flags them, because unexported symbols, struct fields and an `Error` method on an error type never need one for the linter.
- Write comments as plain prose. Join clauses with `and`, `so` or `because`, never with a semicolon, a colon or an em dash.

```go
// Bad: restates the name
// FindByID finds a loan by ID.
func (r Repository) FindByID(ctx context.Context, id string) (Loan, error)

// Bad: narrates what and how
func (r Repository) Save(ctx context.Context, in Loan) error {
    // Validate input
    if in.ID == "" { ... }
    // Save to database
    return r.db.WithContext(ctx).Create(&in).Error
}

// Good: explains a non-obvious rule
// Members with a staff card skip the loan limit, per the lending policy.
if member.HasStaffCard { limit = unlimited }

// Good: the name is enough, no comment
type Params struct {
    Input []int64
}

// Good: the godoc adds what the name cannot
// Execute sends the reservation request to the catalog service.
func (u UseCase) Execute(ctx context.Context, in Input) (Output, error)
```

Done when each comment the change adds sits in one of the three categories and each doc comment says what its name does not. Delete every other one before reporting done.

Source: *Clean Code* by Robert C. Martin, chapter 4.
