// =============================================================
//  ROTTE: IL TUO PROFILO (pagina Account)
//
//  GET /api/me  → il tuo profilo; al primo accesso lo crea dai dati Google
//  PUT /api/me  → salva nome, cognome, "Parto da" e l'aspetto dell'app
//  POST /api/me/notifiche → salva l'indirizzo di questo telefono per le notifiche
//
//  Chi sei lo sa login.ts (res.locals.utente): nessun id nell'indirizzo,
//  così nessuno può leggere o cambiare il profilo di un altro.
// =============================================================

import { Router } from "express";
import { getMessaging } from "firebase-admin/messaging";
import { una, esegui } from "../db";
import { controllaProfilo, nomeDaGoogle } from "../profilo";

export const meRouter = Router();

// Tutte le colonne tranne uid (al client non serve)
const COLONNE = "email, nome, cognome, parto_da, accento, tema, ammesso";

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

// Il client ha avuto da Firebase l'indirizzo di questo telefono: lo salvo e mando subito
// una notifica di prova, così vedi che funziona. Se Firebase la rifiuta, l'indirizzo non vale: lo tolgo.
meRouter.post("/me/notifiche", async (req, res) => {
  const { token } = req.body ?? {};
  if (typeof token !== "string" || token.length < 20 || token.length > 4096) {
    res.status(400).json({ error: "Indirizzo per le notifiche non valido" });
    return;
  }
  await esegui(
    "INSERT INTO notifiche_token (token, uid) VALUES (?, ?) ON CONFLICT (token) DO UPDATE SET uid = EXCLUDED.uid",
    token, res.locals.utente.uid
  );
  try {
    await getMessaging().send({ token, notification: { title: "Notifiche attive", body: "Da ora Kippu ti avvisa qui." } });
  } catch (err) {
    console.error("Notifica di prova:", err);
    await esegui("DELETE FROM notifiche_token WHERE token = ?", token);
    res.status(502).json({ error: "Non riesco a mandare notifiche a questo dispositivo. Riprova più tardi." });
    return;
  }
  res.json({ ok: true });   // invia() nel client legge sempre un JSON
});
