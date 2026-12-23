// =============================================================
//  ROTTE: IL TUO PROFILO (pagina Account)
//
//  GET /api/me  → il tuo profilo; al primo accesso lo crea dai dati Google
//  PUT /api/me  → salva nome, cognome, "Parto da" e l'aspetto dell'app
//  POST /api/me/notifiche → salva l'indirizzo di questo telefono per le notifiche
//  POST /api/me/esci-ovunque → chiude l'accesso su tutti i dispositivi (telefono perso)
//  DELETE /api/me → elimina il tuo account (vedi eliminaAccount)
//
//  Chi sei lo sa login.ts (res.locals.utente): nessun id nell'indirizzo,
//  così nessuno può leggere o cambiare il profilo di un altro.
// =============================================================

import { Router } from "express";
import { getMessaging } from "firebase-admin/messaging";
import { getAuth } from "firebase-admin/auth";
import { tutte, una, esegui, transazione } from "../db";
import { controllaProfilo, nomeDaGoogle } from "../profilo";
import { guasto } from "../guasto";

export const meRouter = Router();

// Tutte le colonne tranne uid (al client non serve)
const COLONNE = "email, nome, cognome, parto_da, accento, tema, ammesso";

// Il tuo profilo esiste sempre: al primo accesso lo crea dai dati Google.
// Lo usano anche la creazione di un viaggio e l'accettazione di un invito
// (members punta a utenti: un amico nuovo potrebbe accettare prima di aprire il profilo).
// Se c'è già, aggiorna solo la foto: nome e cognome li hai magari cambiati tu.
export async function assicuraProfilo(utente: { uid: string; email: string; name?: string; foto: string | null }) {
  const { nome, cognome } = nomeDaGoogle(utente.name, utente.email);
  const r = await una<{ eliminazione: string | null }>(
    `INSERT INTO utenti (uid, email, nome, cognome, foto) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT (uid) DO UPDATE SET foto = CASE WHEN utenti.eliminazione IS NULL THEN EXCLUDED.foto END RETURNING eliminazione`,
    utente.uid, utente.email, nome, cognome, utente.foto
  );
  if (r!.eliminazione) throw eliminato();
}
// Un account eliminato a metà non ricomincia da capo: si può solo finire di eliminarlo
const eliminato = () => Object.assign(new Error("Hai chiesto di eliminare questo account: manca solo l'ultimo passaggio."), { status: 410 });
// Dentro una transazione che ti mette in un viaggio: se dall'altro telefono stai eliminando l'account si aspetta, e poi si dice di no.
// L'ordine è sempre lo stesso, prima i viaggi e poi la persona: se no due richieste si aspettano a vicenda
export async function fermaPersona(uid: string) {
  if ((await una<{ eliminazione: string | null }>("SELECT eliminazione FROM utenti WHERE uid = ? FOR UPDATE", uid))?.eliminazione) throw eliminato();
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
    "INSERT INTO notifiche_token (token, uid, dettagli) VALUES (?, ?, ?) ON CONFLICT (token) DO UPDATE SET uid = EXCLUDED.uid, dettagli = EXCLUDED.dettagli",
    token, res.locals.utente.uid, req.body.dettagli === true   // di base sullo schermo bloccato non si legge niente del viaggio
  );
  try {
    await getMessaging().send({ token, notification: { title: "Notifiche attive", body: "Da ora Kippu ti avvisa qui." } });
  } catch (err) {
    console.error("Notifica di prova:", guasto(err));
    await esegui("DELETE FROM notifiche_token WHERE token = ?", token);
    res.status(502).json({ error: "Non riesco a mandare notifiche a questo dispositivo. Riprova più tardi." });
    return;
  }
  res.json({ ok: true });   // invia() nel client legge sempre un JSON
});

// Esci da questo telefono: qui non arrivano più notifiche. Gli altri tuoi telefoni restano collegati
meRouter.delete("/me/notifiche", async (req, res) => {
  await esegui("DELETE FROM notifiche_token WHERE token = ? AND uid = ?", String(req.body.token ?? ""), res.locals.utente.uid);
  res.status(204).end();
});

// Telefono perso: nessun dispositivo può più rinnovare il pass. Quello che hanno in mano dura al massimo un'ora
meRouter.post("/me/esci-ovunque", async (_req, res) => {
  res.json(await esciOvunque(res.locals.utente.uid, (uid) => getAuth().revokeRefreshTokens(uid)));
});
// Prima la revoca: se non riesce è un errore, e l'app non tocca niente. Se poi inciampano solo gli indirizzi delle notifiche, la revoca c'è e lo si dice
export async function esciOvunque(uid: string, revoca: (uid: string) => Promise<unknown>) {
  await revoca(uid);
  return { revocato: true, notifiche: await esegui("DELETE FROM notifiche_token WHERE uid = ?", uid).then(() => true, () => false) };
}

