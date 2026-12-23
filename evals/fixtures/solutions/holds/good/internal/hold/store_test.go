package hold

import (
	"database/sql"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"example.com/circulation/internal/database"
)

func TestStore_Create_ShouldKeepNothingWhenTheEventFails(t *testing.T) {
	db := openDB(t)
	store := NewStore(db)
	rejectEvents(t, db)

	err := store.Create(t.Context(), waitingHold("HOLD001"))

	require.ErrorContains(t, err, "events rejected")
	require.Empty(t, storedHolds(t, store))
}

func TestStore_MarkReady_ShouldKeepWaitingWhenTheEventFails(t *testing.T) {
	db := openDB(t)
	store := NewStore(db)
	require.NoError(t, store.Create(t.Context(), waitingHold("HOLD001")))
	rejectEvents(t, db)

	_, err := store.MarkReady(t.Context(), "HOLD001", refreshedAt())

	require.ErrorContains(t, err, "events rejected")
	require.Equal(t, []Hold{waitingHold("HOLD001")}, storedHolds(t, store))
}

func TestStore_MarkReady_ShouldChangeAHoldOnce(t *testing.T) {
	db := openDB(t)
	store := NewStore(db)
	require.NoError(t, store.Create(t.Context(), waitingHold("HOLD001")))

	first, err := store.MarkReady(t.Context(), "HOLD001", refreshedAt())
	require.NoError(t, err)
	second, err := store.MarkReady(t.Context(), "HOLD001", refreshedAt())
	require.NoError(t, err)

	require.True(t, first)
	require.False(t, second)
	require.Equal(t, []Hold{readyHold("HOLD001")}, storedHolds(t, store))
	require.Equal(t, []event{
		{
			holdID: "HOLD001",
			kind:   eventCreated,
			at:     placedAt(),
		},
		{
			holdID: "HOLD001",
			kind:   eventReady,
			at:     refreshedAt(),
		},
	}, storedEvents(t, db))
}

func TestStore_ListByMember_ShouldReturnOldestFirst(t *testing.T) {
	store := NewStore(openDB(t))
	older := waitingHold("HOLD003")
	older.CreatedAt = placedAt().Add(-time.Second)
	other := waitingHold("HOLD004")
	other.MemberID = "MEM002"
	for _, h := range []Hold{waitingHold("HOLD002"), waitingHold("HOLD001"), older, other} {
		require.NoError(t, store.Create(t.Context(), h))
	}

	got, err := store.ListByMember(t.Context(), "MEM001")

	require.NoError(t, err)
	require.Equal(t, []Hold{older, waitingHold("HOLD002"), waitingHold("HOLD001")}, got)
}

func placedAt() time.Time {
	return time.Date(2026, time.March, 2, 9, 0, 0, 0, time.UTC)
}

func refreshedAt() time.Time {
	return placedAt().Add(time.Hour)
}

func waitingHold(id string) Hold {
	return Hold{
		ID:            id,
		MemberID:      "MEM001",
		ISBN:          "111",
		Title:         "Dune",
		DailyFeeCents: 29,
		Status:        StatusWaiting,
		CreatedAt:     placedAt(),
	}
}

func readyHold(id string) Hold {
	h := waitingHold(id)
	h.Status = StatusReady
	return h
}

func openDB(t *testing.T) *sql.DB {
	t.Helper()
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "app.db"))
	require.NoError(t, err)
	t.Cleanup(func() {
		require.NoError(t, db.Close())
	})
	_, err = db.ExecContext(t.Context(), "INSERT INTO members (id, name) VALUES ('MEM001', 'Ana'), ('MEM002', 'Bia')")
	require.NoError(t, err)
	return db
}

func rejectEvents(t *testing.T, db *sql.DB) {
	t.Helper()
	_, err := db.ExecContext(t.Context(), "CREATE TRIGGER reject BEFORE INSERT ON hold_events BEGIN SELECT RAISE(ABORT, 'events rejected'); END")
	require.NoError(t, err)
}

func storedHolds(t *testing.T, store Store) []Hold {
	t.Helper()
	holds, err := store.ListByMember(t.Context(), "MEM001")
	require.NoError(t, err)
	return holds
}

func storedEvents(t *testing.T, db *sql.DB) []event {
	t.Helper()
	rows, err := db.QueryContext(t.Context(), "SELECT hold_id, kind, created_at FROM hold_events ORDER BY id")
	require.NoError(t, err)
	defer func() {
		require.NoError(t, rows.Close())
	}()
	var events []event
	for rows.Next() {
		var (
			e  event
			at int64
		)
		require.NoError(t, rows.Scan(&e.holdID, &e.kind, &at))
		e.at = time.Unix(at, 0).UTC()
		events = append(events, e)
	}
	require.NoError(t, rows.Err())
	return events
}
