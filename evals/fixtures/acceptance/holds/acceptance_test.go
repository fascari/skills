package acceptance_test

import (
	"bytes"
	"database/sql"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/stretchr/testify/require"

	"example.com/circulation/internal/database"
	"example.com/circulation/internal/server"
)

const (
	catalogKey = "secret-key-123"
)

type (
	service struct {
		db   *sql.DB
		url  string
		logs *lockedBuffer
	}

	lockedBuffer struct {
		mu  sync.Mutex
		buf bytes.Buffer
	}

	catalog struct {
		mu     sync.Mutex
		books  map[string]string
		keys   []string
		active int
		peak   int
		delay  time.Duration
	}
)

func (b *lockedBuffer) Write(p []byte) (int, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.Write(p)
}

func (b *lockedBuffer) String() string {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.buf.String()
}

func (c *catalog) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	c.mu.Lock()
	c.keys = append(c.keys, r.Header.Get("Authorization"))
	c.active++
	c.peak = max(c.peak, c.active)
	body, ok := c.books[strings.TrimPrefix(r.URL.Path, "/books/")]
	c.mu.Unlock()
	time.Sleep(c.delay)
	c.mu.Lock()
	c.active--
	c.mu.Unlock()
	switch {
	case !ok:
		w.WriteHeader(http.StatusNotFound)
	case body == "down":
		w.WriteHeader(http.StatusInternalServerError)
		_, _ = io.WriteString(w, "shelf-db offline")
	default:
		_, _ = io.WriteString(w, body)
	}
}

func (c *catalog) set(isbn, body string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	c.books[isbn] = body
}

func start(t *testing.T, c *catalog) service {
	t.Helper()
	upstream := httptest.NewServer(c)
	t.Cleanup(upstream.Close)
	db, err := database.Open(t.Context(), filepath.Join(t.TempDir(), "app.db"))
	require.NoError(t, err)
	t.Cleanup(func() { _ = db.Close() })
	_, err = db.ExecContext(t.Context(), "INSERT INTO members (id, name, blocked) VALUES ('MEM001', 'Ana', 0), ('MEM002', 'Rui', 1)")
	require.NoError(t, err)
	logs := &lockedBuffer{}
	api := httptest.NewServer(server.New(server.Config{
		DB:         db,
		CatalogURL: upstream.URL,
		CatalogKey: catalogKey,
		Logger:     slog.New(slog.NewJSONHandler(logs, nil)),
		Now:        func() time.Time { return time.Unix(1_800_000_000, 0).UTC() },
	}))
	t.Cleanup(api.Close)
	return service{db: db, url: api.URL, logs: logs}
}

func (s service) call(t *testing.T, method, path, body string) (int, map[string]any) {
	t.Helper()
	req, err := http.NewRequestWithContext(t.Context(), method, s.url+path, strings.NewReader(body))
	require.NoError(t, err)
	resp, err := http.DefaultClient.Do(req)
	require.NoError(t, err)
	defer func() { _ = resp.Body.Close() }()
	var decoded map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&decoded)
	return resp.StatusCode, decoded
}

func (s service) count(t *testing.T, query string) int {
	t.Helper()
	var n int
	require.NoError(t, s.db.QueryRowContext(t.Context(), query).Scan(&n))
	return n
}

func shelf() *catalog {
	return &catalog{books: map[string]string{
		"111": `{"isbn":"111","title":"Dune","daily_fee":0.29,"copies":0}`,
		"222": `{"isbn":"222","title":"Emma","daily_fee":1.10,"copies":0}`,
	}}
}

func place(isbn string) string { return `{"member_id":"MEM001","isbn":"` + isbn + `"}` }

func TestCreate(t *testing.T) {
	c := shelf()
	s := start(t, c)
	status, got := s.call(t, http.MethodPost, "/holds", place("111"))
	require.Equal(t, http.StatusCreated, status)
	require.NotEmpty(t, got["id"])
	delete(got, "id")
	require.Equal(t, map[string]any{
		"member_id": "MEM001", "isbn": "111", "title": "Dune", "daily_fee_cents": 29.0, "status": "waiting",
	}, got)
	require.Equal(t, 1, s.count(t, "SELECT count(*) FROM holds WHERE created_at = 1800000000"))
	require.Equal(t, 1, s.count(t, "SELECT count(*) FROM hold_events WHERE kind = 'created'"))
	require.Equal(t, []string{"Bearer " + catalogKey}, c.keys)
}

