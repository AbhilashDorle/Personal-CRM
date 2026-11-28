package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/mail"
	"strings"
	"time"
)

type ContactInput struct {
	Name             string `json:"name"`
	Email            string `json:"email"`
	Company          string `json:"company"`
	DateReachedOutOn string `json:"date_reached_out_on"`
	DateFollowUpOn   string `json:"date_follow_up_on"`
	Notes            string `json:"notes"`
}

type Contact struct {
	ID int64 `json:"id"`
	ContactInput
}

func listContacts(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		const query = `
			SELECT id, name, email, company, date_reached_out_on, date_follow_up_on, notes
			FROM contacts ORDER BY id ASC
		`
		rows, err := db.QueryContext(r.Context(), query)
		if err != nil {
			slog.Error("list contacts failed", "error", err)
			http.Error(w, "could not load contacts", http.StatusInternalServerError)
			return
		}
		defer rows.Close()

		contacts := []Contact{}
		for rows.Next() {
			var c Contact
			if err := rows.Scan(&c.ID, &c.Name, &c.Email, &c.Company,
				&c.DateReachedOutOn, &c.DateFollowUpOn, &c.Notes); err != nil {
				slog.Error("read contact failed", "error", err)
				http.Error(w, "could not load contacts", http.StatusInternalServerError)
				return
			}
			contacts = append(contacts, c)
		}
		if err := rows.Err(); err != nil {
			slog.Error("iterate contacts failed", "error", err)
			http.Error(w, "could not load contacts", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		if err := json.NewEncoder(w).Encode(contacts); err != nil {
			slog.Warn("could not send contacts", "error", err)
		}
	}
}

func (c *ContactInput) validate() error {
	c.Name = strings.TrimSpace(c.Name)
	c.Email = strings.TrimSpace(c.Email)
	c.Company = strings.TrimSpace(c.Company)
	if c.Name == "" || c.Email == "" || c.Company == "" {
		return errors.New("name, email, and company are required")
	}

	address, err := mail.ParseAddress(c.Email)
	if err != nil || address.Address != c.Email {
		return errors.New("email must be a single email address")
	}

	for _, date := range []string{c.DateReachedOutOn, c.DateFollowUpOn} {
		if date == "" {
			continue
		}
		if _, err := time.Parse(time.DateOnly, date); err != nil {
			return errors.New("dates must use YYYY-MM-DD")
		}
	}
	return nil
}

func saveContact(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		const maxBodyBytes = 64 * 1024
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxBodyBytes))
		if err != nil {
			var tooLarge *http.MaxBytesError
			if errors.As(err, &tooLarge) {
				http.Error(w, "contact exceeds 64 KiB", http.StatusRequestEntityTooLarge)
				return
			}
			http.Error(w, "could not read request body", http.StatusBadRequest)
			return
		}

		var input ContactInput
		if err := json.Unmarshal(body, &input); err != nil {
			http.Error(w, "expected a JSON contact object", http.StatusBadRequest)
			return
		}
		if err := input.validate(); err != nil {
			http.Error(w, err.Error(), http.StatusBadRequest)
			return
		}

		query := `
			INSERT INTO contacts
				(name, email, company, date_reached_out_on, date_follow_up_on, notes)
			VALUES (?, ?, ?, ?, ?, ?)
			RETURNING id
		`
		contact := Contact{ContactInput: input}
		args := []any{input.Name, input.Email, input.Company, input.DateReachedOutOn, input.DateFollowUpOn, input.Notes}
		status := http.StatusCreated
		if r.Method == http.MethodPut {
			query = `UPDATE contacts SET name=?, email=?, company=?, date_reached_out_on=?, date_follow_up_on=?, notes=? WHERE id=? RETURNING id`
			args = append(args, r.PathValue("id"))
			status = http.StatusOK
		}
		err = db.QueryRowContext(r.Context(), query, args...).Scan(&contact.ID)
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "contact no longer exists", http.StatusNotFound)
			return
		}
		if err != nil {
			slog.Error("save contact failed", "error", err)
			http.Error(w, "could not save contact", http.StatusInternalServerError)
			return
		}

		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(status)
		if err := json.NewEncoder(w).Encode(contact); err != nil {
			slog.Warn("could not send created contact", "error", err)
		}
	}
}

func deleteContact(db *sql.DB) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		var id int64
		err := db.QueryRowContext(r.Context(), "DELETE FROM contacts WHERE id=? RETURNING id", r.PathValue("id")).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			http.Error(w, "contact no longer exists", http.StatusNotFound)
			return
		}
		if err != nil {
			slog.Error("delete contact failed", "error", err)
			http.Error(w, "could not delete contact", http.StatusInternalServerError)
			return
		}
		w.WriteHeader(http.StatusNoContent)
	}
}
