# Declarations

## Group by family, not by keyword

A repo whose lint config enforces its own grouping, such as `grouper` or `decorder` with its counts on, follows that config. The rules below apply where nothing does.

Group declarations that belong to one semantic family. The unit of grouping is the domain family, not `type`, `const` or `var`. A file with two unrelated types gets two blocks or two plain declarations, never one block merged because both are types.

```go
const (
    StatusActive   Status = "ACTIVE"
    StatusReturned Status = "RETURNED"
)

var ErrNotFound = errors.New("not found")

type (
    Status string
    Loan   struct { ... }
)
```

The Uber guide states the boundary: group related declarations only. The standard library follows it, and the compiler's syntax package declares several separate `type (` blocks in one file, one per AST family.

Skip the block for a one-off declaration. A block adds an indentation level, so moving a declaration in or out rewrites every line of it and `gofmt` realigns the whole block when a longer name arrives. The reader's gain has to pay for that diff cost.

## Ordering

Optional house convention: use `decorder` with `dec-order` on, `dec-num-check` off.

```bash
decorder -disable-dec-num-check ./...
```

`dec-num-check` allows one `const`, `var` or `type` statement per file, which forces unrelated declarations into one block and contradicts the family rule. This is a readability convention, not a language rule: neither [Effective Go](https://go.dev/doc/effective_go) nor the [Google guide](https://google.github.io/styleguide/go/) takes a position, and the Go source tree itself often declares a `func` before its first `type`. Argue it on readability only and drop it in a repo that settled on something else.

## Enums start at one

An uninitialized numeric enum is `0`. If a valid value is also `0`, "set to the first value" and "never set" look identical. Start at `1`, or reserve `0` for a real unknown state.

```go
type Status int

const (
    StatusUnknown Status = iota
    StatusPending
    StatusActive
)
```

Sources: the [Uber Go Style Guide](https://github.com/uber-go/guide/blob/master/style.md) ("Group Similar Declarations", "Start Enums at One") and the [Google Go Style Guide](https://google.github.io/styleguide/go/).
