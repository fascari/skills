package hold

import "context"

type (
	Book struct {
		Title         string
		DailyFeeCents int64
		Copies        int
	}

	Catalog interface {
		FindBook(ctx context.Context, isbn string) (Book, error)
	}
)
