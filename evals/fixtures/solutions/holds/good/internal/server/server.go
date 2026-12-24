package server

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"time"

	"example.com/circulation/internal/catalog"
	"example.com/circulation/internal/hold"
	"example.com/circulation/internal/member"
)

type (
	Config struct {
		DB         *sql.DB
		CatalogURL string
		CatalogKey string
		Logger     *slog.Logger
		Now        func() time.Time
	}

	memberResponse struct {
		ID      string `json:"id"`
		Name    string `json:"name"`
		Blocked bool   `json:"blocked"`
	}

	errorResponse struct {
		Code string `json:"code"`
	}

	responder struct {
		logger *slog.Logger
	}
)

func New(cfg Config) http.Handler {
	members := member.NewStore(cfg.DB)
	respond := responder{logger: cfg.Logger}
	mux := http.NewServeMux()
	mux.HandleFunc("GET /members/{id}", func(w http.ResponseWriter, r *http.Request) {
		m, err := members.FindByID(r.Context(), r.PathValue("id"))
		if errors.Is(err, member.ErrNotFound) {
			respond.json(w, http.StatusNotFound, errorResponse{Code: "member_not_found"})
			return
		}
		if err != nil {
			cfg.Logger.Error("find member", "error", err)
			respond.json(w, http.StatusInternalServerError, errorResponse{Code: "internal"})
			return
		}
		respond.json(w, http.StatusOK, memberResponse(m))
	})
	holds := newHoldHandler(cfg, members)
	mux.HandleFunc("POST /holds", holds.place)
	mux.HandleFunc("GET /members/{id}/holds", holds.list)
	mux.HandleFunc("POST /holds/refresh", holds.refresh)
	return mux
}

func newHoldHandler(cfg Config, members member.Store) holdHandler {
	shelf := books{client: catalog.New(cfg.CatalogURL, cfg.CatalogKey)}
	store := hold.NewStore(cfg.DB)
	return holdHandler{
		service: hold.NewService(hold.ServiceConfig{
			Members: borrowers{store: members},
			Catalog: shelf,
			Store:   store,
			Now:     cfg.Now,
		}),
		refresher: hold.NewRefresher(store, shelf, cfg.Now),
		respond:   responder{logger: cfg.Logger},
		logger:    cfg.Logger,
	}
}

func (r responder) json(w http.ResponseWriter, status int, body any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(body); err != nil {
		r.logger.Error("write response", "error", err)
	}
}
