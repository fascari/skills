# Progress at a sequential feed boundary

Use this when consuming an ordered, cursor-based feed: poll since a cursor, apply messages in order, advance the cursor.

Two failure kinds exist and they get opposite treatment.

- **Sequence gap.** The next message id is not `cursor + 1`, so a message you need is missing. Halt without advancing the cursor, so the next poll retries from the same position. Advancing would silently skip data.
- **Content rejection.** The in-order message is malformed (unknown enum, out-of-range number, unsupported kind). It will never become valid however often you poll. Record the rejection and advance the cursor, then continue the batch. Not advancing turns one bad message into a permanent stall that blocks every later message.

```go
for _, m := range messages {
    if m.ID <= cursor {
        continue // already applied, idempotent replay
    }
    if m.ID != cursor+1 {
        reject(m, "sequence gap")
        return // halt: do not advance, retry this position next poll
    }
    if !valid(m) {
        reject(m, "malformed")
    } else {
        apply(m)
    }
    cursor = m.ID // single advance point
}
```

Keep exactly one cursor-advance statement, at the bottom of the loop body. Both the applied path and the content-rejected path reach it. Only the sequence-gap path returns early.

A regression test must prove three things: a content-rejected in-order message advances the cursor, a later valid message in the same batch still applies, and a true gap still halts.
