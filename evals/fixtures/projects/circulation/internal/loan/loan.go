package loan

import (
	"errors"
	"time"
)

const (
	maxRenewals = 2
	period      = 14 * 24 * time.Hour
)

var (
	ErrRenewalLimit = errors.New("renewal limit reached")
	ErrOverdue      = errors.New("loan is overdue")
)

type (
	Loan struct {
		ID       string
		MemberID string
		ISBN     string
		DueAt    time.Time
		Renewals int
	}
)

func (l Loan) Renew(now time.Time) (Loan, error) {
	if now.After(l.DueAt) {
		return Loan{}, ErrOverdue
	}
	if l.Renewals >= maxRenewals {
		return Loan{}, ErrRenewalLimit
	}
	l.DueAt = l.DueAt.Add(period)
	l.Renewals++
	return l, nil
}
