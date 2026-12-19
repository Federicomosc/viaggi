// =============================================================
//  ROTTE: TAPPE (le città del percorso)
//
//  GET    /api/trips/:id/stops  → le tappe di un viaggio, in ordine di data
//  POST   /api/trips/:id/stops  → aggiunge una tappa a un viaggio
//  DELETE /api/stops/:id        → elimina una tappa
// =============================================================

import { Router } from "express";
import { tutte, una, rottaElimina, trovaViaggio } from "../db";
import { troppoLungo } from "../testo";

export const stopsRouter = Router();

// -------------------------------------------------------------
//  LEGGI: le tappe di un viaggio, dalla prima all'ultima
// -------------------------------------------------------------
stopsRouter.get("/trips/:id/stops", async (req, res) => {
  res.json(await tutte(`SELECT * FROM stops WHERE trip_id = ? ORDER BY start, "end"`, Number(req.params.id)));
});

// -------------------------------------------------------------
//  CREA: aggiunge una tappa a un viaggio
// -------------------------------------------------------------
stopsRouter.post("/trips/:id/stops", async (req, res) => {
  const tripId = Number(req.params.id);
  const { city, start, end } = req.body;

  if (!city || !start || !end) {
    res.status(400).json({ error: "Città, arrivo e partenza sono obbligatori" });
    return;
  }

  // Le date "AAAA-MM-GG" si confrontano come testo
  const lungo = troppoLungo(req.body, ["city"]);
  if (lungo) {
    res.status(400).json({ error: lungo });
    return;
  }

  if (end < start) {
    res.status(400).json({ error: "Non puoi ripartire prima di arrivare" });
    return;
  }

  const trip = await trovaViaggio(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  if (start < trip.start || end > trip.end) {
    res.status(400).json({ error: "La tappa deve stare dentro le date del viaggio" });
    return;
  }

  const stop = await una(
    `INSERT INTO stops (trip_id, city, start, "end") VALUES (?, ?, ?, ?) RETURNING *`,
    tripId, city, start, end
  );
  res.status(201).json(stop);
});

// ELIMINA: una tappa dato il suo id
stopsRouter.delete("/stops/:id", rottaElimina("stops", "Tappa non trovata"));
