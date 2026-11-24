package main

import (
	"fmt"
	"log/slog"
	"net/http"
	"os"
)

func editContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Edit Contact")
}

func deleteContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Delete Contact")
}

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
	mux.HandleFunc("POST /api/contacts", createContact(db))
	mux.HandleFunc("/edit", editContact)
	mux.HandleFunc("/delete", deleteContact)

	addr := "127.0.0.1:8080"
	slog.Info("starting CRM", "addr", addr, "database", dbPath)
	return http.ListenAndServe(addr, logRequests(mux))
}
