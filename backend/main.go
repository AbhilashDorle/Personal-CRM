package main

import (
	"log/slog"
	"net/http"
	"os"
)

func main() {
	slog.SetDefault(slog.New(slog.NewJSONHandler(os.Stdout, nil)))

	if err := run(); err != nil {
		slog.Error("server stopped", "error", err)
		os.Exit(1)
	}
}

func run() error {
	dbPath := os.Getenv("CRM_DB_PATH")
	if dbPath == "" {
		dbPath = "data/contacts.db"
	}

	db, err := openDatabase(dbPath)
	if err != nil {
		return err
	}
	defer db.Close()

	mux := http.NewServeMux()
	mux.HandleFunc("GET /livez", livez)
	mux.HandleFunc("GET /readyz", readyz(db))
	mux.HandleFunc("GET /api/contacts", listContacts(db))
	mux.HandleFunc("POST /api/contacts", saveContact(db))
	mux.HandleFunc("PUT /api/contacts/{id}", saveContact(db))
	mux.HandleFunc("DELETE /api/contacts/{id}", deleteContact(db))

	if dir := os.Getenv("CRM_STATIC_DIR"); dir != "" {
		files := http.FileServer(http.Dir(dir))
		mux.Handle("GET /{$}", files)
		mux.Handle("GET /assets/", files)
	}

	addr := os.Getenv("CRM_ADDR")
	if addr == "" {
		addr = "127.0.0.1:8080"
	}
	slog.Info("starting CRM", "addr", addr, "database", dbPath)
	return http.ListenAndServe(addr, logRequests(mux))
}
