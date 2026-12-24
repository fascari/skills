package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"time"

	"example.com/circulation/internal/database"
	"example.com/circulation/internal/server"
)

const (
	readTimeout = 5 * time.Second
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stderr, nil))
	if err := run(logger); err != nil {
		logger.Error("circulation stopped", "error", err)
		os.Exit(1)
	}
}

func run(logger *slog.Logger) error {
	db, err := database.Open(context.Background(), os.Getenv("DATABASE_PATH"))
	if err != nil {
		return err
	}
	srv := &http.Server{
		Addr: os.Getenv("ADDR"),
		Handler: server.New(server.Config{
			DB:         db,
			CatalogURL: os.Getenv("CATALOG_URL"),
			CatalogKey: os.Getenv("CATALOG_KEY"),
			Logger:     logger,
			Now:        time.Now,
		}),
		ReadHeaderTimeout: readTimeout,
	}
	return srv.ListenAndServe()
}
