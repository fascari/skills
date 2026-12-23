package catalog

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/stretchr/testify/require"
)

func TestClient_FindBook_ShouldReturnTheBook(t *testing.T) {
	client := newClient(t, func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet || r.URL.EscapedPath() != "/api/books/1%2F1" || r.Header.Get("Authorization") != "Bearer secret" {
			w.WriteHeader(http.StatusTeapot)
			return
		}
		_, _ = w.Write([]byte(`{"isbn":"1/1","title":"Dune","daily_fee":0.29,"copies":3}`))
	})

	got, err := client.FindBook(t.Context(), "1/1")

	require.NoError(t, err)
	require.Equal(t, Book{
		Title:         "Dune",
		DailyFeeCents: 29,
		Copies:        3,
	}, got)
}

func TestClient_FindBook_ShouldReportAnUnknownBook(t *testing.T) {
	client := newClient(t, func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNotFound)
	})

	_, err := client.FindBook(t.Context(), "111")

	require.ErrorIs(t, err, ErrNotFound)
}

func TestClient_FindBook_ShouldRejectAnUnusableAnswer(t *testing.T) {
	tests := []struct {
		name   string
		status int
		body   string
	}{
		{
			name:   "should fail when the status is an error",
			status: http.StatusInternalServerError,
			body:   `{"title":"Dune","daily_fee":0.29,"copies":0}`,
		},
		{
			name:   "should fail when the body is not JSON",
			status: http.StatusOK,
			body:   `<html>`,
		},
		{
			name:   "should fail when the title is missing",
			status: http.StatusOK,
			body:   `{"daily_fee":0.29,"copies":0}`,
		},
		{
			name:   "should fail when the fee is missing",
			status: http.StatusOK,
			body:   `{"title":"Dune","copies":0}`,
		},
		{
			name:   "should fail when the fee is slightly negative",
			status: http.StatusOK,
			body:   `{"title":"Dune","daily_fee":-0.001,"copies":0}`,
		},
		{
			name:   "should fail when the fee in cents is exactly 2^63",
			status: http.StatusOK,
			body:   `{"title":"Dune","daily_fee":92233720368547758.08,"copies":0}`,
		},
		{
			name:   "should fail when the copies are missing",
			status: http.StatusOK,
			body:   `{"title":"Dune","daily_fee":0.29}`,
		},
		{
			name:   "should fail when the copies are negative",
			status: http.StatusOK,
			body:   `{"title":"Dune","daily_fee":0.29,"copies":-1}`,
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			client := newClient(t, func(w http.ResponseWriter, _ *http.Request) {
				w.WriteHeader(tt.status)
				_, _ = w.Write([]byte(tt.body))
			})

			_, err := client.FindBook(t.Context(), "111")

			require.ErrorIs(t, err, errUnusable)
		})
	}
}

func newClient(t *testing.T, handler http.HandlerFunc) Client {
	t.Helper()
	upstream := httptest.NewServer(handler)
	t.Cleanup(upstream.Close)
	return New(upstream.URL+"/api/", "secret")
}
