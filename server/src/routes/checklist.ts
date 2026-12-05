// =============================================================
//  ROTTE: CHECKLIST (le cose da portare)
//
//  GET    /api/trips/:id/checklist  → le voci di un viaggio
//  POST   /api/trips/:id/checklist  → aggiunge una voce a un viaggio
//  PATCH  /api/checklist/:id        → spunta / toglie la spunta
//  DELETE /api/checklist/:id        → elimina una voce
// =============================================================

import { Router } from "express";
import { db } from "../db";

export const checklistRouter = Router();

// I gruppi ammessi (gli stessi del CHECK nella tabella)
const CATEGORIES = ["documenti", "elettronica", "vestiti", "igiene", "altro"];

// -------------------------------------------------------------
//  LEGGI: le voci di un viaggio, nell'ordine in cui sono state create
// -------------------------------------------------------------
checklistRouter.get("/trips/:id/checklist", (req, res) => {
  const items = db
    .prepare("SELECT * FROM checklist WHERE trip_id = ? ORDER BY id")
    .all(Number(req.params.id));
  res.json(items);
});

// -------------------------------------------------------------
//  CREA: aggiunge una voce a un viaggio
// -------------------------------------------------------------
checklistRouter.post("/trips/:id/checklist", (req, res) => {
  const tripId = Number(req.params.id);
  const { text, category } = req.body;

  if (!text) {
    res.status(400).json({ error: "Scrivi cosa portare" });
    return;
  }

  // Basta sapere se il viaggio esiste: leggo solo l'id
  const trip = db.prepare("SELECT id FROM trips WHERE id = ?").get(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }
  
  if (category && !CATEGORIES.includes(category)) {
    res.status(400).json({ error: "Gruppo non valido" });
    return;
  }

  // id e done li riempie il database (automatico e DEFAULT 0); il gruppo è facoltativo
  const result = db
    .prepare("INSERT INTO checklist (trip_id, text, category) VALUES (?, ?, ?)")
    .run(tripId, text, category || null);

  const item = db.prepare("SELECT * FROM checklist WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(item);
});

// -------------------------------------------------------------
//  MODIFICA (parziale): spunta o toglie la spunta
//  PATCH invece di PUT perché cambio solo un campo (done)
// -------------------------------------------------------------
checklistRouter.patch("/checklist/:id", (req, res) => {
  const id = Number(req.params.id);
  const done = req.body.done ? 1 : 0;   // qualsiasi valore "vero" → 1, altrimenti 0

  const result = db.prepare("UPDATE checklist SET done = ? WHERE id = ?").run(done, id);

  if (result.changes === 0) {
    res.status(404).json({ error: "Voce non trovata" });
    return;
  }

  const item = db.prepare("SELECT * FROM checklist WHERE id = ?").get(id);
  res.json(item);
});

// -------------------------------------------------------------
//  ELIMINA: una voce dato il suo id
// -------------------------------------------------------------
checklistRouter.delete("/checklist/:id", (req, res) => {
  const result = db.prepare("DELETE FROM checklist WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {
    res.status(404).json({ error: "Voce non trovata" });
    return;
  }

  res.status(204).end();
});
