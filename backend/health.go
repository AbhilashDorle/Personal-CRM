package main

import (
	"context"
	"database/sql"
	"fmt"
	"log/slog"
	"net/http"
	"time"
)

func livez(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintln(w, "alive")
}

func readyz(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), time.Second)
		defer cancel()

		var hasContacts bool
		err := db.QueryRowContext(ctx,
			"SELECT EXISTS (SELECT 1 FROM contacts)",
		).Scan(&hasContacts)
		if err != nil {
			slog.Warn("readiness check failed", "error", err)
			http.Error(w, "database unavailable", http.StatusServiceUnavailable)
			return
		}

		fmt.Fprintln(w, "ready")
	}
}
