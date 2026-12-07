# Layers

Examples use a neutral library domain (loan, catalog, member).

## Domains

A domain is a bounded context that owns one business capability: its entities, rules, errors and data access.

- It models a real business concept (`loan`, `catalog`, `member`) and owns its tables, validation and state transitions.
- Other parts interact with it through its use cases, never its internals.
- It is testable without standing up another domain.

Boundaries:

- No imports between domains at the same level. `loan` must not import `catalog`. To coordinate, use events, a shared infrastructure package, or orchestration from the wiring layer.
- A concept two domains need (money, audit, pagination) belongs in `internal/` or `pkg/`.
- Domain logic never leaks into handlers or repositories.

Create a domain when the concept has its own lifecycle, its own rules and tables, and could be owned by someone who need not understand the others. Use a sub-package instead when it is a supporting detail of an existing domain or would hold one entity with no behavior.

## Data flow

Domain types are the shared language. Each layer keeps its own representation concerns:

```
Handler (DTO <-> domain) -> UseCase (domain) -> Repository (domain <-> model)
```

- **Domain** (`domain/`): pure business types with no `json`, `gorm` or other framework tags. Typed constants over magic strings. Business rules and validation live here. Errors live in `errors.go` at the domain root.
- **Model** (`repository/`): storage-tagged structs, internal to the repository. The repository accepts domain types, converts inside, and returns domain types through a `ToDomain()` method.
- **DTO** (`handler/{operation}/`): request and response structs with `json` tags, internal to the handler.

```go
// Wrong: the repository returns its model
func (r Repository) FindByID(ctx context.Context, id string) (loanModel, error)

// Right: it converts internally
func (r Repository) FindByID(ctx context.Context, id string) (domain.Loan, error) {
    var m loanModel
    if err := r.db.WithContext(ctx).First(&m, "id = ?", id).Error; err != nil {
        return domain.Loan{}, err
    }
    return m.ToDomain(), nil
}
```

## Use case layer

- Define `Repository` and `TransactionManager` as local interfaces. Do not import the repository package or the transaction helper.
- Use domain types as input and output for simple CRUD. Define input and output types inside the use case package when the output is custom.
- Orchestrate domain logic and repository calls. Hold no business rules of your own.

```go
type (
    Repository interface {
        Save(ctx context.Context, loan domain.Loan) error
    }

    TransactionManager interface {
        WithTransaction(ctx context.Context, cb func(ctx context.Context) error) error
    }

    UseCase struct {
        repository         Repository
        transactionManager TransactionManager
    }
)
```

## Repository layer

- Pass `ctx` to the ORM with `.WithContext(ctx)`.
- Never call the ORM's own transaction helpers directly.
- Convert with `ToDomain()`.

| Use case has a `TransactionManager`? | Repository holds | Database access |
|---|---|---|
| No | plain `*gorm.DB` | `r.db.WithContext(ctx)` |
| Yes | embedded `dbtx.BaseRepository` | `r.DB(ctx)`, which joins the transaction carried by the context |

Without a transaction there is nothing to join, so the base repository is only overhead.

## Handler layer

One operation, one handler package: `handler/{operation}/` with `handler.go` and `dto.go`. Each owns its DTOs. A shared `handler.go` with several endpoint methods is acceptable only for a spike or a generated scaffold example.

A handler parses the request, validates the DTO, calls the operation's use case and encodes the response. Register routes with `RegisterRoutes` in the handler package.

Handlers hold the concrete use case, never a handler-local `UseCase` interface. That interface serves only test doubles, which mock the wrong layer, and the use case is never swapped at runtime. Use case interfaces belong in the use case layer, and handler tests build a real use case over mocked repositories.

```go
// Right
type Handler struct {
    useCase usecase.UseCase
}

// Wrong: an interface added only so the handler can be mocked
type UseCase interface {
    Execute(ctx context.Context, in Input) (domain.Loan, error)
}
```

```go
// Handler test: real use case, mocked repository
repo := ucmocks.NewLoanRepository(t)
repo.EXPECT().FindByID(mock.Anything, "loan-1").Return(loan, nil)

h := getloan.NewHandler(getloanuc.NewUseCase(repo))
```
