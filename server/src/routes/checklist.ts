// =============================================================
//  ROTTE: CHECKLIST (le cose da portare)
//
//  GET    /api/trips/:id/checklist  → le voci di un viaggio
//  POST   /api/trips/:id/checklist  → aggiunge una voce a un viaggio
//  PUT    /api/checklist/:id        → modifica una voce
//  PATCH  /api/checklist/:id        → spunta / toglie la spunta
//  DELETE /api/checklist/:id        → elimina una voce
// =============================================================

import { Router } from "express";
import { aggiorna, tutte, una, rottaElimina } from "../db";
import { troppoLungo, type Corpo } from "../testo";

export const checklistRouter = Router();

// I gruppi ammessi (gli stessi del CHECK nella tabella)
const CATEGORIES: readonly unknown[] = ["documenti", "elettronica", "vestiti", "igiene", "altro"];

// -------------------------------------------------------------
//  LEGGI: le voci di un viaggio, nell'ordine in cui sono state create
// -------------------------------------------------------------
checklistRouter.get("/trips/:id/checklist", async (req, res) => {
  res.json(await tutte("SELECT * FROM checklist WHERE trip_id = ? ORDER BY id", Number(req.params.id)));
});

// Il messaggio d'errore, oppure null se va tutto bene
async function controllaVoce(dati: Corpo, tripId: number) {
  if (!dati.text) return "Scrivi cosa portare";
  const lungo = troppoLungo(dati, ["text"]);
  if (lungo) return lungo;
  if (dati.category && !CATEGORIES.includes(dati.category)) return "Gruppo non valido";
  // Chi ci pensa (facoltativo): deve viaggiare in questo viaggio
  if (dati.member_id && !(Number.isInteger(Number(dati.member_id)) && await una("SELECT id FROM members WHERE id = ? AND trip_id = ?", Number(dati.member_id), tripId))) {
    return "Questa persona non è nel viaggio";
  }
  return null;
}

// -------------------------------------------------------------
//  CREA: aggiunge una voce a un viaggio
// -------------------------------------------------------------
checklistRouter.post("/trips/:id/checklist", async (req, res) => {
  const tripId = Number(req.params.id);
  const { text, category, member_id } = req.body;

  const error = await controllaVoce(req.body, tripId);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  // l'id lo riempie il database; gruppo e persona sono facoltativi
  const item = await una(
    "INSERT INTO checklist (trip_id, text, category, member_id, done) VALUES (?, ?, ?, ?, ?) RETURNING *",
    tripId, text, category || null, member_id || null, req.body.done ? 1 : 0
  );
  res.status(201).json(item);
});

// MODIFICA: testo, gruppo, persona e spunta insieme
checklistRouter.put("/checklist/:id", async (req, res) => {
  const { text, category, member_id, done } = req.body;
  const error = await controllaVoce(req.body, res.locals.viaggio.id);
  if (error) {
    res.status(400).json({ error });
    return;
  }
  res.json(await aggiorna("checklist", Number(req.params.id), { text, category: category || null, member_id: member_id || null, done: done ? 1 : 0 }, res.locals.cambiati));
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
