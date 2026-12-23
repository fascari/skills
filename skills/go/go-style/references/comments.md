# Comments

Write none. Names, types and structure explain the code. After writing, delete each comment and put it back only when a reader would then get the code wrong. Three kinds can pass that test:

1. **Intent.** A business rule or a deliberate trade-off that would look like a mistake without its reason.
2. **Consequence.** The obvious alternative would break something elsewhere, such as ordering, concurrency or an external system.
3. **Foreign code.** A third-party or legacy behavior that no renaming can explain.

- State the reason in the comment, with `because`, `so`, `otherwise`, `unless` or `until`. `go-gates` fails one without it. When there is no true reason to write, delete the comment, and never add the word to get past the gate.
- At most two lines. When it needs more, change the code or the interface first.
- What a type, field, constant, error or function is belongs in its name. Rename it instead of describing it.
- What a caller must know belongs in the signature, a type or an error. Comment it only when none of them can carry it, as one of the three kinds.
- Keep it only when it is true. Before stating what an API guarantees, read its documentation and confirm that this call meets the conditions.
- A comment that excuses a hidden failure or a confusing name is a request to fix the code.
- Being exported is not a reason. Only when the project's own linter demands a doc comment, recorded as `Doc comments: required by the linter`, write one line where it flags, or unexport the name.
- A test has none. Its name and its subtest strings say what it does.
- Write plain prose, with no semicolon or em dash.

```go
// Bad: describes the name
// Hold is a book reserved by a member.
type Hold struct

// Bad: describes the error
// ErrShelfClosed means the shelf is closed.
var ErrShelfClosed = errors.New("shelf closed")

// Good: a reader would add a retry limit without it
// Execute is safe to retry, because the catalog drops a repeated reservation id.
func (u UseCase) Execute(ctx context.Context, in Input) (Output, error)
```

Done when every comment the change adds is one of the three kinds, true, and has its reason in at most two lines.

Source: *Clean Code* by Robert C. Martin, chapter 4.
