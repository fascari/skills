# Mock generation

Applies when the project generates mocks with mockery (v2 `--all` mode) and uses testify.

## Configuration

Keep one minimal root `.mockery.yaml` with global defaults only. Do not list packages or interfaces in it, and do not set per-package `dir` or `outpkg`. Adding an interface then never edits central config.

```yaml
with-expecter: true
case: snake
disable-version-string: true
issue-845-fix: true
```

Each file that declares interfaces carries its own directive at the top:

```go
//go:generate mockery --all --case=snake --disable-version-string --with-expecter
```

- One directive per interface-owning file. `--all` mocks every interface of that package into a local `mocks/` subpackage.
- Generate with `go generate ./...`, wired as the project's `mocks` task. Do not write a bespoke invocation that parses a `packages:` block.
- In this mode mocks have no `Mock` prefix and files are snake case: interface `Catalog` produces `mocks/catalog.go`, type `mocks.Catalog`, constructor `mocks.NewCatalog(t)`.

## Usage

- Set expectations through the `EXPECT()` builder. Do not use `mock.On()`.
- Pass `mock.Anything` for `context.Context` parameters only. Pass the whole expected value for the rest, so a wrong write fails.
- Create the mock with its constructor and `t`, so unmet expectations fail the test on cleanup.
- Never hand-write a fake, stub or mock struct for an interface. Generated doubles stay in sync with the interface, while hand-written ones drift.

```go
repo := mocks.NewRepository(t)
repo.EXPECT().FindByID(mock.Anything, loantest.LoanID).Return(loantest.ActiveLoan(), nil)
repo.EXPECT().Save(mock.Anything, loantest.RenewedLoan()).Return(nil)
```

A test that only checks what a mock returns tests the mock. Assert on the behavior of the unit that consumed it.

Source: the [mockery documentation](https://vektra.github.io/mockery/).
