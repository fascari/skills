# Wiring

Applies to the composition root. Examples use uber/fx, but the invariant (explicit composition, nothing wired in `main`) holds for constructor wiring without fx as well.

## Where wiring lives

```
cmd/{entrypoint}/
├── main.go            references bootstrap.* and modules.* only
└── modules/
    ├── {domain}.go    one file per business domain
    └── types.go       shared parameter types such as RouterParams

internal/bootstrap/
├── config.go          fx.Module("config", ...)
├── database.go        fx.Module("database", ...)
├── logger.go          Logger() fx.Option
├── router.go          fx.Module("router", ...)
├── server.go          fx.Module("server", ...)
└── {infra}.go         one file per infrastructure concern
```

## main.go

`main.go` contains no `fx.Provide` or `fx.Invoke` calls. It lists modules and nothing else.

```go
func main() {
    fx.New(
        bootstrap.Logger(),
        bootstrap.Config,
        bootstrap.Database,
        bootstrap.Server,
        modules.Member,
        modules.Loan,
    ).Run()
}
```

Anything a test needs to assemble the service lives outside `main`, because `main` cannot be imported. Logger initialization happens inside `bootstrap.Logger()`.

## bootstrap

- Each file exports one `fx.Module("name", ...)` variable, or a `func() fx.Option` for the logger.
- It wires infrastructure only: config, database, cache, message broker, HTTP or gRPC server, external clients.
- Business logic never goes in bootstrap.

```go
var Cache = fx.Module("cache",
    fx.Provide(cache.NewClient),
)
```

## modules

Each domain file exports one `fx.Options(...)` variable named after the domain, built from three parts:

```go
var Loan = fx.Options(
    loanFactories,    // fx.Provide(repository, use cases, handlers)
    loanDependencies, // fx.Provide(adapters that satisfy use case interfaces)
    loanInvokes,      // fx.Invoke(register routes)
)
```

- `{domain}Factories`: `fx.Provide(repository.New, usecase.New, handler.NewHandler)`.
- `{domain}Dependencies`: `fx.Provide(func(repo X) usecase.SomeInterface { return repo })`.
- `{domain}Invokes`: `fx.Invoke(func(p RouterParams, h handler.Handler) { handler.RegisterRoutes(p.APIRouter, h) })`.

A module's `Register` calls each handler's `RegisterRoutes` and never contains a literal route such as `r.Get("/loans", ...)`. The route lives next to the handler that serves it.

## Router parameters

Inject named router values through an `fx.In` struct:

```go
type RouterParams struct {
    fx.In
    Router    *chi.Mux   `name:"main"`
    APIRouter chi.Router `name:"api"`
}
```

## Transactions at the wiring layer

This is the only place outside the repository where the transaction helper is imported. When the use case needs atomic writes across repositories, pass the concrete transaction manager here.

```go
repo := repository.NewRepository(db)
tx := dbtx.NewTransactionManager(db)
uc := usecase.NewUseCase(repo, tx)
```

Without transactions the wiring is `usecase.NewUseCase(repo)`.
