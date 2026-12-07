// =============================================================
//  ROTTE: COMPAGNI DI VIAGGIO ("In viaggio insieme")
//
//  GET    /api/trips/:id/members  → chi viaggia, tu per primo
//  POST   /api/trips/:id/members  → aggiunge una persona (per ora solo il nome)
//  DELETE /api/members/:id        → toglie una persona dal viaggio
// =============================================================

import { Router } from "express";
import { db, rottaElimina, trovaViaggio } from "../db";

export const membersRouter = Router();

membersRouter.get("/trips/:id/members", (req, res) => {
  const members = db
    .prepare("SELECT * FROM members WHERE trip_id = ? ORDER BY is_me DESC, id")
    .all(Number(req.params.id));
  res.json(members);
});

membersRouter.post("/trips/:id/members", (req, res) => {
  const tripId = Number(req.params.id);
  const name = String(req.body.name ?? "").trim();

  if (!name) {
    res.status(400).json({ error: "Scrivi il nome" });
    return;
  }

  if (!trovaViaggio(tripId)) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const result = db
    .prepare("INSERT INTO members (trip_id, name, is_me) VALUES (?, ?, ?)")
    .run(tripId, name, req.body.is_me ? 1 : 0);

  const member = db.prepare("SELECT * FROM members WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(member);
});

membersRouter.delete("/members/:id", rottaElimina("members", "Persona non trovata"));
