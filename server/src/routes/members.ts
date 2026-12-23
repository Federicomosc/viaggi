// =============================================================
//  ROTTE: COMPAGNI DI VIAGGIO ("In viaggio insieme")
//
//  GET    /api/trips/:id/members  → chi viaggia, tu per primo
//  DELETE /api/members/:id        → toglie una persona (il creatore) o esci tu (gli altri)
//
//  Non si aggiungono persone a mano: si entra solo dal link d'invito (routes/inviti.ts).
// =============================================================

import { Router } from "express";
import { tutte, una, esegui } from "../db";
import { puoTogliere } from "../permessi";
import { nuovoCodice } from "../invito";

export const membersRouter = Router();

export const leggiMembri = (tripId: number, uid: string) =>
  tutte(
    `SELECT m.id, m.trip_id, m.uid, u.nome AS name, u.foto,
            m.uid = ? AS is_me, m.uid = t.creato_da AS creatore
     FROM members m JOIN utenti u ON u.uid = m.uid JOIN trips t ON t.id = m.trip_id
     WHERE m.trip_id = ?
     ORDER BY m.uid = ? DESC, m.id`,
    uid, tripId, uid
  );

membersRouter.get("/trips/:id/members", async (_req, res) => {
  res.json(await leggiMembri(res.locals.viaggio.id, res.locals.utente.uid));
});

membersRouter.delete("/members/:id", async (req, res) => {
  // viaggio.ts ha già controllato che la riga esista e che tu sia nel suo viaggio
  const riga = await una<{ uid: string }>("SELECT uid FROM members WHERE id = ?", Number(req.params.id));
  const errore = puoTogliere({ seiCreatore: res.locals.viaggio.seiCreatore, togliTe: riga!.uid === res.locals.utente.uid });
  if (errore) {
    res.status(403).json({ error: errore });
    return;
  }
  // Se ne vanno anche i suoi documenti privati: nessun altro potrebbe più vederli
  await esegui("DELETE FROM allegati WHERE trip_id = ? AND creato_da = ? AND privato", res.locals.viaggio.id, riga!.uid);
  await esegui("DELETE FROM members WHERE id = ?", Number(req.params.id));
  // Chi è stato tolto ha ancora il link d'invito: si cambia, se no rientrerebbe da solo
  if (riga!.uid !== res.locals.utente.uid) await esegui("UPDATE trips SET invito = ? WHERE id = ?", nuovoCodice(), res.locals.viaggio.id);
  res.status(204).end();
});
