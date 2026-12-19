// =============================================================
//  ROTTE: INVITI (il link che mandi su WhatsApp)
//
//  GET  /api/inviti/:codice → che viaggio è e chi c'è già (per la pagina "Unisciti")
//  POST /api/inviti/:codice → entri nel viaggio; rimanda { trip_id }
//
//  Chiunque abbia fatto l'accesso può aprire un invito: il codice è il permesso.
//  Un codice cambiato con "Nuovo link" risponde 404 "Questo invito non è più valido".
// =============================================================

import { Router } from "express";
import { tutte, una, esegui } from "../db";
import { assicuraProfilo } from "./me";
import { avvisaViaggio } from "../notifiche";
import { segnaCambiato } from "../viaggio";

export const invitiRouter = Router();

export type Invito = {
  trip: { id: number; name: string; start: string; end: string; code: string | null };
  persone: { name: string; foto: string | null }[];
  ci_sei: boolean;
};

const NON_VALIDO = "Questo invito non è più valido";

export async function trovaInvito(codice: string, uid: string): Promise<Invito | null> {
  const trip = await una<Invito["trip"]>(`SELECT id, name, start, "end", code FROM trips WHERE invito = ?`, codice);
  if (!trip) return null;
  const persone = await tutte<{ name: string; foto: string | null; uid: string }>(
    "SELECT u.nome AS name, u.foto, m.uid FROM members m JOIN utenti u ON u.uid = m.uid WHERE m.trip_id = ? ORDER BY m.id",
    trip.id
  );
  return {
    trip,
    persone: persone.map(({ name, foto }) => ({ name, foto })),
    ci_sei: persone.some((p) => p.uid === uid),
  };
}

// Se ci sei già non succede niente (ON CONFLICT): aprire il link due volte è innocuo
export async function unisciti(uid: string, codice: string): Promise<number | null> {
  const trip = await una<{ id: number }>("SELECT id FROM trips WHERE invito = ?", codice);
  if (!trip) return null;
  const nuovo = await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?) ON CONFLICT (trip_id, uid) DO NOTHING", trip.id, uid);
  await esegui("UPDATE utenti SET ammesso = TRUE WHERE uid = ? AND NOT ammesso", uid);   // ora può creare viaggi suoi
  if (nuovo) {   // è entrato adesso (non era già dentro): gli altri lo vedono subito e ricevono la notifica
    await segnaCambiato(trip.id, uid);
    await avvisaViaggio(trip.id, uid, "è entrato nel viaggio", `/trips/${trip.id}/panoramica`);
  }
  return trip.id;
}

invitiRouter.get("/inviti/:codice", async (req, res) => {
  const invito = await trovaInvito(req.params.codice, res.locals.utente.uid);
  if (!invito) {
    res.status(404).json({ error: NON_VALIDO });
    return;
  }
  res.json(invito);
});

invitiRouter.post("/inviti/:codice", async (req, res) => {
  // Chi entra deve esistere in utenti (members.uid punta lì)
  await assicuraProfilo(res.locals.utente);
  const tripId = await unisciti(res.locals.utente.uid, req.params.codice);
  if (tripId === null) {
    res.status(404).json({ error: NON_VALIDO });
    return;
  }
  res.json({ trip_id: tripId });
});
