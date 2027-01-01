// =============================================================
//  NIENTE DOPPIONI
//  Se la rete cade mentre il server risponde, il telefono non sa se la riga nuova è stata salvata e la rimanda.
//  Ogni riga nuova porta un codice suo (X-Richiesta): se è già arrivata, qui si ridà l'id di prima senza crearla di nuovo.
//  Il codice vale per quella persona, quel viaggio, quell'indirizzo e quel contenuto (se ne tiene solo l'impronta):
//  con un contenuto diverso si risponde 409 con l'id che c'è già (`riga`), e il telefono manda una modifica.
//  La riga nuova e il suo codice stanno nella stessa transazione (viaggio.ts): ci sono tutti e due o nessuno.
//  I test stanno in richiesta.dbtest.ts.
// =============================================================
import { createHash } from "node:crypto";
import type { Request, Response, NextFunction } from "express";
import { esegui, una } from "./db";

const ordina = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(ordina) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, ordina(x)])) : v;
export const impronta = (indirizzo: string, corpo: unknown) =>
  createHash("sha256").update(indirizzo.toLowerCase().replace(/\/+$/, "") + "\n" + JSON.stringify(ordina(corpo) ?? null)).digest("hex");

export async function nienteDoppioni(req: Request, res: Response, next: NextFunction) {
  const codice = req.get("X-Richiesta"), viaggio = res.locals.viaggio?.id;
  if (req.method !== "POST" || !codice || !viaggio) return next();
  if (!/^[\w:-]{1,100}$/.test(codice)) {
    res.status(400).json({ error: "Non sono riuscito a salvare: riprova" });
    return;
  }
  const chiave = `${res.locals.utente.uid}:${codice}`, segno = impronta(req.path, req.body);
  // Il viaggio è già bloccato da questa richiesta: una gemella arrivata insieme aspetta, e poi trova la riga
  const prima = await una<{ riga: number | null; impronta: string | null }>("SELECT riga, impronta FROM richieste WHERE chiave = ? AND trip_id = ?", chiave, viaggio);
  if (prima?.riga) {
    if (!prima.impronta || prima.impronta === segno) res.json({ id: prima.riga });
    else res.status(409).json({ error: "Questa riga è già arrivata con un contenuto diverso", riga: prima.riga });
    return;
  }
  const rispondi = res.json.bind(res);
  res.json = (corpo) => {
    if (res.statusCode >= 400 || !Number.isInteger(corpo?.id)) return rispondi(corpo);
    esegui(`INSERT INTO richieste (chiave, trip_id, riga, impronta) VALUES (?, ?, ?, ?)
            ON CONFLICT (chiave, trip_id) DO UPDATE SET riga = EXCLUDED.riga, impronta = EXCLUDED.impronta`, chiave, viaggio, corpo.id, segno)
      .then(() => rispondi(corpo), next);   // senza il codice non si conferma neanche la riga
    return res;
  };
  next();
}
