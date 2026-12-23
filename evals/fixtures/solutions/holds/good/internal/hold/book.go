package hold

import "context"

type Book struct {
	Title         string
	DailyFeeCents int64
	Copies        int
}

// Catalog answers ErrBookNotFound for an unknown book and
// ErrCatalogUnavailable for every other failure.
type Catalog interface {
	FindBook(ctx context.Context, isbn string) (Book, error)
}
