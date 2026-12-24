package server

import (
	"context"
	"errors"
	"fmt"

	"example.com/circulation/internal/catalog"
	"example.com/circulation/internal/hold"
)

var (
	_ hold.Catalog = books{}
)

type (
	books struct {
		client catalog.Client
	}
)

func (b books) FindBook(ctx context.Context, isbn string) (hold.Book, error) {
	book, err := b.client.FindBook(ctx, isbn)
	if errors.Is(err, catalog.ErrNotFound) {
		return hold.Book{}, fmt.Errorf("%w: %w", hold.ErrBookNotFound, err)
	}
	if err != nil {
		return hold.Book{}, fmt.Errorf("%w: %w", hold.ErrCatalogUnavailable, err)
	}
	return hold.Book(book), nil
}
