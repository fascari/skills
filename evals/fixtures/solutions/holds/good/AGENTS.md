# AGENTS.md

Circulation is the lending service of a library, written in Go with SQLite.

```
cmd/circulation/     boots only
internal/server/     the composition root and the HTTP handlers
internal/member/     domain: who can borrow
internal/loan/       domain: loans and renewals
internal/hold/       domain: holds on checked out books
internal/catalog/    client of the external catalog service
internal/database/   opens SQLite and applies the embedded migrations
```

`go test ./...` runs the tests. SQLite in `t.TempDir()` is allowed in the default suite.
