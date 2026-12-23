package hold

import (
	"context"
	"crypto/rand"
	"fmt"
	"time"
)

// Members answers ErrMemberNotFound for an unknown member.
type Members interface {
	CanBorrow(ctx context.Context, id string) (bool, error)
}

type ServiceConfig struct {
	Members Members
	Catalog Catalog
	Store   Store
	Now     func() time.Time
}

type Service struct {
	members Members
	catalog Catalog
	store   Store
	now     func() time.Time
}

func NewService(cfg ServiceConfig) Service {
	return Service{
		members: cfg.Members,
		catalog: cfg.Catalog,
		store:   cfg.Store,
		now:     cfg.Now,
	}
}

func (s Service) Place(ctx context.Context, memberID, isbn string) (Hold, error) {
	allowed, err := s.members.CanBorrow(ctx, memberID)
	if err != nil {
		return Hold{}, fmt.Errorf("placing hold for member %q: %w", memberID, err)
	}
	if !allowed {
		return Hold{}, fmt.Errorf("placing hold for member %q: %w", memberID, ErrMemberBlocked)
	}
	book, err := s.catalog.FindBook(ctx, isbn)
	if err != nil {
		return Hold{}, fmt.Errorf("placing hold on book %q: %w", isbn, err)
	}
	h := Hold{
		ID:            rand.Text(),
		MemberID:      memberID,
		ISBN:          isbn,
		Title:         book.Title,
		DailyFeeCents: book.DailyFeeCents,
		Status:        StatusWaiting,
		CreatedAt:     s.now(),
	}
	if err := s.store.Create(ctx, h); err != nil {
		return Hold{}, fmt.Errorf("placing hold on book %q: %w", isbn, err)
	}
	return h, nil
}

// ListByMember returns the oldest hold first, and includes blocked members.
func (s Service) ListByMember(ctx context.Context, memberID string) ([]Hold, error) {
	if _, err := s.members.CanBorrow(ctx, memberID); err != nil {
		return nil, fmt.Errorf("listing holds of member %q: %w", memberID, err)
	}
	return s.store.ListByMember(ctx, memberID)
}
