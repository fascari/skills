# Numeric narrowing at a trust boundary

A trust boundary is any point where a value crosses from a source you do not control (an external feed, an HTTP body, a queue payload, a config file) into code that assumes it is well formed.

An unchecked narrowing conversion fails silently instead of loudly:

- `NaN` and `+/-Inf` convert to implementation-defined values, not an error.
- A magnitude that overflows the target type wraps or saturates.
- A negative value narrowed into a type that later assumes non-negativity corrupts downstream invariants, for example a map key, an index or a monotonic counter.

## Validate before converting

Expose a pure predicate and call it before the conversion.

```go
// Bad: NaN, Inf, negative and overflowing values silently corrupt the key.
func levelKey(price float64) int64 {
    return int64(math.Round(price * scale))
}

// Good: finite, non-negative and the scaled value fits int64.
func Representable(price float64) bool {
    if math.IsNaN(price) || math.IsInf(price, 0) || price < 0 {
        return false
    }
    return math.Round(price*scale) < 0x1p63
}

func levelKey(price float64) int64 {
    return int64(math.Round(price * scale)) // caller validated with Representable
}
```

## Pitfall: an integer maximum compared as a float is off by one

`math.MaxInt64` is `2^63 - 1`. In a comparison against a `float64` it is converted to `float64`, which cannot represent `2^63 - 1` (53 mantissa bits), so it rounds up to `2^63`.

```go
// Bad: admits a scaled value of exactly 2^63, which overflows int64.
return math.Round(price*scale) <= math.MaxInt64

// Good: exact power of two with a strict comparison.
return math.Round(price*scale) < 0x1p63
```

The same trap applies to `int32` (`< 0x1p31`), `uint64` (`< 0x1p64`) and every other integer maximum compared against a float. Never write `floatValue <= SomeIntMax`. Use the exact `0xNpM` literal with a strict `<`.

A regression test must assert that the boundary value itself is rejected, meaning the largest input whose scaled result equals `2^N` returns `false`, and not only a value comfortably below it.

## Where to enforce

- Call the predicate at the boundary that owns rejection, not inside the deep function that converts.
- Reuse the rejection mechanism that already handles other malformed input there (an actor that drops invalid messages, a handler returning `400`, a decoder returning a mapping error). A new reason is usually one line next to the existing ones.
- Do not change the deep function's signature to return `(key, bool)` or `(key, error)`. That spreads a boundary concern into code that should assume valid input and forces every internal caller to handle a case that occurs once, at the edge.
- Do not defer the check once the unchecked path is known. An unvalidated float-to-int narrowing at a trust boundary is a correctness bug: it corrupts in-memory state with no error, no log and no failing test until the state is read back.

This applies beyond prices. Any external number that will be rounded, scaled, hashed into a key, or used as a size, count or index needs the same finite-and-in-range check once, at the boundary.
