package catalog

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const (
	requestTimeout = 5 * time.Second
	maxBodyBytes   = 1 << 20
)

type Client struct {
	baseURL string
	key     string
	http    *http.Client
}

func New(baseURL, key string) Client {
	return Client{
		baseURL: strings.TrimRight(baseURL, "/"),
		key:     key,
		http:    &http.Client{Timeout: requestTimeout},
	}
}

// FindBook returns ErrNotFound only when the catalog says the book is unknown.
// Any other error means the catalog failed or its answer cannot be used.
func (c Client) FindBook(ctx context.Context, isbn string) (Book, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.baseURL+"/books/"+url.PathEscape(isbn), http.NoBody)
	if err != nil {
		return Book{}, fmt.Errorf("building catalog request for book %q: %w", isbn, err)
	}
	req.Header.Set("Authorization", "Bearer "+c.key)
	resp, err := c.http.Do(req)
	if err != nil {
		return Book{}, fmt.Errorf("asking catalog for book %q: %w", isbn, err)
	}
	defer func() {
		// The body was only read, so a failed close loses nothing.
		_ = resp.Body.Close()
	}()
	if resp.StatusCode == http.StatusNotFound {
		return Book{}, fmt.Errorf("asking catalog for book %q: %w", isbn, ErrNotFound)
	}
	if resp.StatusCode != http.StatusOK {
		return Book{}, fmt.Errorf("asking catalog for book %q: %w: status %d", isbn, errUnusable, resp.StatusCode)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, maxBodyBytes))
	if err != nil {
		return Book{}, fmt.Errorf("reading catalog answer for book %q: %w", isbn, err)
	}
	book, err := parseBook(body)
	if err != nil {
		return Book{}, fmt.Errorf("reading catalog answer for book %q: %w", isbn, err)
	}
	return book, nil
}
