import { DatabaseSync } from "node:sqlite";

// Apre il file viaggi.db (lo crea se non esiste)
export const db = new DatabaseSync("viaggi.db");

// Attiva il controllo delle chiavi esterne (in SQLite è spento per default)
db.exec("PRAGMA foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS activities (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    date    TEXT NOT NULL,
    time    TEXT,
    title   TEXT NOT NULL,
    place   TEXT
  )
`);