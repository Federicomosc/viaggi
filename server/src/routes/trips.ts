// =============================================================
//  ROTTE: VIAGGI
//
//  GET    /api/trips       → tutti i viaggi
//  GET    /api/trips/:id   → un viaggio
//  POST   /api/trips       → crea un viaggio
//  PUT    /api/trips/:id   → modifica un viaggio
//  DELETE /api/trips/:id   → elimina un viaggio (e, a cascata,
//                            tutto quello che gli appartiene)
// =============================================================

import { Router } from "express";
import { db, rottaElimina, trovaViaggio } from "../db";

// Un Router è un "mini-app": raccoglie un gruppo di rotte,
// che poi index.ts aggancia al server con app.use(...)
export const tripsRouter = Router();

// -------------------------------------------------------------
//  Controllo dei dati di un viaggio, usato sia da POST che da PUT.
//  Restituisce il messaggio di errore, oppure null se è tutto ok.
// -------------------------------------------------------------
function checkTripData(name: string, start: string, end: string, code?: string): string | null {
  if (!name || !start || !end) {
    return "Nome e date sono obbligatori";
  }

  // La sigla è facoltativa, ma corta: deve stare nella testata
  if (code && code.length > 4) {
    return "La sigla può avere al massimo 4 lettere";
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
  const trip = trovaViaggio(Number(req.params.id));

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
  const { name, start, end, code } = req.body;

  // Il server ricontrolla sempre, anche se il client ha già controllato
  const error = checkTripData(name, start, end, code);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const result = db
    .prepare("INSERT INTO trips (name, start, end, code) VALUES (?, ?, ?, ?)")
    .run(name, start, end, code ? code.toUpperCase() : null);

  // Rileggo il viaggio appena creato, con l'id assegnato dal database
  res.status(201).json(trovaViaggio(Number(result.lastInsertRowid)));   // 201 = creato
});

// -------------------------------------------------------------
//  MODIFICA: aggiorna nome e date di un viaggio esistente
// -------------------------------------------------------------
tripsRouter.put("/trips/:id", (req, res) => {
  const id = Number(req.params.id);
  const { name, start, end, code } = req.body;

  const error = checkTripData(name, start, end, code);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const result = db
    .prepare("UPDATE trips SET name = ?, start = ?, end = ?, code = ? WHERE id = ?")
    .run(name, start, end, code ? code.toUpperCase() : null, id);

  // Nessuna riga modificata = non esiste un viaggio con quell'id
  if (result.changes === 0) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  res.json(trovaViaggio(id));
});

// ELIMINA: un viaggio dato il suo id
tripsRouter.delete("/trips/:id", rottaElimina("trips", "Viaggio non trovato"));
