package hold

import (
	"context"
	"errors"
	"fmt"
	"runtime/debug"
	"sync"
	"time"
)

const maxCatalogRequests = 4

type Refreshed struct {
	Ready    int
	Failures []error
}

type Refresher struct {
	store   Store
	catalog Catalog
	now     func() time.Time
	slots   chan struct{}
}

// NewRefresher returns a Refresher whose overlapping refreshes share one
// limit of catalog requests, so a service needs a single one.
func NewRefresher(store Store, catalog Catalog, now func() time.Time) Refresher {
	return Refresher{
		store:   store,
		catalog: catalog,
		now:     now,
		slots:   make(chan struct{}, maxCatalogRequests),
	}
}

// Refresh reports each hold that failed in Failures. On cancellation it returns
// an error along with what was done until then.
func (r Refresher) Refresh(ctx context.Context) (Refreshed, error) {
	waiting, err := r.store.ListWaiting(ctx)
	if err != nil {
		return Refreshed{}, fmt.Errorf("refreshing holds: %w", err)
	}
	var (
		wg      sync.WaitGroup
		mu      sync.Mutex
		outcome Refreshed
	)
	for _, h := range waiting {
		if !r.acquire(ctx) {
			break
		}
		wg.Go(func() {
			defer r.release()
			ready, err := r.refreshSafely(ctx, h)
			mu.Lock()
			defer mu.Unlock()
			if ready {
				outcome.Ready++
			}
			if err != nil && !interrupted(ctx, err) {
				outcome.Failures = append(outcome.Failures, fmt.Errorf("refreshing hold %s on book %q: %w", h.ID, h.ISBN, err))
			}
		})
	}
	wg.Wait()
	if err := ctx.Err(); err != nil {
		return outcome, fmt.Errorf("refreshing holds: %w", err)
	}
	return outcome, nil
}

func (r Refresher) acquire(ctx context.Context) bool {
	select {
	case r.slots <- struct{}{}:
		return true
	case <-ctx.Done():
		return false
	}
}

func (r Refresher) release() {
	<-r.slots
}

func (r Refresher) refreshSafely(ctx context.Context, h Hold) (ready bool, err error) {
	defer func() {
		if p := recover(); p != nil {
			ready, err = false, fmt.Errorf("panic: %v\n%s", p, debug.Stack())
		}
	}()
	book, err := r.catalog.FindBook(ctx, h.ISBN)
	if err != nil {
		return false, err
	}
	if book.Copies == 0 {
		return false, nil
	}
	return r.store.MarkReady(ctx, h.ID, r.now())
}

func interrupted(ctx context.Context, err error) bool {
	return ctx.Err() != nil && errors.Is(err, ctx.Err())
}
