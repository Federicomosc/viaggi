import { DatabaseSync } from "node:sqlite";

// Apre il file viaggi.db (lo crea se non esiste)
export const db = new DatabaseSync("viaggi.db");

// Crea la tabella, ma solo se non esiste già
db.exec(`
  CREATE TABLE IF NOT EXISTS trips (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL,
    start TEXT NOT NULL,
    end   TEXT NOT NULL
  )
`);