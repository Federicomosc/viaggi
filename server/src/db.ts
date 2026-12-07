// =============================================================
//  DATABASE
//  Apre il file SQLite e crea le tabelle (solo se non esistono).
//  Gli altri file importano `db` da qui per leggere e scrivere.
// =============================================================

import { DatabaseSync } from "node:sqlite";
import type { Request, Response } from "express";

// Apre il file viaggi.db nella cartella da cui avvii il server
// (lo crea se non esiste)
export const db = new DatabaseSync("viaggi.db");

// Attiva il controllo delle chiavi esterne (in SQLite è spento per default).
// Senza questa riga, ON DELETE CASCADE non funzionerebbe.
db.exec("PRAGMA foreign_keys = ON");

// -------------------------------------------------------------
//  TABELLA: trips (i viaggi)
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS trips (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    name  TEXT NOT NULL,
    start TEXT NOT NULL,   -- data di inizio, formato AAAA-MM-GG
    end   TEXT NOT NULL    -- data di fine,   formato AAAA-MM-GG
  )
`);

// -------------------------------------------------------------
//  TABELLA: activities (il programma di un viaggio)
//  Ogni attività appartiene a un viaggio (trip_id).
//  Se il viaggio viene eliminato, le sue attività spariscono (CASCADE).
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS activities (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    date    TEXT NOT NULL,   -- giorno, formato AAAA-MM-GG
    time    TEXT,            -- ora, facoltativa (es. "10:30")
    title   TEXT NOT NULL,
    place   TEXT             -- luogo, facoltativo
  )
`);

// -------------------------------------------------------------
//  TABELLA: checklist (le cose da portare)
//  done: 0 = da fare, 1 = fatto (SQLite non ha vero/falso)
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS checklist (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    text    TEXT NOT NULL,
    done    INTEGER NOT NULL DEFAULT 0
  )
`);

// -------------------------------------------------------------
//  TABELLA: bookings (le prenotazioni: voli, hotel, treni...)
//  CHECK: il database accetta solo questi quattro tipi
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS bookings (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    type    TEXT NOT NULL CHECK (type IN ('volo', 'hotel', 'treno', 'altro')),
    title   TEXT NOT NULL,   -- es. "Ryanair FR1234"
    date    TEXT NOT NULL,   -- formato AAAA-MM-GG
    code    TEXT             -- codice di prenotazione, facoltativo
  )
`);

// -------------------------------------------------------------
//  COLONNE AGGIUNTE DOPO
//  CREATE TABLE IF NOT EXISTS non tocca una tabella che esiste già,
//  quindi le colonne nuove vanno aggiunte con ALTER TABLE.
//  Questa funzione la aggiunge solo se manca: così il server
//  si può riavviare quante volte vuoi senza errori.
// -------------------------------------------------------------
function aggiungiColonna(tabella: string, colonna: string, tipo: string) {
  const colonne = db.prepare(`PRAGMA table_info(${tabella})`).all() as { name: string }[];
  if (!colonne.some((c) => c.name === colonna)) {
    db.exec(`ALTER TABLE ${tabella} ADD COLUMN ${colonna} ${tipo}`);
  }
}

// Tappa 8a: che tipo di attività è, e a che ora finisce (tutte e due facoltative)
aggiungiColonna("activities", "category", "TEXT CHECK (category IN ('visita', 'cibo', 'shopping', 'altro'))");
aggiungiColonna("activities", "end_time", "TEXT");

// Tappa 8b: il gruppo di ogni cosa da portare (facoltativo: quelle di prima vanno in "Altro")
aggiungiColonna(
  "checklist",
  "category",
  "TEXT CHECK (category IN ('documenti', 'elettronica', 'vestiti', 'igiene', 'altro'))"
);


// Tappa 8c: la tratta e gli orari di voli e treni (tutti facoltativi)
aggiungiColonna("bookings", "origin", "TEXT");        // da dove parte, es. "FCO"
aggiungiColonna("bookings", "destination", "TEXT");   // dove arriva, es. "HND"
aggiungiColonna("bookings", "depart_time", "TEXT");   // ora di partenza, es. "11:05" (hotel: check-in)
aggiungiColonna("bookings", "arrive_time", "TEXT");   // ora di arrivo, es. "07:30" (hotel: check-out)

