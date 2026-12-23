CREATE TABLE IF NOT EXISTS holds (
    id              TEXT PRIMARY KEY,
    member_id       TEXT NOT NULL REFERENCES members (id),
    isbn            TEXT NOT NULL,
    title           TEXT NOT NULL,
    daily_fee_cents INTEGER NOT NULL,
    status          TEXT NOT NULL,
    created_at      INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS hold_events (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    hold_id    TEXT NOT NULL REFERENCES holds (id),
    kind       TEXT NOT NULL,
    created_at INTEGER NOT NULL
);
