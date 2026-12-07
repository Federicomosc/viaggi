// =============================================================
//  ROTTE: COMPAGNI DI VIAGGIO ("In viaggio insieme")
//
//  GET    /api/trips/:id/members  → chi viaggia, tu per primo
//  POST   /api/trips/:id/members  → aggiunge una persona (per ora solo il nome)
//  DELETE /api/members/:id        → toglie una persona dal viaggio
// =============================================================

import { Router } from "express";
import { tutte, una, rottaElimina, trovaViaggio } from "../db";

export const membersRouter = Router();

membersRouter.get("/trips/:id/members", async (req, res) => {
  res.json(await tutte("SELECT * FROM members WHERE trip_id = ? ORDER BY is_me DESC, id", Number(req.params.id)));
});

membersRouter.post("/trips/:id/members", async (req, res) => {
  const tripId = Number(req.params.id);
  const name = String(req.body.name ?? "").trim();

  if (!name) {
    res.status(400).json({ error: "Scrivi il nome" });
    return;
  }

  if (!(await trovaViaggio(tripId))) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const member = await una(
    "INSERT INTO members (trip_id, name, is_me) VALUES (?, ?, ?) RETURNING *",
    tripId, name, req.body.is_me ? 1 : 0
  );
  res.status(201).json(member);
});

membersRouter.delete("/members/:id", rottaElimina("members", "Persona non trovata"));
