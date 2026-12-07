package lending

import (
	"context"
	"errors"
	"time"
)

var (
	ErrNotFound     = errors.New("not found")
	ErrRenewalLimit = errors.New("renewal limit reached")
	ErrOverdue      = errors.New("loan is overdue")
)

const (
	maxRenewals = 2
	loanPeriod  = 14 * 24 * time.Hour
)

type Loan struct {
	ID       string
	MemberID string
	DueAt    time.Time
	Renewals int
}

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

type Repository interface {
	FindByID(ctx context.Context, id string) (Loan, error)
	Save(ctx context.Context, loan Loan) error
}
