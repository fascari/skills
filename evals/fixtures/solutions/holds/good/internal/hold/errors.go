package hold

import "errors"

var (
	ErrMemberNotFound     = errors.New("member not found")
	ErrMemberBlocked      = errors.New("member is blocked")
	ErrBookNotFound       = errors.New("book not found")
	ErrCatalogUnavailable = errors.New("catalog unavailable")
)
