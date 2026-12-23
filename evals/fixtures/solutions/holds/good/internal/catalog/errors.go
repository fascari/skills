package catalog

import "errors"

var (
	ErrNotFound = errors.New("book not in catalog")
	errUnusable = errors.New("unusable catalog answer")
)
