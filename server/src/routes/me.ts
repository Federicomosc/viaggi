// =============================================================
//  ROTTE: IL TUO PROFILO (pagina Account)
//
//  GET /api/me  → il tuo profilo; al primo accesso lo crea dai dati Google
//  PUT /api/me  → salva nome, cognome, "Parto da" e l'aspetto dell'app
//
//  Chi sei lo sa login.ts (res.locals.utente): nessun id nell'indirizzo,
//  così nessuno può leggere o cambiare il profilo di un altro.
// =============================================================

import { Router } from "express";
import { una } from "../db";
import { controllaProfilo, nomeDaGoogle } from "../profilo";

export const meRouter = Router();

// Tutte le colonne tranne uid (al client non serve)
const COLONNE = "email, nome, cognome, parto_da, accento, tema, sfondo";

meRouter.get("/me", async (_req, res) => {
  const { uid, email, name } = res.locals.utente;
  const { nome, cognome } = nomeDaGoogle(name, email);

  // ON CONFLICT DO NOTHING: se la riga c'è già non fa niente (i tuoi cambiamenti restano)
  await una(
    "INSERT INTO utenti (uid, email, nome, cognome) VALUES (?, ?, ?, ?) ON CONFLICT (uid) DO NOTHING",
    uid, email, nome, cognome
  );

  res.json(await una(`SELECT ${COLONNE} FROM utenti WHERE uid = ?`, uid));
});

meRouter.put("/me", async (req, res) => {
  const { uid } = res.locals.utente;

  const error = controllaProfilo(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const { nome, cognome = "", parto_da = "", accento, tema, sfondo } = req.body;
  const profilo = await una(
    `UPDATE utenti SET nome = ?, cognome = ?, parto_da = ?, accento = ?, tema = ?, sfondo = ? WHERE uid = ? RETURNING ${COLONNE}`,
    String(nome).trim(), String(cognome).trim(), String(parto_da).trim(), accento, tema, sfondo, uid
  );

  // Nessuna riga = il profilo non è mai stato creato (il client chiama prima GET)
  if (!profilo) {
    res.status(404).json({ error: "Profilo non trovato: ricarica la pagina" });
    return;
  }

  res.json(profilo);
});
