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
import { una, esegui } from "../db";
import { controllaProfilo, nomeDaGoogle } from "../profilo";

export const meRouter = Router();

// Tutte le colonne tranne uid (al client non serve)
const COLONNE = "email, nome, cognome, parto_da, accento, tema";

// Il tuo profilo esiste sempre: al primo accesso lo crea dai dati Google.
// Lo usano anche la creazione di un viaggio e l'accettazione di un invito
// (members punta a utenti: un amico nuovo potrebbe accettare prima di aprire il profilo).
// Se c'è già, aggiorna solo la foto: nome e cognome li hai magari cambiati tu.
export async function assicuraProfilo(utente: { uid: string; email: string; name?: string; foto: string | null }) {
  const { nome, cognome } = nomeDaGoogle(utente.name, utente.email);
  await esegui(
    `INSERT INTO utenti (uid, email, nome, cognome, foto) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (uid) DO UPDATE SET foto = EXCLUDED.foto`,
    utente.uid, utente.email, nome, cognome, utente.foto
  );
}

meRouter.get("/me", async (_req, res) => {
  await assicuraProfilo(res.locals.utente);
  res.json(await una(`SELECT ${COLONNE} FROM utenti WHERE uid = ?`, res.locals.utente.uid));
});

meRouter.put("/me", async (req, res) => {
  const { uid } = res.locals.utente;

  const error = controllaProfilo(req.body);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const { nome, cognome = "", parto_da = "", accento, tema } = req.body;
  const profilo = await una(
    `UPDATE utenti SET nome = ?, cognome = ?, parto_da = ?, accento = ?, tema = ? WHERE uid = ? RETURNING ${COLONNE}`,
    String(nome).trim(), String(cognome).trim(), String(parto_da).trim(), accento, tema, uid
  );

  // Nessuna riga = il profilo non è mai stato creato (il client chiama prima GET)
  if (!profilo) {
    res.status(404).json({ error: "Profilo non trovato: ricarica la pagina" });
    return;
  }

  res.json(profilo);
});
