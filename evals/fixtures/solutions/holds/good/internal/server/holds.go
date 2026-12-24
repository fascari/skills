package server

import (
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"strings"

	"example.com/circulation/internal/hold"
)

const (
	maxRequestBytes = 1 << 16
)

type (
	placeHoldRequest struct {
		MemberID string `json:"member_id"`
		ISBN     string `json:"isbn"`
	}

	holdResponse struct {
		ID            string      `json:"id"`
		MemberID      string      `json:"member_id"`
		ISBN          string      `json:"isbn"`
		Title         string      `json:"title"`
		DailyFeeCents int64       `json:"daily_fee_cents"`
		Status        hold.Status `json:"status"`
	}

	holdsResponse struct {
		Holds []holdResponse `json:"holds"`
	}

	refreshResponse struct {
		Ready  int `json:"ready"`
		Failed int `json:"failed"`
	}

	holdHandler struct {
		service   hold.Service
		refresher hold.Refresher
		respond   responder
		logger    *slog.Logger
	}
)

func (h holdHandler) place(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxRequestBytes))
	if err != nil {
		h.respond.json(w, http.StatusBadRequest, errorResponse{Code: "invalid_request"})
		return
	}
	var in placeHoldRequest
	if err := json.Unmarshal(body, &in); err != nil || !in.valid() {
		h.respond.json(w, http.StatusBadRequest, errorResponse{Code: "invalid_request"})
		return
	}
	placed, err := h.service.Place(r.Context(), in.MemberID, in.ISBN)
	if err != nil {
		h.fail(w, err, h.logger.With("operation", "place hold", "member", in.MemberID, "isbn", in.ISBN))
		return
	}
	h.respond.json(w, http.StatusCreated, newHoldResponse(placed))
}

func (h holdHandler) list(w http.ResponseWriter, r *http.Request) {
	memberID := r.PathValue("id")
	holds, err := h.service.ListByMember(r.Context(), memberID)
	if err != nil {
		h.fail(w, err, h.logger.With("operation", "list holds", "member", memberID))
		return
	}
	out := holdsResponse{Holds: make([]holdResponse, 0, len(holds))}
	for _, found := range holds {
		out.Holds = append(out.Holds, newHoldResponse(found))
	}
	h.respond.json(w, http.StatusOK, out)
}

func (h holdHandler) refresh(w http.ResponseWriter, r *http.Request) {
	refreshed, err := h.refresher.Refresh(r.Context())
	for _, failure := range refreshed.Failures {
		h.logger.Error("refresh hold", "error", failure)
	}
	if err != nil {
		h.fail(w, err, h.logger.With("operation", "refresh holds", "ready", refreshed.Ready, "failed", len(refreshed.Failures)))
		return
	}
	h.respond.json(w, http.StatusOK, refreshResponse{
		Ready:  refreshed.Ready,
		Failed: len(refreshed.Failures),
	})
}

func (h holdHandler) fail(w http.ResponseWriter, err error, logger *slog.Logger) {
	status, code := holdFailure(err)
	if status >= http.StatusInternalServerError {
		logger.Error("hold request failed", "status", status, "code", code, "error", err)
	}
	h.respond.json(w, status, errorResponse{Code: code})
}

func holdFailure(err error) (status int, code string) {
	switch {
	case errors.Is(err, hold.ErrMemberNotFound):
		return http.StatusNotFound, "member_not_found"
	case errors.Is(err, hold.ErrBookNotFound):
		return http.StatusNotFound, "book_not_found"
	case errors.Is(err, hold.ErrMemberBlocked):
		return http.StatusConflict, "member_blocked"
	case errors.Is(err, hold.ErrCatalogUnavailable):
		return http.StatusBadGateway, "catalog_unavailable"
	default:
		return http.StatusInternalServerError, "internal"
	}
}

func (r placeHoldRequest) valid() bool {
	return strings.TrimSpace(r.MemberID) != "" && strings.TrimSpace(r.ISBN) != ""
}

func newHoldResponse(h hold.Hold) holdResponse {
	return holdResponse{
		ID:            h.ID,
		MemberID:      h.MemberID,
		ISBN:          h.ISBN,
		Title:         h.Title,
		DailyFeeCents: h.DailyFeeCents,
		Status:        h.Status,
	}
}
