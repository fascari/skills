package server

import (
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"example.com/circulation/internal/database"
)

func TestServer_Members_ShouldReturnTheMember(t *testing.T) {
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "app.db"))
	require.NoError(t, err)
	t.Cleanup(func() {
		require.NoError(t, db.Close())
	})
	_, err = db.ExecContext(t.Context(), "INSERT INTO members (id, name) VALUES ('MEM001', 'Ana')")
	require.NoError(t, err)
	handler := New(Config{
		DB:     db,
		Logger: slog.New(slog.DiscardHandler),
		Now:    time.Now,
	})
	rec := httptest.NewRecorder()

	handler.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), http.MethodGet, "/members/MEM001", http.NoBody))

	require.Equal(t, http.StatusOK, rec.Code)
	require.JSONEq(t, `{"id":"MEM001","name":"Ana","blocked":false}`, rec.Body.String())
}
