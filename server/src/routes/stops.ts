// =============================================================
//  ROTTE: TAPPE (le città del percorso)
//
//  GET    /api/trips/:id/stops  → le tappe di un viaggio, in ordine di data
//  POST   /api/trips/:id/stops  → aggiunge una tappa a un viaggio
//  DELETE /api/stops/:id        → elimina una tappa
// =============================================================

import { Router } from "express";
import { db } from "../db";

export const stopsRouter = Router();

// -------------------------------------------------------------
//  LEGGI: le tappe di un viaggio, dalla prima all'ultima
// -------------------------------------------------------------
stopsRouter.get("/trips/:id/stops", (req, res) => {
  const stops = db
    .prepare("SELECT * FROM stops WHERE trip_id = ? ORDER BY start, end")
    .all(Number(req.params.id));
  res.json(stops);
});

// -------------------------------------------------------------
//  CREA: aggiunge una tappa a un viaggio
// -------------------------------------------------------------
stopsRouter.post("/trips/:id/stops", (req, res) => {
  const tripId = Number(req.params.id);
  const { city, start, end } = req.body;

  if (!city || !start || !end) {
    res.status(400).json({ error: "Città, arrivo e partenza sono obbligatori" });
    return;
  }

  // Le date "AAAA-MM-GG" si confrontano come testo
  if (end < start) {
    res.status(400).json({ error: "Non puoi ripartire prima di arrivare" });
    return;
  }

  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(tripId) as
    { start: string; end: string } | undefined;

  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  if (start < trip.start || end > trip.end) {
    res.status(400).json({ error: "La tappa deve stare dentro le date del viaggio" });
    return;
  }

  const result = db
    .prepare("INSERT INTO stops (trip_id, city, start, end) VALUES (?, ?, ?, ?)")
    .run(tripId, city, start, end);

  const stop = db.prepare("SELECT * FROM stops WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(stop);
});

// -------------------------------------------------------------
//  ELIMINA: una tappa dato il suo id
// -------------------------------------------------------------
stopsRouter.delete("/stops/:id", (req, res) => {
  const result = db.prepare("DELETE FROM stops WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {
    res.status(404).json({ error: "Tappa non trovata" });
    return;
  }

  res.status(204).end();
});
