---
name: go-modern
description: Modern Go idioms by version. Load when writing or reviewing Go code, tests or benchmarks to replace legacy patterns with the newest idiom the project's Go version allows (new(val), errors.AsType, wg.Go, t.Context, slices, maps, cmp).
---

# Modern Go

Use the newest idiom the `go` line of `go.mod` allows. The linters behind `go-gates` report `errors.As` in an `if`, `wg.Add`, `sort.Slice`, `interface{}`, pointer helpers, `strings.Split` in a range, counting loops, membership and map copy loops, `omitempty` on a struct, nested `append`, `time.Now().Sub` and background contexts in tests. They miss these:

| Legacy | Modern | Since |
|---|---|---|
| `errors.As(err, &target)` outside an `if` | `errors.AsType[T](err)` | 1.26 |
| `for i := 0; i < b.N; i++` in a benchmark | `for b.Loop()` | 1.24 |
| manual loop collecting map keys | `slices.Sorted(maps.Keys(m))` | 1.23 |
| chain of `if x == "" { x = fallback }` | `cmp.Or(a, b, c)` | 1.22 |
| `mux.HandleFunc("/api/", h)` with manual method and id parsing | `mux.HandleFunc("GET /api/{id}", h)` and `r.PathValue("id")` | 1.22 |
| `if a > b { return a }; return b` | `max(a, b)`, `min` | 1.21 |
| `sync.Once` plus a wrapper | `sync.OnceFunc(fn)`, `sync.OnceValue(fn)` | 1.21 |
| `errors.New` plus manual joining | `errors.Join(a, b)` | 1.20 |
| manual prefix check then slice | `strings.CutPrefix`, `CutSuffix`, `Cut` | 1.20 |
| `context.WithCancel` and a side channel for the reason | `context.WithCancelCause`, `context.Cause` | 1.20 |
| `int32` flag guarded by atomic helpers | `atomic.Bool`, `atomic.Pointer[T]` | 1.19 |

Leave `omitempty` on slices and maps. `omitzero` keeps an empty one, so `{}` becomes `{"labels":[]}` and the JSON contract changes. `&T{field: val}` stays idiomatic at every version.

Change the lines the task touches. A legacy idiom elsewhere in the file is not part of it.

Done when no changed line uses a legacy pattern that the project's Go version has a replacement for.
