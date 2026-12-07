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
import { db } from "../db";
import { controllaProfilo, nomeDaGoogle } from "../profilo";

export const meRouter = Router();

// Tutte le colonne tranne uid (al client non serve)
function leggiProfilo(uid: string) {
  return db
    .prepare("SELECT email, nome, cognome, parto_da, accento, tema, sfondo FROM utenti WHERE uid = ?")
    .get(uid);
}

meRouter.get("/me", (_req, res) => {
  const { uid, email, name } = res.locals.utente;
  const { nome, cognome } = nomeDaGoogle(name, email);

  // OR IGNORE: se la riga c'è già non fa niente (i tuoi cambiamenti restano)
  db.prepare("INSERT OR IGNORE INTO utenti (uid, email, nome, cognome) VALUES (?, ?, ?, ?)").run(uid, email, nome, cognome);

  res.json(leggiProfilo(uid));
});

meRouter.put("/me", (req, res) => {
  const { uid } = res.locals.utente;

  const error = controllaProfilo(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const { nome, cognome = "", parto_da = "", accento, tema, sfondo } = req.body;
  const result = db
    .prepare("UPDATE utenti SET nome = ?, cognome = ?, parto_da = ?, accento = ?, tema = ?, sfondo = ? WHERE uid = ?")
    .run(String(nome).trim(), String(cognome).trim(), String(parto_da).trim(), accento, tema, sfondo, uid);

  // Nessuna riga = il profilo non è mai stato creato (il client chiama prima GET)
  if (result.changes === 0) {
    res.status(404).json({ error: "Profilo non trovato: ricarica la pagina" });
    return;
  }

  res.json(leggiProfilo(uid));
});
