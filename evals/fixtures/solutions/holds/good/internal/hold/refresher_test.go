package hold

import (
	"context"
	"fmt"
	"sync/atomic"
	"testing"
	"testing/synctest"

	"github.com/stretchr/testify/require"
)

type (
	catalogFunc func(ctx context.Context, isbn string) (Book, error)
)

func (f catalogFunc) FindBook(ctx context.Context, isbn string) (Book, error) {
	return f(ctx, isbn)
}

func TestRefresher_Refresh_ShouldContainAPanic(t *testing.T) {
	store := NewStore(openDB(t))
	broken := waitingHold("HOLD001")
	broken.ISBN = "666"
	require.NoError(t, store.Create(t.Context(), broken))
	require.NoError(t, store.Create(t.Context(), waitingHold("HOLD002")))
	refresher := NewRefresher(store, catalogFunc(func(_ context.Context, isbn string) (Book, error) {
		if isbn == "666" {
			panic("broken book")
		}
		return Book{Copies: 1}, nil
	}), refreshedAt)

	got, err := refresher.Refresh(t.Context())

	require.NoError(t, err)
	require.Equal(t, 1, got.Ready)
	require.Len(t, got.Failures, 1)
	require.ErrorContains(t, got.Failures[0], `refreshing hold HOLD001 on book "666": panic: broken book`)
	require.Equal(t, []Hold{broken, readyHold("HOLD002")}, storedHolds(t, store))
}

func TestRefresher_Refresh_ShouldShareTheRequestLimit(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := NewStore(openDB(t))
		createHolds(t, store, 9)
		var inFlight atomic.Int64
		proceed := make(chan struct{})
		refresher := NewRefresher(store, catalogFunc(func(context.Context, string) (Book, error) {
			inFlight.Add(1)
			defer inFlight.Add(-1)
			<-proceed
			return Book{Copies: 1}, nil
		}), refreshedAt)
		ready := make(chan int, 2)
		for range 2 {
			go func() {
				got, err := refresher.Refresh(t.Context())
				if err != nil {
					t.Error(err)
				}
				ready <- got.Ready
			}()
		}

		synctest.Wait()
		require.Equal(t, int64(4), inFlight.Load())
		close(proceed)

		require.Equal(t, 9, <-ready+<-ready)
	})
}

func TestRefresher_Refresh_ShouldStopOnCancellation(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		store := NewStore(openDB(t))
		createHolds(t, store, 9)
		refresher := NewRefresher(store, catalogFunc(func(ctx context.Context, _ string) (Book, error) {
			<-ctx.Done()
			return Book{}, ctx.Err()
		}), refreshedAt)
		ctx, cancel := context.WithCancel(t.Context())
		go func() {
			synctest.Wait()
			cancel()
		}()

		got, err := refresher.Refresh(ctx)

		require.ErrorIs(t, err, context.Canceled)
		require.Equal(t, Refreshed{}, got)
	})
}

func createHolds(t *testing.T, store Store, count int) {
	t.Helper()
	for i := range count {
		require.NoError(t, store.Create(t.Context(), waitingHold(fmt.Sprintf("HOLD%03d", i))))
	}
}
