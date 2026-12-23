package hold

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"
)

type eventKind string

const (
	eventCreated eventKind = "created"
	eventReady   eventKind = "ready"
)

const selectHolds = "SELECT id, member_id, isbn, title, daily_fee_cents, status, created_at FROM holds "

type Store struct {
	db *sql.DB
}

func NewStore(db *sql.DB) Store {
	return Store{db: db}
}

func (s Store) Create(ctx context.Context, h Hold) error {
	err := s.inTx(ctx, func(tx *sql.Tx) error {
		_, err := tx.ExecContext(ctx,
			"INSERT INTO holds (id, member_id, isbn, title, daily_fee_cents, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
			h.ID, h.MemberID, h.ISBN, h.Title, h.DailyFeeCents, h.Status, h.CreatedAt.Unix())
		if err != nil {
			return fmt.Errorf("inserting hold: %w", err)
		}
		return recordEvent(ctx, tx, event{
			holdID: h.ID,
			kind:   eventCreated,
			at:     h.CreatedAt,
		})
	})
	if err != nil {
		return fmt.Errorf("creating hold %s: %w", h.ID, err)
	}
	return nil
}

// MarkReady reports false when the hold was no longer waiting, such as when
// another refresh got to it first, and then changes nothing.
func (s Store) MarkReady(ctx context.Context, id string, at time.Time) (bool, error) {
	var changed bool
	err := s.inTx(ctx, func(tx *sql.Tx) error {
		result, err := tx.ExecContext(ctx, "UPDATE holds SET status = ? WHERE id = ? AND status = ?", StatusReady, id, StatusWaiting)
		if err != nil {
			return fmt.Errorf("updating status: %w", err)
		}
		affected, err := result.RowsAffected()
		if err != nil {
			return fmt.Errorf("counting updated holds: %w", err)
		}
		if affected == 0 {
			return nil
		}
		changed = true
		return recordEvent(ctx, tx, event{
			holdID: id,
			kind:   eventReady,
			at:     at,
		})
	})
	if err != nil {
		return false, fmt.Errorf("marking hold %s ready: %w", id, err)
	}
	return changed, nil
}

// ListByMember returns the oldest hold first.
func (s Store) ListByMember(ctx context.Context, memberID string) ([]Hold, error) {
	// Timestamps are in seconds, so rowid orders the holds of the same second.
	holds, err := s.list(ctx, selectHolds+"WHERE member_id = ? ORDER BY created_at, rowid", memberID)
	if err != nil {
		return nil, fmt.Errorf("listing holds of member %s: %w", memberID, err)
	}
	return holds, nil
}

func (s Store) ListWaiting(ctx context.Context) ([]Hold, error) {
	holds, err := s.list(ctx, selectHolds+"WHERE status = ? ORDER BY created_at, rowid", StatusWaiting)
	if err != nil {
		return nil, fmt.Errorf("listing waiting holds: %w", err)
	}
	return holds, nil
}

func (s Store) list(ctx context.Context, query string, arg any) (holds []Hold, err error) {
	rows, err := s.db.QueryContext(ctx, query, arg)
	if err != nil {
		return nil, err
	}
	defer func() {
		err = errors.Join(err, rows.Close())
	}()
	for rows.Next() {
		var (
			h         Hold
			createdAt int64
		)
		if err := rows.Scan(&h.ID, &h.MemberID, &h.ISBN, &h.Title, &h.DailyFeeCents, &h.Status, &createdAt); err != nil {
			return nil, err
		}
		h.CreatedAt = time.Unix(createdAt, 0).UTC()
		holds = append(holds, h)
	}
	return holds, rows.Err()
}

func (s Store) inTx(ctx context.Context, write func(tx *sql.Tx) error) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("beginning transaction: %w", err)
	}
	if err := write(tx); err != nil {
		return errors.Join(err, tx.Rollback())
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("committing: %w", err)
	}
	return nil
}

type event struct {
	holdID string
	kind   eventKind
	at     time.Time
}

func recordEvent(ctx context.Context, tx *sql.Tx, e event) error {
	_, err := tx.ExecContext(ctx, "INSERT INTO hold_events (hold_id, kind, created_at) VALUES (?, ?, ?)", e.holdID, e.kind, e.at.Unix())
	if err != nil {
		return fmt.Errorf("recording %s event: %w", e.kind, err)
	}
	return nil
}
