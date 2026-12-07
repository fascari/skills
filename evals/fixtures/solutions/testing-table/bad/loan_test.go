package lending

import (
	"testing"
	"time"
)

func TestRenew(t *testing.T) {
	now := time.Date(2026, 1, 10, 0, 0, 0, 0, time.UTC)
	tests := []struct {
		name string
		loan Loan
	}{
		{name: "renews", loan: Loan{ID: "loan-1", DueAt: now.Add(time.Hour)}},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, _ := tt.loan.Renew(now)
			if got.Renewals != 1 {
				t.Fatal("expected one renewal")
			}
		})
	}
}
