# Comments

Default: no comments. Names and structure explain the code. Four kinds stay:

1. **Intent.** The why is not derivable from structure: a business rule, a deliberate trade-off, a decision that would look wrong without context.
2. **Consequence.** The obvious alternative would break something non-local (concurrency, ordering, an external contract).
3. **Foreign code.** A call into third-party, generated or legacy code whose behavior no renaming can explain.
4. **Contract.** A caller must know it and neither the name nor the signature shows it: a precondition, ownership, ordering, or what an error or a zero value means.

- A comment takes at most two lines. When it needs more, the code or the interface carries too much, so change that first.
- Keep a comment only when it is true. Before stating what an API guarantees, read its documentation and confirm that this call meets the conditions.
- A comment that excuses a hidden failure or a confusing name is a request to fix the code.
- Being exported is not a reason for a doc comment. When the project's own linter forces one, run it on the real files, add comments only where it flags them, and write the shortest one that fits a kind above.
- Write plain prose. Join clauses with `and`, `so` or `because`, never with a semicolon or an em dash.
- A test needs none. Its name and its subtest strings say what it does, so no Arrange, Act and Assert markers either.

```go
// Bad: restates the name
// FindByID finds a loan by ID.
func (r Repository) FindByID(ctx context.Context, id string) (Loan, error)

// Good: a contract the signature cannot show
// Execute is safe to retry, because the catalog drops a repeated reservation id.
func (u UseCase) Execute(ctx context.Context, in Input) (Output, error)
```

Done when each comment the change adds is true, is one of the four kinds and takes at most two lines. Delete every other one.

Source: *Clean Code* by Robert C. Martin, chapter 4.
