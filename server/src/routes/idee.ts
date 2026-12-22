// =============================================================
//  ROTTE: IDEE (posti salvati, non ancora nel programma)
//
//  GET    /api/trips/:id/idee  → le idee di un viaggio
//  POST   /api/trips/:id/idee  → salva un posto trovato nella mappa
//  DELETE /api/idee/:id        → toglie un'idea (anche quando la metti nel programma)
// =============================================================

import { Router } from "express";
import { tutte, una, rottaElimina } from "../db";
import { coordinate, fotoConsentita } from "../posto";

export const ideeRouter = Router();

ideeRouter.get("/trips/:id/idee", async (_req, res) => {
  res.json(await tutte("SELECT * FROM idee WHERE trip_id = ? ORDER BY id", res.locals.viaggio.id));
});

ideeRouter.post("/trips/:id/idee", async (req, res) => {
  const nome = String(req.body.nome ?? "").trim().slice(0, 200);
  const dove = coordinate(req.body.lat, req.body.lng);
  if (!nome || !dove) {
    res.status(400).json({ error: "Manca il nome o la posizione del posto" });
    return;
  }
  const testo = (v: unknown) => String(v ?? "").trim().slice(0, 200) || null;
  // Solo foto di Wikipedia: un indirizzo qualsiasi farebbe sapere a chiunque quando gli altri aprono il viaggio
  const foto = fotoConsentita(req.body.foto);
  const idea = await una(
    "INSERT INTO idee (trip_id, nome, zona, tipo, foto, lat, lng, creata_da, wiki) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *",
    res.locals.viaggio.id, nome, testo(req.body.zona), testo(req.body.tipo), foto, dove.lat, dove.lng, res.locals.utente.uid,
    /^https:\/\/[a-z]+\.wikipedia\.org\/\S{1,400}$/.test(req.body.wiki) ? req.body.wiki : null
  );
  res.status(201).json(idea);
});

ideeRouter.delete("/idee/:id", rottaElimina("idee", "Idea non trovata"));
