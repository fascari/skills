---
name: go-style
description: Go style and idioms for writing or editing Go code. Load for naming, receivers, control flow, interfaces, value vs pointer semantics, function signatures, struct literals, options and comments in .go files.
---

# Go style

Baseline: the Google and Uber Go style guides (see Sources), Google first on conflict. This skill holds the project emphasis points and the judgment calls a linter cannot make.

## Naming

- File names carry no underscores except `_test.go`. Generated files follow their generator.
- Package names are one lowercase word that says what the package provides. Name the capability (`clock`, `money`), not a bucket (`utils`, `helpers`, `common`, `model`).
- Do not repeat the package in a symbol: `widget.New()`, not `widget.NewWidget()`.
- Receivers are 1 to 2 letters, an abbreviation of the type, identical across all methods.
- Name length scales with the distance between declaration and use. Unexported helpers read as one word or a short phrase, so `isLoanEligibleForExtension` becomes `isExtendable`, because scope and the signature carry the precision. Exported symbols far from their callers may be longer.
- No `Get` or `Set` prefix: `Name()`, not `GetName()`. Use `Compute` or `Fetch` when the call is expensive or remote.
- Variables carry no type or role qualifier: `users`, not `userSlice`, and `err`, not `fetchErr`, unless two errors share a scope. Constants carry no `k` prefix.
- Imports form three groups, standard library, third-party, then this module. Alias an import only when its package name differs from its path.

## Control flow

Return early and write no `else`. When a condition has several clauses or encodes a business decision, name it with an explanatory boolean, or a method on the domain type when the rule belongs there.

```go
isRenewable := loan.Status == domain.StatusActive &&
    loan.DueAt.After(now) &&
    !loan.Cancelled
if isRenewable {
    return loan.Renew(now)
}

if loan.IsRenewable(now) {
    return loan.Renew(now)
}
```

Make the general path cover edge cases. If you write `if len(x) == 0` or `if isFirst` only to skip the algorithm, first check whether the algorithm already handles it.

## Interfaces

- Define an interface where it is used, small and focused, one method when the consumer needs one. Accept interfaces, return structs.
- Pass an interface by value, not a pointer.
- Add `var _ Interface = (*Impl)(nil)` when nothing else forces the compiler to check the implementation.
- Keep embedded types out of public structs. Embedding leaks the embedded type's methods into your API. Wrap it in an unexported field and expose the surface on purpose.
- Call only methods of your receiver, its fields, your arguments and objects you created. A chain `a.B().C()` couples the caller to distant structure, so ask the direct dependency instead.

## Values and mutation

- Use value receivers. Use a pointer only when the struct holds a mutex or is mutated by design, when it exceeds about 64 bytes and is copied often, or when `nil` carries meaning.
- Return a new value instead of mutating: `func (c Config) WithTimeout(t time.Duration) Config`.
- Copy a slice or map when you store one passed in and when you return an internal one, unless exposing a mutable view is the point.
- Return `nil` for "no results". Distinguish `null` from `[]` only where an external JSON contract requires it.
- Prefer pure functions. A package-level variable that is set once at startup is fine, but one that is mutated at runtime is shared state, so inject the dependency.
- Wire state in an explicit constructor instead of `init()`. An `init` you cannot avoid is deterministic and does no I/O.

## Functions

- A function either changes state or returns a value. One exception: `Create` may return the entity so the caller gets store-assigned ids and timestamps. Say so in a doc comment.
- Keep a function to one responsibility. Inline logic that is clear and not reused. Extract when it is complex or reused. Skip helpers under 5 lines that add indirection.
- Replace a flag argument with two functions. Give any literal at a call site that the reader cannot decode a name: a struct field, or an inline comment.
- A function takes at most 3 parameters. Beyond that, use an options struct with named fields.
- When a constructor has optional parameters that will keep growing, use functional options (`NewClient(addr, WithTimeout(5*time.Second))`). Use a plain options struct when the fields are required or rarely change.

## Struct literals and ranges

- Name every field and put each on its own line. A one-field literal may stay on one line.
- Never collapse a function or closure body onto its signature line, even for one return or one `t.Cleanup`.
- Range over a named variable, never a call or iterator chain such as `slices.Sorted(maps.Keys(m))`. Assign the result first so the loop header only names what it walks.

## APIs you call

Run `go doc` on each standard library or dependency symbol before its first use in the package and meet every precondition it states at the call site. The doc outranks a skill idiom.

## Comments

Default to none. Read `references/comments.md` before writing or keeping any comment, doc comment or package comment.

## References

- Read `references/api-contracts.md` before using a new external symbol.
- Read `references/declarations.md` when grouping `type`, `const` and `var` declarations or defining enums.
- Other topics live in `go-concurrency`, `go-errors`, `go-design` and `go-modern`.

Done when every rule above that applies to the change is satisfied, each new external API meets its preconditions and the project's lint is clean.

Enforced by go-gates: predeclared identifiers, receiver and initialism naming, sentinel prefixes, `errors.Is` over `==`, comma-ok assertions, import groups, `init()`, mutable globals, `any`, one-line bodies and literals.

Sources: the [Google Go Style Guide](https://google.github.io/styleguide/go/), the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) (Apache-2.0) and *A Philosophy of Software Design* by John Ousterhout.
