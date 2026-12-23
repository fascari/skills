package loan

import (
	"testing"
	"time"

	"github.com/stretchr/testify/require"
)

func TestLoan_Renew_ShouldExtendDueDate(t *testing.T) {
	now := time.Date(2026, time.March, 2, 9, 0, 0, 0, time.UTC)
	current := Loan{
		ID:    "LOAN001",
		DueAt: now.Add(time.Hour),
	}

	got, err := current.Renew(now)

	require.NoError(t, err)
	require.Equal(t, Loan{
		ID:       "LOAN001",
		DueAt:    now.Add(time.Hour + period),
		Renewals: 1,
	}, got)
}
