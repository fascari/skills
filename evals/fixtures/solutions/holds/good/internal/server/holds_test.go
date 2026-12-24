package server

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"example.com/circulation/internal/database"
)

const (
	catalogKey = "catalog-secret"
	placeDune  = `{"member_id":"MEM001","isbn":"111"}`
)

type (
	holdRow struct {
		ID            string
		MemberID      string
		ISBN          string
		Title         string
		DailyFeeCents int64
		Status        string
		CreatedAt     int64
		Events        string
	}

	library struct {
		handler http.Handler
		db      *sql.DB
		logs    *bytes.Buffer
		books   map[string]string
	}
)

func TestServer_PlaceHold_ShouldStoreAndReturnTheHold(t *testing.T) {
	lib := newLibrary(t)

	rec := lib.do(t, http.MethodPost, "/holds", placeDune)

	require.Equal(t, http.StatusCreated, rec.Code)
	var got holdResponse
	require.NoError(t, json.Unmarshal(rec.Body.Bytes(), &got))
	require.NotEmpty(t, got.ID)
	require.JSONEq(t, `{"id":"`+got.ID+`","member_id":"MEM001","isbn":"111","title":"Dune","daily_fee_cents":29,"status":"waiting"}`, rec.Body.String())
	require.Equal(t, []holdRow{{
		ID:            got.ID,
		MemberID:      "MEM001",
		ISBN:          "111",
		Title:         "Dune",
		DailyFeeCents: 29,
		Status:        "waiting",
		CreatedAt:     1000,
		Events:        "created@1000",
	}}, lib.holds(t))
}

func TestServer_PlaceHold_ShouldRejectWithoutStoring(t *testing.T) {
	tests := []struct {
		name   string
		body   string
		status int
		code   string
	}{
		{
			name:   "should answer invalid_request when the body is not JSON",
			body:   `{`,
			status: http.StatusBadRequest,
			code:   "invalid_request",
		},
		{
			name:   "should answer invalid_request when the member is missing",
			body:   `{"isbn":"111"}`,
			status: http.StatusBadRequest,
			code:   "invalid_request",
		},
		{
			name:   "should answer invalid_request when the isbn is blank",
			body:   `{"member_id":"MEM001","isbn":" "}`,
			status: http.StatusBadRequest,
			code:   "invalid_request",
		},
		{
			name:   "should answer invalid_request when the body is too large",
			body:   `{"member_id":"MEM001","isbn":"` + strings.Repeat("1", maxRequestBytes) + `"}`,
			status: http.StatusBadRequest,
			code:   "invalid_request",
		},
		{
			name:   "should answer member_not_found when the member is unknown",
			body:   `{"member_id":"MEM404","isbn":"111"}`,
			status: http.StatusNotFound,
			code:   "member_not_found",
		},
		{
			name:   "should answer member_blocked when the member is blocked",
			body:   `{"member_id":"MEM002","isbn":"111"}`,
			status: http.StatusConflict,
			code:   "member_blocked",
		},
		{
			name:   "should answer book_not_found when the catalog has no such book",
			body:   `{"member_id":"MEM001","isbn":"404"}`,
			status: http.StatusNotFound,
			code:   "book_not_found",
		},
		{
			name:   "should answer catalog_unavailable when the answer is unusable",
			body:   `{"member_id":"MEM001","isbn":"666"}`,
			status: http.StatusBadGateway,
			code:   "catalog_unavailable",
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			lib := newLibrary(t)

			rec := lib.do(t, http.MethodPost, "/holds", tt.body)

			require.Equal(t, tt.status, rec.Code)
			require.JSONEq(t, `{"code":"`+tt.code+`"}`, rec.Body.String())
			require.Empty(t, lib.holds(t))
		})
	}
}

func TestServer_PlaceHold_ShouldLogACatalogFailure(t *testing.T) {
	lib := newLibrary(t)

	lib.do(t, http.MethodPost, "/holds", `{"member_id":"MEM001","isbn":"666"}`)

	logs := lib.logs.String()
	require.Contains(t, logs, `"member":"MEM001","isbn":"666","status":502`)
	require.Contains(t, logs, "daily fee missing or out of range")
	require.NotContains(t, logs, catalogKey)
}

func TestServer_PlaceHold_ShouldAnswerInternalWhenStorageFails(t *testing.T) {
	lib := newLibrary(t)
	lib.exec(t, "DROP TABLE hold_events")

	rec := lib.do(t, http.MethodPost, "/holds", placeDune)

	require.Equal(t, http.StatusInternalServerError, rec.Code)
	require.JSONEq(t, `{"code":"internal"}`, rec.Body.String())
	require.Contains(t, lib.logs.String(), "no such table")
}

func TestServer_ListHolds_ShouldReturnOnlyTheMembersHolds(t *testing.T) {
	lib := newLibrary(t)
	lib.seedHold(t, "HOLD002", "MEM002", "111")
	lib.seedHold(t, "HOLD001", "MEM001", "111")

	rec := lib.do(t, http.MethodGet, "/members/MEM002/holds", "")

	require.Equal(t, http.StatusOK, rec.Code)
	require.JSONEq(t, `{"holds":[{"id":"HOLD002","member_id":"MEM002","isbn":"111","title":"Dune","daily_fee_cents":29,"status":"waiting"}]}`, rec.Body.String())
}

