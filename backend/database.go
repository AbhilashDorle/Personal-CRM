package main

import (
	"database/sql"
	"fmt"
	"os"
	"path/filepath"

	_ "github.com/mattn/go-sqlite3"
)

func openDatabase(path string) (*sql.DB, error) {
	if err := os.MkdirAll(filepath.Dir(path), 0700); err != nil {
		return nil, fmt.Errorf("create database directory: %w", err)
	}

	db, err := sql.Open("sqlite3", path)
	if err != nil {
		return nil, fmt.Errorf("open database: %w", err)
	}
	db.SetMaxOpenConns(1)

	const schema = `
		CREATE TABLE IF NOT EXISTS contacts (
			id      INTEGER PRIMARY KEY,
			name    TEXT NOT NULL,
			email   TEXT NOT NULL,
			company TEXT NOT NULL,
			date_reached_out_on TEXT NOT NULL DEFAULT '',
			date_follow_up_on   TEXT NOT NULL DEFAULT '',
			notes   TEXT NOT NULL DEFAULT ''
		);
	`

	if _, err := db.Exec(schema); err != nil {
		db.Close()
		return nil, fmt.Errorf("initialize contacts table: %w", err)
	}

	return db, nil
}
