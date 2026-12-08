# HTTP errors

Applies when a service maps domain errors to HTTP responses. The kit packages named here (`apperror`, `httperror`) are part of this layout's shared kit, so substitute your project's equivalents. General error philosophy is in `go-errors`.

## Domain error codes

Define code constants in `errors.go` at the domain root and create coded errors through the kit:

```go
// internal/app/loan/errors.go
package domain

const (
    ErrCodeLoanNotFound          = "error_loan_not_found"
    ErrCodeInvalidStatusTransition = "error_invalid_status_transition"
    ErrCodeBusinessValidation    = "error_business_validation"
)
```

```go
return apperror.New(domain.ErrCodeLoanNotFound, "loan %s not found", id)

if apperror.As(err, domain.ErrCodeLoanNotFound) {
    // handle not found
}
```

When an error carries typed data beyond a code and message, use a struct error with an `Is` method (see `go-errors`).

## One mapping per domain

Every domain has exactly one map from error code to HTTP status, rendered through the reusable `httperror.Render`. A per-operation mapping file duplicated across `handler/{op}/` packages is a violation.

- Per-operation handlers: the single mapping lives at the domain root, `internal/app/{domain}/errormapping.go`.
- A single handler package: `internal/app/{domain}/handler/errormapping.go`.

```go
var ErrorMapping = httperror.Mapping{
    domain.ErrCodeLoanNotFound:            http.StatusNotFound,
    domain.ErrCodeBusinessValidation:      http.StatusUnprocessableEntity,
    domain.ErrCodeInvalidStatusTransition: http.StatusUnprocessableEntity,
}
```

Handlers render through it:

```go
result, err := h.useCase.Execute(ctx, input)
if err != nil {
    return httperror.Render(ctx, w, err, httperror.WithMapping(ErrorMapping))
}
return httpjson.Write(w, http.StatusOK, toResponse(result))
```

## Resolution order

`Render` resolves the status in this order:

1. Built-in defaults: record not found is 404, duplicate entry is 409.
2. The domain mapping.
3. Fallback: 500.

## Status conventions

| Category | Status | Use when |
|---|---|---|
| Entity not found | 404 | the resource does not exist |
| Validation failure | 400 | invalid input, missing fields, bad format |
| Business rule violation | 422 | valid syntax that breaks a domain rule |
| State conflict | 409 | duplicate, concurrent modification, invalid transition |
| System failure | 500 | missing request context, unexpected errors |

Every error produces the same body:

```json
{ "code": "error_loan_not_found", "message": "loan abc-123 not found" }
```

`Render` owns logging: 5xx at ERROR, 4xx at WARN. Handlers and use cases therefore only return the error (see the log-or-return rule in `go-errors`).

## Adding a domain error

1. Add the code constant to `internal/app/{domain}/errors.go`.
2. Raise it with `apperror.New(code, message)` where the failure occurs.
3. Add the mapping entry to the domain's single `ErrorMapping`.
4. Nothing else changes: handlers already pass the mapping to `Render`.
