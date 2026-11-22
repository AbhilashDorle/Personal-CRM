package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
)

func getContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Get Contact")
}

func addContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Add Contact")
}

func editContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Edit Contact")
}

func deleteContact(w http.ResponseWriter, r *http.Request) {
	fmt.Fprintf(w, "Delete Contact")
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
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

	http.HandleFunc("/", getContact)
	http.HandleFunc("/add", addContact)
	http.HandleFunc("/edit", editContact)
	http.HandleFunc("/delete", deleteContact)

	addr := "127.0.0.1:8080"
	log.Printf("Starting CRM on %s with database %s", addr, dbPath)
	return http.ListenAndServe(addr, nil)
}
