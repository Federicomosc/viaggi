// =============================================================
//  ROTTE: ATTIVITÀ (il programma di un viaggio)
//
//  GET    /api/trips/:id/activities  → le attività di un viaggio
//  POST   /api/trips/:id/activities  → aggiunge un'attività a un viaggio
//  DELETE /api/activities/:id        → elimina un'attività
// =============================================================

import { Router } from "express";
import { db } from "../db";

export const activitiesRouter = Router();

// Le categorie ammesse (le stesse del CHECK nella tabella)
const CATEGORIES = ["visita", "cibo", "shopping", "altro"];

// -------------------------------------------------------------
//  LEGGI: le attività di un viaggio, in ordine di giorno e ora
// -------------------------------------------------------------
activitiesRouter.get("/trips/:id/activities", (req, res) => {
  const activities = db
    .prepare("SELECT * FROM activities WHERE trip_id = ? ORDER BY date, time")
    .all(Number(req.params.id));
  res.json(activities);
});

// -------------------------------------------------------------
//  CREA: aggiunge un'attività a un viaggio
// -------------------------------------------------------------
activitiesRouter.post("/trips/:id/activities", (req, res) => {
  const tripId = Number(req.params.id);
  const { date, time, end_time, title, place, category } = req.body;

  if (!title || !date) {
    res.status(400).json({ error: "Titolo e giorno sono obbligatori" });
    return;
  }
  
  if (category && !CATEGORIES.includes(category)) {
    res.status(400).json({ error: "Categoria non valida" });
    return;
  }

  // "fino alle 10:30" ha senso solo se c'è anche l'ora d'inizio
  if (end_time && !time) {
    res.status(400).json({ error: "Per l'ora di fine serve anche l'ora di inizio" });
    return;
  }

  // Leggo il viaggio: mi servono le sue date per il controllo sotto.
  // "as" dice a TypeScript che forma hanno i dati (start ed end sono
  // TEXT NOT NULL nel database, quindi sempre testo).
  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(tripId) as
    { start: string; end: string } | undefined;

  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // Regola: il giorno deve stare dentro le date del viaggio
  if (date < trip.start || date > trip.end) {
    res.status(400).json({ error: "Il giorno deve essere dentro le date del viaggio" });
    return;
  }

  // time e place sono facoltativi: se sono vuoti ("") salvo null
  // time, end_time, place e category sono facoltativi: se sono vuoti salvo null
  const result = db
    .prepare(
      "INSERT INTO activities (trip_id, date, time, end_time, title, place, category) VALUES (?, ?, ?, ?, ?, ?, ?)"
    )
    .run(tripId, date, time || null, end_time || null, title, place || null, category || null);

  const activity = db.prepare("SELECT * FROM activities WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(activity);
});

// -------------------------------------------------------------
//  ELIMINA: un'attività dato il suo id
// -------------------------------------------------------------
activitiesRouter.delete("/activities/:id", (req, res) => {
  const result = db.prepare("DELETE FROM activities WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {
    res.status(404).json({ error: "Attività non trovata" });
    return;
  }

  res.status(204).end();
});
