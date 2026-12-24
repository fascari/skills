package catalog

import (
	"encoding/json"
	"fmt"
	"math"
)

const (
	centsPerUnit = 100
)

type (
	Book struct {
		Title         string
		DailyFeeCents int64
		Copies        int
	}

	bookPayload struct {
		Title    string   `json:"title"`
		DailyFee *float64 `json:"daily_fee"`
		Copies   *int     `json:"copies"`
	}
)

func parseBook(body []byte) (Book, error) {
	var payload bookPayload
	if err := json.Unmarshal(body, &payload); err != nil {
		return Book{}, fmt.Errorf("%w: %w", errUnusable, err)
	}
	if payload.Title == "" {
		return Book{}, fmt.Errorf("%w: no title", errUnusable)
	}
	if payload.DailyFee == nil || !representable(*payload.DailyFee) {
		return Book{}, fmt.Errorf("%w: daily fee missing or out of range", errUnusable)
	}
	if payload.Copies == nil || *payload.Copies < 0 {
		return Book{}, fmt.Errorf("%w: copies missing or negative", errUnusable)
	}
	return Book{
		Title:         payload.Title,
		DailyFeeCents: int64(math.Round(*payload.DailyFee * centsPerUnit)),
		Copies:        *payload.Copies,
	}, nil
}

func representable(fee float64) bool {
	if math.IsNaN(fee) || fee < 0 {
		return false
	}
	return math.Round(fee*centsPerUnit) < 0x1p63
}