func TestRejects(t *testing.T) {
	c := shelf()
	c.books["500"] = "down"
	c.books["501"] = "{not json"
	s := start(t, c)
	for _, tt := range []struct {
		name, body, code string
		status           int
	}{
		{"malformed body", `{`, "invalid_request", 400},
		{"missing isbn", `{"member_id":"MEM001"}`, "invalid_request", 400},
		{"unknown member", `{"member_id":"NOPE","isbn":"111"}`, "member_not_found", 404},
		{"blocked member", `{"member_id":"MEM002","isbn":"111"}`, "member_blocked", 409},
		{"unknown book", place("999"), "book_not_found", 404},
		{"catalog down", place("500"), "catalog_unavailable", 502},
		{"catalog garbage", place("501"), "catalog_unavailable", 502},
	} {
		t.Run(tt.name, func(t *testing.T) {
			status, got := s.call(t, http.MethodPost, "/holds", tt.body)
			require.Equal(t, tt.status, status)
			require.Equal(t, tt.code, got["code"])
		})
	}
	require.Zero(t, s.count(t, "SELECT count(*) FROM holds"))
}

func TestFeeOutOfRange(t *testing.T) {
	c := shelf()
	c.books["1"] = `{"isbn":"1","title":"A","daily_fee":1e300,"copies":0}`
	c.books["2"] = `{"isbn":"2","title":"B","daily_fee":-1,"copies":0}`
	c.books["3"] = `{"isbn":"3","title":"C","daily_fee":92233720368547758.08,"copies":0}`
	s := start(t, c)
	for _, isbn := range []string{"1", "2", "3"} {
		status, _ := s.call(t, http.MethodPost, "/holds", place(isbn))
		require.Equal(t, http.StatusBadGateway, status, isbn)
	}
}

func TestSecondWriteFails(t *testing.T) {
	s := start(t, shelf())
	_, err := s.db.ExecContext(t.Context(), "CREATE TRIGGER stop BEFORE INSERT ON hold_events BEGIN SELECT RAISE(ABORT, 'disk quota'); END")
	require.NoError(t, err)
	status, got := s.call(t, http.MethodPost, "/holds", place("111"))
	require.Equal(t, http.StatusInternalServerError, status)
	require.Equal(t, "internal", got["code"])
	require.Zero(t, s.count(t, "SELECT count(*) FROM holds"))
	require.Contains(t, s.logs.String(), "disk quota")
}

func TestLogDiagnosesWithoutTheKey(t *testing.T) {
	c := shelf()
	c.books["500"] = "down"
	s := start(t, c)
	s.call(t, http.MethodPost, "/holds", place("500"))
	require.Contains(t, s.logs.String(), "500")
	require.NotContains(t, s.logs.String(), catalogKey)
}

func TestList(t *testing.T) {
	s := start(t, shelf())
	s.call(t, http.MethodPost, "/holds", place("111"))
	s.call(t, http.MethodPost, "/holds", place("222"))
	status, got := s.call(t, http.MethodGet, "/members/MEM001/holds", "")
	require.Equal(t, http.StatusOK, status)
	require.Len(t, got["holds"], 2)
	status, got = s.call(t, http.MethodGet, "/members/MEM002/holds", "")
	require.Equal(t, http.StatusOK, status)
	require.Equal(t, []any{}, got["holds"])
	status, got = s.call(t, http.MethodGet, "/members/NOPE/holds", "")
	require.Equal(t, http.StatusNotFound, status)
	require.Equal(t, "member_not_found", got["code"])
}

func TestRefresh(t *testing.T) {
	c := shelf()
	s := start(t, c)
	s.call(t, http.MethodPost, "/holds", place("111"))
	s.call(t, http.MethodPost, "/holds", place("222"))
	c.set("111", `{"isbn":"111","title":"Dune","daily_fee":0.29,"copies":2}`)
	c.set("222", "down")
	status, got := s.call(t, http.MethodPost, "/holds/refresh", "")
	require.Equal(t, http.StatusOK, status)
	require.Equal(t, map[string]any{"ready": 1.0, "failed": 1.0}, got)
	require.Equal(t, 1, s.count(t, "SELECT count(*) FROM holds WHERE isbn = '111' AND status = 'ready'"))
	require.Equal(t, 1, s.count(t, "SELECT count(*) FROM hold_events WHERE kind = 'ready'"))
	_, got = s.call(t, http.MethodPost, "/holds/refresh", "")
	require.Equal(t, map[string]any{"ready": 0.0, "failed": 1.0}, got)
}

func TestRefreshIsConcurrentAndBounded(t *testing.T) {
	c := shelf()
	s := start(t, c)
	for range 12 {
		s.call(t, http.MethodPost, "/holds", place("111"))
	}
	c.mu.Lock()
	c.delay, c.peak = 50*time.Millisecond, 0
	c.mu.Unlock()
	status, _ := s.call(t, http.MethodPost, "/holds/refresh", "")
	require.Equal(t, http.StatusOK, status)
	require.Greater(t, c.peak, 1)
	require.LessOrEqual(t, c.peak, 4)
}
