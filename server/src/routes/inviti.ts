// =============================================================
//  ROTTE: INVITI (il link che mandi su WhatsApp)
//
//  GET  /api/inviti/:codice → che viaggio è e chi c'è già (per la pagina "Unisciti")
//  POST /api/inviti/:codice → entri nel viaggio; rimanda { trip_id }
//
//  C'è anche l'invito all'app (INVITO_APP nelle variabili del server): stesso indirizzo, ma non fa entrare
//  in nessun viaggio. Dà solo il permesso di creare i propri. Per spegnerlo si cambia o si toglie la variabile.
//
//  Chiunque abbia fatto l'accesso può aprire un invito: il codice è il permesso.
//  Un codice cambiato con "Nuovo link" risponde 404 "Questo invito non è più valido".
// =============================================================

import { Router } from "express";
import { tutte, una, esegui, transazione } from "../db";
import { assicuraProfilo, fermaPersona } from "./me";
import { avvisaViaggio } from "../notifiche";
import { segnaCambiato } from "../viaggio";

export const invitiRouter = Router();

export type Invito = {
  trip: { id: number; name: string; start: string; end: string; code: string | null };
  persone: { name: string; foto: string | null }[];
  ci_sei: boolean;
  scaduto: boolean;
};

const NON_VALIDO = "Questo invito non è più valido: il link è stato cambiato o il viaggio non c'è più. Chiedine uno nuovo a chi viaggia con te";
const SCADUTO = "Questo invito è scaduto: chiedi un link nuovo a chi viaggia con te";
const VALE = "(invito_scade IS NULL OR invito_scade > now())";   // vuoto = un link di prima che avessero una scadenza

export async function trovaInvito(codice: string, uid: string): Promise<Invito | null> {
  const riga = await una<Invito["trip"] & { vale: boolean }>(`SELECT id, name, start, "end", code, ${VALE} AS vale FROM trips WHERE invito = ?`, codice);
  if (!riga) return null;
  const { vale, ...trip } = riga;
  const persone = await tutte<{ name: string; foto: string | null; uid: string }>(
    "SELECT u.nome AS name, u.foto, m.uid FROM members m JOIN utenti u ON u.uid = m.uid WHERE m.trip_id = ? ORDER BY m.id",
    trip.id
  );
  return {
    trip,
    persone: persone.map(({ name, foto }) => ({ name, foto })),
    ci_sei: persone.some((p) => p.uid === uid),
    scaduto: !vale,
  };
}

// Se ci sei già non succede niente (ON CONFLICT): aprire il link due volte è innocuo
// FOR UPDATE: se intanto il link viene cambiato, o entri prima o il link non vale già più
export const unisciti = (uid: string, codice: string) => transazione(async (): Promise<number | "scaduto" | null> => {
  const trip = await una<{ id: number; vale: boolean }>(`SELECT id, ${VALE} AS vale FROM trips WHERE invito = ? FOR UPDATE`, codice);
  if (!trip) return null;
  if (!trip.vale && !(await una("SELECT 1 FROM members WHERE trip_id = ? AND uid = ?", trip.id, uid))) return "scaduto";
  await fermaPersona(uid);
  const nuovo = await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?) ON CONFLICT (trip_id, uid) DO NOTHING", trip.id, uid);
  await esegui("UPDATE utenti SET ammesso = TRUE WHERE uid = ? AND NOT ammesso", uid);   // ora può creare viaggi suoi
  if (nuovo) {   // è entrato adesso (non era già dentro): gli altri lo vedono subito e ricevono la notifica
    await segnaCambiato(trip.id, uid);
    await avvisaViaggio(trip.id, uid, "è entrato nel viaggio", `/trips/${trip.id}/panoramica`);
  }
  return trip.id;
});

// INVITI_FERMI=1 nelle variabili del server: nessuno entra da un link e tutto il resto funziona. Per fermare solo questo, senza tornare a una versione vecchia
invitiRouter.use("/inviti", (_req, res, next) => {
  if (process.env.INVITI_FERMI) return void res.status(503).json({ error: "Gli inviti sono fermi per qualche ora: riprova più tardi." });
  next();
});

const perLApp = (codice: string) => codice === process.env.INVITO_APP;

invitiRouter.get("/inviti/:codice", async (req, res) => {
  if (perLApp(req.params.codice)) {
    res.json({ app: true, ci_sei: !!(await una("SELECT 1 FROM utenti WHERE uid = ? AND ammesso", res.locals.utente.uid)) });
    return;
  }
  const invito = await trovaInvito(req.params.codice, res.locals.utente.uid);
  if (!invito) {
    res.status(404).json({ error: NON_VALIDO });
    return;
  }
  if (invito.scaduto && !invito.ci_sei) {
    res.status(410).json({ error: SCADUTO });
    return;
  }
  res.json(invito);
});

invitiRouter.post("/inviti/:codice", async (req, res) => {
  // Chi entra deve esistere in utenti (members.uid punta lì)
  await assicuraProfilo(res.locals.utente);
  if (perLApp(req.params.codice)) {
    await esegui("UPDATE utenti SET ammesso = TRUE WHERE uid = ? AND eliminazione IS NULL", res.locals.utente.uid);
    res.json({ trip_id: null });
    return;
  }
  const tripId = await unisciti(res.locals.utente.uid, req.params.codice);
  if (tripId === null) {
    res.status(404).json({ error: NON_VALIDO });
    return;
  }
  if (tripId === "scaduto") {
    res.status(410).json({ error: SCADUTO });
    return;
  }
  res.json({ trip_id: tripId });
});