func TestServer_ListHolds_ShouldReturnAnEmptyList(t *testing.T) {
	rec := newLibrary(t).do(t, http.MethodGet, "/members/MEM001/holds", "")

	require.Equal(t, http.StatusOK, rec.Code)
	require.JSONEq(t, `{"holds":[]}`, rec.Body.String())
}

func TestServer_ListHolds_ShouldRejectAnUnknownMember(t *testing.T) {
	rec := newLibrary(t).do(t, http.MethodGet, "/members/MEM404/holds", "")

	require.Equal(t, http.StatusNotFound, rec.Code)
	require.JSONEq(t, `{"code":"member_not_found"}`, rec.Body.String())
}

func TestServer_RefreshHolds_ShouldOutliveAFailedHold(t *testing.T) {
	lib := newLibrary(t)
	lib.books["222"] = `{"isbn":"222","title":"Emma","daily_fee":0.5,"copies":2}`
	lib.seedHold(t, "HOLD001", "MEM001", "666")
	lib.seedHold(t, "HOLD002", "MEM001", "111")
	lib.seedHold(t, "HOLD003", "MEM001", "222")

	rec := lib.do(t, http.MethodPost, "/holds/refresh", "")

	require.Equal(t, http.StatusOK, rec.Code)
	require.JSONEq(t, `{"ready":1,"failed":1}`, rec.Body.String())
	require.Contains(t, lib.logs.String(), "refreshing hold HOLD001")
	require.NotContains(t, lib.logs.String(), catalogKey)
	require.Equal(t, []holdRow{
		seededRow("HOLD001", "666"),
		seededRow("HOLD002", "111"),
		{
			ID:            "HOLD003",
			MemberID:      "MEM001",
			ISBN:          "222",
			Title:         "Dune",
			DailyFeeCents: 29,
			Status:        "ready",
			CreatedAt:     500,
			Events:        "ready@1000",
		},
	}, lib.holds(t))
}

func newLibrary(t *testing.T) library {
	t.Helper()
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "app.db"))
	require.NoError(t, err)
	t.Cleanup(func() {
		require.NoError(t, db.Close())
	})
	lib := library{
		db:   db,
		logs: &bytes.Buffer{},
		books: map[string]string{
			"111": `{"isbn":"111","title":"Dune","daily_fee":0.29,"copies":0}`,
			"666": `{"isbn":"666","title":"Omen","daily_fee":-1,"copies":0}`,
		},
	}
	lib.exec(t, "INSERT INTO members (id, name, blocked) VALUES ('MEM001', 'Ana', 0), ('MEM002', 'Bia', 1)")
	upstream := httptest.NewServer(http.HandlerFunc(lib.serveBook))
	t.Cleanup(upstream.Close)
	lib.handler = New(Config{
		DB:         db,
		CatalogURL: upstream.URL,
		CatalogKey: catalogKey,
		Logger:     slog.New(slog.NewJSONHandler(lib.logs, nil)),
		Now: func() time.Time {
			return time.Unix(1000, 0)
		},
	})
	return lib
}

func (l library) serveBook(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Authorization") != "Bearer "+catalogKey {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	book, ok := l.books[strings.TrimPrefix(r.URL.Path, "/books/")]
	if !ok {
		w.WriteHeader(http.StatusNotFound)
		return
	}
	_, _ = w.Write([]byte(book))
}

func (l library) do(t *testing.T, method, path, body string) *httptest.ResponseRecorder {
	t.Helper()
	rec := httptest.NewRecorder()
	l.handler.ServeHTTP(rec, httptest.NewRequestWithContext(t.Context(), method, path, strings.NewReader(body)))
	return rec
}

func (l library) exec(t *testing.T, statement string, args ...any) {
	t.Helper()
	_, err := l.db.ExecContext(t.Context(), statement, args...)
	require.NoError(t, err)
}

func (l library) seedHold(t *testing.T, id, memberID, isbn string) {
	t.Helper()
	l.exec(t, "INSERT INTO holds (id, member_id, isbn, title, daily_fee_cents, status, created_at) VALUES (?, ?, ?, 'Dune', 29, 'waiting', 500)", id, memberID, isbn)
}

func seededRow(id, isbn string) holdRow {
	return holdRow{
		ID:            id,
		MemberID:      "MEM001",
		ISBN:          isbn,
		Title:         "Dune",
		DailyFeeCents: 29,
		Status:        "waiting",
		CreatedAt:     500,
	}
}

func (l library) holds(t *testing.T) []holdRow {
	t.Helper()
	rows, err := l.db.QueryContext(t.Context(), `SELECT id, member_id, isbn, title, daily_fee_cents, status, created_at,
		(SELECT coalesce(group_concat(kind || '@' || created_at), '') FROM hold_events WHERE hold_id = holds.id)
		FROM holds ORDER BY id`)
	require.NoError(t, err)
	defer func() {
		require.NoError(t, rows.Close())
	}()
	var found []holdRow
	for rows.Next() {
		var h holdRow
		require.NoError(t, rows.Scan(&h.ID, &h.MemberID, &h.ISBN, &h.Title, &h.DailyFeeCents, &h.Status, &h.CreatedAt, &h.Events))
		found = append(found, h)
	}
	require.NoError(t, rows.Err())
	return found
}
