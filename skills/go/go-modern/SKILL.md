---
name: go-modern
description: Modern Go idioms by version. Load when writing or reviewing Go code, tests or benchmarks to replace legacy patterns with the newest idiom the project's Go version allows (new(val), errors.AsType, wg.Go, t.Context, slices, maps, cmp).
---

# Modern Go

Use the newest idiom available up to the project's Go version. Read the version first: `grep '^go ' go.mod`. A project pinned below 1.26 cannot use `new(val)` or `errors.AsType`, even though both sit first in the table.

Assign a call or iterator result to a named variable before ranging over it (see `go-style`).

## Table

| Legacy | Modern | Since |
|---|---|---|
| `v := 42; &v` | `new(42)` | 1.26 |
| `&T{field: val}` for a pointer value | `new(T{field: val})` | 1.26 |
| a pointer helper such as `func ptr[T any](v T) *T { return &v }`, and its calls | `new(v)`, and delete the helper | 1.26 |
| `errors.As(err, &target)` | `errors.AsType[T](err)` | 1.26 |
| `wg.Add(1); go func(){ defer wg.Done(); f() }()` | `wg.Go(f)`, where f must not panic (see `go-concurrency`) | 1.25 |
| `context.Background()`, `context.TODO()` or `context.WithCancel(context.Background())` in a test | `t.Context()` | 1.24 |
| `for i := 0; i < b.N; i++` in a benchmark | `for b.Loop()` | 1.24 |
| `json:",omitempty"` on time, structs, slices, maps | `json:",omitzero"` | 1.24 |
| `strings.Split` in a range | `strings.SplitSeq`, `FieldsSeq` | 1.24 |
| `for i := 0; i < n; i++` | `for i := range n` | 1.22 |
| chain of `if x == "" { x = fallback }` | `cmp.Or(a, b, c)` | 1.22 |
| `append(append(a, b...), c...)` or a loop that joins slices | `slices.Concat(a, b, c)` | 1.22 |
| `reflect.TypeOf((*T)(nil)).Elem()` | `reflect.TypeFor[T]()` | 1.22 |
| manual loop collecting map keys | `slices.Sorted(maps.Keys(m))` | 1.23 |
| `mux.HandleFunc("/api/", h)` with manual method and id parsing | `mux.HandleFunc("GET /api/{id}", h)` and `r.PathValue("id")` | 1.22 |
| `if a > b { return a }; return b` | `max(a, b)`, `min`, `clear` | 1.21 |
| `sort.Slice(s, less)` | `slices.SortFunc(s, cmp)` | 1.21 |
| manual membership loop | `slices.Contains(s, v)`, `Index`, `Reverse`, `Compact` | 1.21 |
| manual map copy loop | `maps.Clone(m)`, `maps.Copy`, `maps.DeleteFunc` | 1.21 |
| `sync.Once` plus a wrapper | `sync.OnceFunc(fn)`, `sync.OnceValue(fn)` | 1.21 |
| `errors.New` plus manual joining | `errors.Join(a, b)` | 1.20 |
| manual prefix check then slice | `strings.CutPrefix`, `CutSuffix`, `Cut` | 1.20 |
| `context.WithCancel` and a side channel for the reason | `context.WithCancelCause`, `context.Cause` | 1.20 |
| `int32` flag guarded by atomic helpers | `atomic.Bool`, `atomic.Pointer[T]` | 1.19 |
| `interface{}` | `any` | 1.18 |
| `err == target` | `errors.Is(err, target)` | 1.13 |
| `time.Now().Sub(start)`, `deadline.Sub(time.Now())` | `time.Since(start)`, `time.Until(deadline)` | 1.8 |

## Examples of the newest entries

```go
// 1.26: pointer to any value, type inferred, no helper
cfg := Config{Timeout: new(30)}
resp := new(CheckoutResponse{
    OK: true,
    ID: id,
})

// 1.26: type-safe error matching
if pathErr, ok := errors.AsType[*os.PathError](err); ok {
    handle(pathErr)
}

// 1.25: goroutine tied to a WaitGroup, f must not panic
var wg sync.WaitGroup
for _, item := range items {
    wg.Go(func() {
        process(item)
    })
}
wg.Wait()

// 1.24: test context, benchmark loop, ranging a named iterator
ctx := t.Context()
for b.Loop() {
    doWork()
}
parts := strings.SplitSeq(s, ",")
for part := range parts {
    process(part)
}

// 1.22: join slices
all := slices.Concat(defaults, overrides, extra)
```

Never write a redundant cast like `new(int(0))`. When fixing a test file, update every legacy idiom in it, including old ones, in the same edit.

Done when no changed line uses a legacy pattern that the project's Go version has a replacement for.

Enforced by go-gates as failures when `go.mod` allows the replacement: nested `append`, and through golangci `modernize` and `usetesting` pointer helpers, `interface{}` and background contexts in tests. `wg.Add(1)`, `errors.As(`, `sort.Slice(`, `time.Now().Sub(` and three-clause integer loops are left to the golangci `modernize` and `staticcheck` linters, when the config enables them.
