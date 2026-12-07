// =============================================================
//  ROTTE: ATTIVITÀ (il programma di un viaggio)
//
//  GET    /api/trips/:id/activities  → le attività di un viaggio
//  POST   /api/trips/:id/activities  → aggiunge un'attività a un viaggio
//  DELETE /api/activities/:id        → elimina un'attività
// =============================================================

import { Router } from "express";
import { db, rottaElimina, trovaViaggio } from "../db";

export const activitiesRouter = Router();

// Le categorie ammesse (le stesse del CHECK nella tabella)
const CATEGORIES = ["visita", "cibo", "shopping", "altro"];

// -------------------------------------------------------------
//  LEGGI: le attività di un viaggio, in ordine di giorno e ora
// -------------------------------------------------------------
activitiesRouter.get("/trips/:id/activities", (req, res) => {
  const activities = db
    .prepare("SELECT * FROM activities WHERE trip_id = ? ORDER BY date, time IS NULL, time")
    .all(Number(req.params.id));
  res.json(activities);
});

// Controlla i dati di un'attività, nuova o modificata.
// Restituisce il messaggio d'errore, oppure null se va tutto bene.
function controllaAttivita(dati: any, trip: { start: string; end: string }) {
  if (!dati.title || !dati.date) return "Titolo e giorno sono obbligatori";
  if (dati.category && !CATEGORIES.includes(dati.category)) return "Categoria non valida";
  // "fino alle 10:30" ha senso solo se c'è anche l'ora d'inizio
  if (dati.end_time && !dati.time) return "Per l'ora di fine serve anche l'ora di inizio";
  // Regola: il giorno deve stare dentro le date del viaggio
  if (dati.date < trip.start || dati.date > trip.end) return "Il giorno deve essere dentro le date del viaggio";
  return null;
}


// -------------------------------------------------------------
//  CREA: aggiunge un'attività a un viaggio
// -------------------------------------------------------------
activitiesRouter.post("/trips/:id/activities", (req, res) => {
  const tripId = Number(req.params.id);
  const { date, time, end_time, title, place, category, transfer, booked, transfer_after } = req.body;

  // Leggo il viaggio: mi servono le sue date per i controlli
  const trip = trovaViaggio(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaAttivita(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  // tutto tranne giorno e titolo è facoltativo: se è vuoto salvo null
  const result = db
    .prepare(
      `INSERT INTO activities (trip_id, date, time, end_time, title, place, category, transfer, booked, transfer_after)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tripId, date, time || null, end_time || null, title, place || null, category || null,
      transfer || null, booked || null, transfer_after || null
    );

  const activity = db.prepare("SELECT * FROM activities WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(activity);
});

// -------------------------------------------------------------
//  MODIFICA: cambia un'attività che c'è già
// -------------------------------------------------------------
activitiesRouter.put("/activities/:id", (req, res) => {
  const id = Number(req.params.id);
  const { date, time, end_time, title, place, category, transfer, booked, transfer_after } = req.body;

  // Leggo l'attività com'è adesso: mi serve sapere di quale viaggio è
  const vecchia = db.prepare("SELECT trip_id FROM activities WHERE id = ?").get(id) as { trip_id: number } | undefined;
  if (!vecchia) {
    res.status(404).json({ error: "Attività non trovata" });
    return;
  }

  // Leggo il suo viaggio: mi servono le date per i controlli
  const trip = trovaViaggio(vecchia.trip_id);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaAttivita(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  db.prepare(
    `UPDATE activities
     SET date = ?, time = ?, end_time = ?, title = ?, place = ?, category = ?, transfer = ?, booked = ?, transfer_after = ?
     WHERE id = ?`
  ).run(
    date, time || null, end_time || null, title, place || null, category || null,
    transfer || null, booked || null, transfer_after || null, id
  );

  const activity = db.prepare("SELECT * FROM activities WHERE id = ?").get(id);
  res.json(activity);
});

// ELIMINA: un'attività dato il suo id
activitiesRouter.delete("/activities/:id", rottaElimina("activities", "Attività non trovata"));
