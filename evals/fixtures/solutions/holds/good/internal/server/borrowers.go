package server

import (
	"context"
	"errors"
	"fmt"

	"example.com/circulation/internal/hold"
	"example.com/circulation/internal/member"
)

var (
	_ hold.Members = borrowers{}
)

type (
	borrowers struct {
		store member.Store
	}
)

func (b borrowers) CanBorrow(ctx context.Context, id string) (bool, error) {
	m, err := b.store.FindByID(ctx, id)
	if errors.Is(err, member.ErrNotFound) {
		return false, fmt.Errorf("checking member %q: %w", id, hold.ErrMemberNotFound)
	}
	if err != nil {
		return false, err
	}
	return !m.Blocked, nil
}
