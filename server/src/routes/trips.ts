// =============================================================
//  ROTTE: VIAGGI
//
//  GET    /api/trips       → tutti i viaggi
//  GET    /api/trips/:id   → un viaggio
//  POST   /api/trips       → crea un viaggio
//  PUT    /api/trips/:id   → modifica un viaggio
//  DELETE /api/trips/:id   → elimina un viaggio (e, a cascata,
//                            le sue attività e la sua checklist)
// =============================================================

import { Router } from "express";
import { db } from "../db";

// Un Router è un "mini-app": raccoglie un gruppo di rotte,
// che poi index.ts aggancia al server con app.use(...)
export const tripsRouter = Router();

// -------------------------------------------------------------
//  Controllo dei dati di un viaggio, usato sia da POST che da PUT.
//  Restituisce il messaggio di errore, oppure null se è tutto ok.
// -------------------------------------------------------------
function checkTripData(name: string, start: string, end: string): string | null {
  if (!name || !start || !end) {
    return "Nome e date sono obbligatori";
  }

  // Le date sono testo "AAAA-MM-GG": in questo formato
  // l'ordine alfabetico coincide con quello cronologico
  if (end < start) {
    return "La data di fine non può essere prima dell'inizio";
  }

  return null;
}

// -------------------------------------------------------------
//  LEGGI TUTTI: ordinati per data di inizio
// -------------------------------------------------------------
tripsRouter.get("/trips", (_req, res) => {
  const trips = db.prepare("SELECT * FROM trips ORDER BY start").all();
  res.json(trips);
});

// -------------------------------------------------------------
//  LEGGI UNO: un viaggio dato il suo id
// -------------------------------------------------------------
tripsRouter.get("/trips/:id", (req, res) => {
  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(Number(req.params.id));

  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  res.json(trip);
});

// -------------------------------------------------------------
//  CREA: un nuovo viaggio
// -------------------------------------------------------------
tripsRouter.post("/trips", (req, res) => {
  const { name, start, end } = req.body;

  // Il server ricontrolla sempre, anche se il client ha già controllato
  const error = checkTripData(name, start, end);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const result = db
    .prepare("INSERT INTO trips (name, start, end) VALUES (?, ?, ?)")
    .run(name, start, end);

  // Rileggo il viaggio appena creato, con l'id assegnato dal database
  const newTrip = db.prepare("SELECT * FROM trips WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(newTrip);   // 201 = creato
});

// -------------------------------------------------------------
//  MODIFICA: aggiorna nome e date di un viaggio esistente
// -------------------------------------------------------------
tripsRouter.put("/trips/:id", (req, res) => {
  const id = Number(req.params.id);
  const { name, start, end } = req.body;

  const error = checkTripData(name, start, end);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const result = db
    .prepare("UPDATE trips SET name = ?, start = ?, end = ? WHERE id = ?")
    .run(name, start, end, id);

  // Nessuna riga modificata = non esiste un viaggio con quell'id
  if (result.changes === 0) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(id);
  res.json(trip);
});

// -------------------------------------------------------------
//  ELIMINA: un viaggio dato il suo id
// -------------------------------------------------------------
tripsRouter.delete("/trips/:id", (req, res) => {
  const result = db.prepare("DELETE FROM trips WHERE id = ?").run(Number(req.params.id));

  // Nessuna riga eliminata = non esiste un viaggio con quell'id
  if (result.changes === 0) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  res.status(204).end();   // 204 = fatto, nessun contenuto da rimandare
});