// Eliminare l'account. Il profilo non si cancella del tutto: le spese divise con gli amici puntano a te,
// e i loro conti devono tornare. Diventi "Utente eliminato", senza email né foto.
// I viaggi che hai creato: se ci sono altri passano al primo arrivato dopo di te, altrimenti si eliminano.
export async function eliminaAccount(uid: string) {
  const RIPARTI = new Error("Intanto sei entrato in un altro viaggio");
  for (let giro = 0; ; giro++) try { return await elimina(uid, RIPARTI); } catch (e) { if (e !== RIPARTI || giro > 4) throw e; }
}
// Prima si fermano tutti i tuoi viaggi: chi ci entra, chi ne esce e chi elimina l'account insieme a te passa prima o dopo, mai in mezzo.
// Poi la tua persona. Se nel frattempo sei entrato in un viaggio non ancora fermo si ricomincia da capo
function elimina(uid: string, riparti: Error) {
  return transazione(async (q) => {
    const tuoi = "FROM trips WHERE creato_da = ? OR id IN (SELECT trip_id FROM members WHERE uid = ?)";
    const fermi = new Set((await q.tutte<{ id: number }>(`SELECT id ${tuoi} ORDER BY id FOR UPDATE`, uid, uid)).map((t) => t.id));
    await q.esegui("SELECT 1 FROM utenti WHERE uid = ? FOR UPDATE", uid);
    if ((await q.tutte<{ id: number }>(`SELECT id ${tuoi}`, uid, uid)).some((t) => !fermi.has(t.id))) throw riparti;
    await q.esegui(
      `UPDATE trips t SET creato_da = (SELECT m.uid FROM members m WHERE m.trip_id = t.id AND m.uid <> ? ORDER BY m.id LIMIT 1)
       WHERE t.creato_da = ? AND EXISTS (SELECT 1 FROM members m WHERE m.trip_id = t.id AND m.uid <> ?)`, uid, uid, uid);
    await q.esegui("DELETE FROM trips WHERE creato_da = ?", uid);
    await q.esegui("DELETE FROM allegati WHERE creato_da = ? AND privato", uid);   // nessun altro potrebbe più vederli
    await q.esegui("DELETE FROM members WHERE uid = ?", uid);
    await q.esegui("DELETE FROM notifiche_token WHERE uid = ?", uid);
    await q.esegui("DELETE FROM letture WHERE uid = ?", uid);
    await q.esegui(
      "UPDATE utenti SET nome = 'Utente eliminato', cognome = '', email = '', parto_da = '', foto = NULL, ammesso = FALSE, eliminazione = 'identita' WHERE uid = ?", uid);
  });
}

// Due passaggi: prima i dati (utenti.eliminazione = 'identita'), poi l'accesso su Firebase ('finita').
// Se il secondo non riesce si riprova, dall'app o ogni mattina (crea.ts), senza rifare il primo. true = finito.
// `togli` si cambia solo nei test
export async function completaEliminazione(uid: string, togli: (uid: string) => Promise<unknown> = (u) => getAuth().deleteUser(u)) {
  const a_che_punto = (await una<{ eliminazione: string | null }>("SELECT eliminazione FROM utenti WHERE uid = ?", uid))?.eliminazione;
  if (a_che_punto === "finita") return true;
  if (!a_che_punto) await eliminaAccount(uid);
  try {
    await togli(uid);
  } catch (err) {
    if ((err as { code?: string }).code !== "auth/user-not-found") {   // non trovato = l'aveva già tolto, e si era persa la risposta
      console.error("Accesso non eliminato:", (err as { code?: string }).code ?? "errore");
      return false;
    }
  }
  await esegui("UPDATE utenti SET eliminazione = 'finita' WHERE uid = ?", uid);
  return true;
}
export async function completaEliminazioni() {
  let fatte = 0;
  for (const { uid } of await tutte<{ uid: string }>("SELECT uid FROM utenti WHERE eliminazione = 'identita' LIMIT 20")) if (await completaEliminazione(uid)) fatte++;
  return fatte;
}

meRouter.delete("/me", async (_req, res) => {
  // Anche l'accesso con Google a Kippu: se un giorno rientri, sei una persona nuova
  if (await completaEliminazione(res.locals.utente.uid)) res.status(204).end();
  else res.status(502).json({ error: "I tuoi dati sono stati eliminati, ma non sono riuscito a chiudere l'accesso. Riprova: manca solo questo." });
});
