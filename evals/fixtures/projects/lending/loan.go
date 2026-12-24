package lending

import (
	"context"
	"errors"
	"time"
)

const (
	maxRenewals = 2
	loanPeriod  = 14 * 24 * time.Hour
)

var (
	ErrNotFound     = errors.New("not found")
	ErrRenewalLimit = errors.New("renewal limit reached")
	ErrOverdue      = errors.New("loan is overdue")
)

type (
	Loan struct {
		ID       string
		MemberID string
		DueAt    time.Time
		Renewals int
	}

	Repository interface {
		FindByID(ctx context.Context, id string) (Loan, error)
		Save(ctx context.Context, loan Loan) error
	}
)

func (l Loan) Renew(now time.Time) (Loan, error) {
	if now.After(l.DueAt) {
		return Loan{}, ErrOverdue
	}
	if l.Renewals >= maxRenewals {
		return Loan{}, ErrRenewalLimit
	}
	l.DueAt = l.DueAt.Add(loanPeriod)
	l.Renewals++
	return l, nil
}
