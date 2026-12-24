package member

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
)

type (
	Store struct {
		db *sql.DB
	}
)

func NewStore(db *sql.DB) Store {
	return Store{db: db}
}

func (s Store) FindByID(ctx context.Context, id string) (Member, error) {
	var m Member
	err := s.db.QueryRowContext(ctx, "SELECT id, name, blocked FROM members WHERE id = ?", id).Scan(&m.ID, &m.Name, &m.Blocked)
	if errors.Is(err, sql.ErrNoRows) {
		return Member{}, fmt.Errorf("finding member %s: %w", id, ErrNotFound)
	}
	if err != nil {
		return Member{}, fmt.Errorf("finding member %s: %w", id, err)
	}
	return m, nil
}
