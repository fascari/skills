package hold

import "time"

type Status string

const (
	StatusWaiting Status = "waiting"
	StatusReady   Status = "ready"
)

type Hold struct {
	ID            string
	MemberID      string
	ISBN          string
	Title         string
	DailyFeeCents int64
	Status        Status
	CreatedAt     time.Time
}
