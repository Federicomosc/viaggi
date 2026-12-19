// =============================================================
//  ROTTE: CHECKLIST (le cose da portare)
//
//  GET    /api/trips/:id/checklist  → le voci di un viaggio
//  POST   /api/trips/:id/checklist  → aggiunge una voce a un viaggio
//  PATCH  /api/checklist/:id        → spunta / toglie la spunta
//  DELETE /api/checklist/:id        → elimina una voce
// =============================================================

import { Router } from "express";
import { tutte, una, rottaElimina, trovaViaggio } from "../db";
import { troppoLungo } from "../testo";

export const checklistRouter = Router();

// I gruppi ammessi (gli stessi del CHECK nella tabella)
const CATEGORIES = ["documenti", "elettronica", "vestiti", "igiene", "altro"];

// -------------------------------------------------------------
//  LEGGI: le voci di un viaggio, nell'ordine in cui sono state create
// -------------------------------------------------------------
checklistRouter.get("/trips/:id/checklist", async (req, res) => {
  res.json(await tutte("SELECT * FROM checklist WHERE trip_id = ? ORDER BY id", Number(req.params.id)));
});

// -------------------------------------------------------------
//  CREA: aggiunge una voce a un viaggio
// -------------------------------------------------------------
checklistRouter.post("/trips/:id/checklist", async (req, res) => {
  const tripId = Number(req.params.id);
  const { text, category, member_id } = req.body;

  if (!text) {
    res.status(400).json({ error: "Scrivi cosa portare" });
    return;
  }
  const lungo = troppoLungo(req.body, ["text"]);
  if (lungo) {
    res.status(400).json({ error: lungo });
    return;
  }

  if (!(await trovaViaggio(tripId))) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  if (category && !CATEGORIES.includes(category)) {
    res.status(400).json({ error: "Gruppo non valido" });
    return;
  }

  // Chi ci pensa (facoltativo): deve viaggiare in questo viaggio
  if (member_id && !(await una("SELECT id FROM members WHERE id = ? AND trip_id = ?", member_id, tripId))) {
    res.status(400).json({ error: "Questa persona non è nel viaggio" });
    return;
  }

  // id e done li riempie il database (automatico e DEFAULT 0); gruppo e persona sono facoltativi
  const item = await una(
    "INSERT INTO checklist (trip_id, text, category, member_id) VALUES (?, ?, ?, ?) RETURNING *",
    tripId, text, category || null, member_id || null
  );
  res.status(201).json(item);
});

// -------------------------------------------------------------
//  MODIFICA (parziale): spunta o toglie la spunta
//  PATCH invece di PUT perché cambio solo un campo (done)
// -------------------------------------------------------------
checklistRouter.patch("/checklist/:id", async (req, res) => {
  const id = Number(req.params.id);
  const done = req.body.done ? 1 : 0;   // qualsiasi valore "vero" → 1, altrimenti 0

  const item = await una("UPDATE checklist SET done = ? WHERE id = ? RETURNING *", done, id);

  if (!item) {
    res.status(404).json({ error: "Voce non trovata" });
    return;
  }

  res.json(item);
});

// ELIMINA: una voce dato il suo id
checklistRouter.delete("/checklist/:id", rottaElimina("checklist", "Voce non trovata"));