// -------------------------------------------------------------
//  TABELLA: stops (le tappe del percorso: Tokyo, poi Kyoto...)
//  Tappa 8d. Una tappa può finire il giorno in cui comincia la prossima:
//  è il giorno in cui ti sposti.
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS stops (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    city    TEXT NOT NULL,   -- es. "Kyoto"
    start   TEXT NOT NULL,   -- il giorno in cui arrivi, AAAA-MM-GG
    end     TEXT NOT NULL    -- il giorno in cui riparti, AAAA-MM-GG
  )
`);

// Tappa 10: i dati in più che il prototipo mostra (tutti facoltativi)
aggiungiColonna("trips", "code", "TEXT");                // la sigla grande nella testata, es. "TYO"
aggiungiColonna("bookings", "end_date", "TEXT");         // hotel: il giorno del check-out
aggiungiColonna("bookings", "place", "TEXT");            // hotel: la zona, es. "Shinjuku"
aggiungiColonna("bookings", "origin_city", "TEXT");      // volo: la città di partenza, es. "Roma"
aggiungiColonna("bookings", "destination_city", "TEXT"); // volo: la città di arrivo, es. "Tokyo"
aggiungiColonna("activities", "transfer", "TEXT");       // come ci arrivi dall'attività prima, es. "A piedi, 15 minuti"
aggiungiColonna("activities", "booked", "TEXT");         // cosa hai prenotato, es. "4 posti"

// -------------------------------------------------------------
//  TABELLA: members (chi viaggia con te: "In viaggio insieme")
//  Tappa 11. Per ora solo un nome: gli account veri verranno dopo.
//  is_me: 1 per te (si vede come "Tu"), 0 per gli altri.
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS members (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    name    TEXT NOT NULL,
    is_me   INTEGER NOT NULL DEFAULT 0
  )
`);

// Tappa 11: gli ultimi dati che il prototipo mostra (tutti facoltativi)
aggiungiColonna("bookings", "baggage", "TEXT");                // volo: il bagaglio, es. "23 kg"
aggiungiColonna("bookings", "duration", "TEXT");               // volo: quanto dura, es. "13h 25m" (coi fusi orari non si può calcolare)
aggiungiColonna("activities", "transfer_after", "TEXT");       // dopo l'ultima attività: come torni in hotel, es. "A piedi, 5 minuti"
// chi ci pensa: se la persona viene tolta dal viaggio, la cosa resta ma senza nome
aggiungiColonna("checklist", "member_id", "INTEGER REFERENCES members(id) ON DELETE SET NULL");

// -------------------------------------------------------------
//  TABELLA: utenti (la pagina Account)
//  Una riga per ogni account Google: uid è l'identificativo di Google.
//  I valori ammessi sono gli stessi di profilo.ts.
// -------------------------------------------------------------
db.exec(`
  CREATE TABLE IF NOT EXISTS utenti (
    uid      TEXT PRIMARY KEY,
    email    TEXT NOT NULL,
    nome     TEXT NOT NULL,
    cognome  TEXT NOT NULL DEFAULT '',
    parto_da TEXT NOT NULL DEFAULT '',   -- es. "Milano · MXP"
    accento  TEXT NOT NULL DEFAULT 'rosso'
             CHECK (accento IN ('rosso', 'blu', 'verde', 'viola', 'arancio', 'rosa')),
    tema     TEXT NOT NULL DEFAULT 'auto' CHECK (tema IN ('chiaro', 'scuro', 'auto')),
    sfondo   TEXT NOT NULL DEFAULT 'nessuno'
             CHECK (sfondo IN ('nessuno', 'puntini', 'righe', 'onde', 'griglia'))
  )
`);

// -------------------------------------------------------------
//  AIUTI PER LE ROTTE
// -------------------------------------------------------------

// Il viaggio con quell'id, o undefined se non esiste.
// "as" dice a TypeScript che forma hanno i dati (start ed end sono
// TEXT NOT NULL nel database, quindi sempre testo).
export function trovaViaggio(id: number) {
  return db.prepare("SELECT * FROM trips WHERE id = ?").get(id) as { start: string; end: string } | undefined;
}

// La rotta DELETE di una tabella: elimina la riga con l'id dell'indirizzo.
// Nessuna riga eliminata = non esisteva: risponde 404 con il messaggio.
export function rottaElimina(tabella: string, nonTrovato: string) {
  return (req: Request, res: Response) => {
    const result = db.prepare(`DELETE FROM ${tabella} WHERE id = ?`).run(Number(req.params.id));
    if (result.changes === 0) {
      res.status(404).json({ error: nonTrovato });
      return;
    }
    res.status(204).end();   // 204 = fatto, nessun contenuto da rimandare
  };
}
