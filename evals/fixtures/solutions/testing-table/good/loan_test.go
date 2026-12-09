package lending

import (
	"errors"
	"testing"
	"time"
)

func TestLoanRenew_ShouldApplyRenewalRules(t *testing.T) {
	now := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	due := time.Date(2026, 1, 15, 0, 0, 0, 0, time.UTC)
	tests := []struct {
		name string
		loan Loan
		want Loan
		err  error
	}{
		{
			name: "should extend the due date",
			loan: Loan{
				ID:    "LOAN001",
				DueAt: due,
			},
			want: Loan{
				ID:       "LOAN001",
				DueAt:    due.Add(loanPeriod),
				Renewals: 1,
			},
		},
		{
			name: "should reject a loan at the renewal limit",
			loan: Loan{
				ID:       "LOAN001",
				DueAt:    due,
				Renewals: maxRenewals,
			},
			err: ErrRenewalLimit,
		},
		{
			name: "should reject an overdue loan",
			loan: Loan{
				ID:    "LOAN001",
				DueAt: now.Add(-time.Hour),
			},
			err: ErrOverdue,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := tt.loan.Renew(now)
			if !errors.Is(err, tt.err) {
				t.Fatalf("err = %v, want %v", err, tt.err)
			}
			if got != tt.want {
				t.Fatalf("got %+v, want %+v", got, tt.want)
			}
		})
	}
}
