// =============================================================
//  SEI NEL VIAGGIO?
//  Un controllo unico, davanti a tutte le rotte che parlano di un viaggio
//  (index.ts lo aggancia subito dopo il login). Così nessuna rotta può
//  dimenticarselo: se non sei nel viaggio, la richiesta non arriva alla rotta.
//    /trips/7/...      → il viaggio è il 7
//    /activities/5     → il viaggio è quello dell'attività 5 (idem per le altre tabelle)
//  Chi non è nel viaggio riceve 404 "Viaggio non trovato": non scopre neanche che esiste.
//  Una modifica poi è tutta in una transazione, col viaggio bloccato: permesso, controllo dei conflitti (unione.ts),
//  scrittura e nuova versione del viaggio valgono insieme o per niente, una modifica alla volta per viaggio.
//  I test stanno in viaggio.test.ts (indirizzi), viaggio.dbtest.ts e richiesta.dbtest.ts (database).
// =============================================================

import type { Request, Response, NextFunction } from "express";
import express from "express";
import { apri, una, esegui } from "./db";
import { guasto } from "./guasto";

export type Tabella = "trips" | "activities" | "bookings" | "checklist" | "stops" | "members" | "spese" | "rimborsi" | "allegati" | "idee";

// Le tabelle che hanno righe di un viaggio. Il nome nella query viene da qui, mai dall'indirizzo.
const RIGHE: Tabella[] = ["activities", "bookings", "checklist", "stops", "members", "spese", "rimborsi", "allegati", "idee"];

// Quale riga di quale tabella c'entra con l'indirizzo; null = non parla di un viaggio.
// Un id che non è un numero diventa NaN: il controllo lo rifiuta invece di lasciarlo passare.
export function viaggioDaIndirizzo(path: string): { tabella: Tabella; id: number } | null {
  // Come Express: "/activities/5/" vale come "/activities/5" (filter toglie i pezzi vuoti)
  // e "/Activities/5" come "/activities/5" (toLowerCase)
  const [primo, secondo, ...resto] = path.toLowerCase().split("/").filter(Boolean);
  if (!secondo) return null;
  if (primo === "trips") return { tabella: "trips", id: Number(secondo) };
  if (RIGHE.includes(primo as Tabella) && resto.length === 0) return { tabella: primo as Tabella, id: Number(secondo) };
  return null;
}

// Il viaggio della riga, se tu ne fai parte; altrimenti null (anche se la riga non esiste).
export async function permesso(uid: string, tabella: Tabella, id: number) {
  // Per i viaggi l'id è già il viaggio; per le altre tabelle si passa dalla riga al suo trip_id
  const da = tabella === "trips" ? "trips t" : `${tabella} r JOIN trips t ON t.id = r.trip_id`;
  const dove = tabella === "trips" ? "t.id = ?" : "r.id = ?";
  const riga = await una<{ tripId: number; seiCreatore: boolean }>(
    `SELECT t.id AS "tripId", t.creato_da = ? AS "seiCreatore"
     FROM ${da} JOIN members m ON m.trip_id = t.id AND m.uid = ?
     WHERE ${dove}`,
    uid, uid, id
  );
  return riga ?? null;
}

export async function controllaViaggio(req: Request, res: Response, next: NextFunction) {
  const cosa = viaggioDaIndirizzo(req.path);
  if (!cosa) return next();

  const trovato = Number.isInteger(cosa.id) && (await permesso(res.locals.utente.uid, cosa.tabella, cosa.id));
  if (!trovato) {
    if (cosa.tabella === "trips" && cosa.id > 0) res.set("X-Kippu", "fuori");   // di una riga sola non si sa: può mancare lei, non il viaggio
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // Le rotte sanno di quale viaggio si parla e se sei tu il creatore (es. per eliminarlo)
  res.locals.viaggio = { id: trovato.tripId, seiCreatore: trovato.seiCreatore };

  if (req.method === "GET" || SOLO_LETTURE.test(req.path)) return next();
  leggiCorpo(req, res, (err?: unknown) => {
    if (err) return void res.status(413).json({ error: "Il file è troppo grande: massimo 4 MB" });
    inTransazione(req, res, next, trovato.tripId, cosa).catch(next);
  });
}

const SOLO_LETTURE = /\/(leggi|video|prepara)\/?$/;   // chiedono a Gemini e non cambiano il viaggio: niente blocco nell'attesa
export const MASSIMO_CORPO = 4 * 1024 * 1024;   // sopra i 4,5 MB Vercel rifiuta la richiesta
// I file (tutto quello che non è JSON) si ricevono prima di aprire la transazione: un caricamento lento non deve bloccare gli altri
const leggiCorpo = express.raw({ type: (req) => !/^application\/json/i.test(req.headers["content-type"] ?? ""), limit: MASSIMO_CORPO });

async function inTransazione(req: Request, res: Response, next: NextFunction, tripId: number, cosa: { tabella: Tabella; id: number }) {
  const { uid } = res.locals.utente, t = await apri();
  const rispondi = res.end.bind(res) as (...a: unknown[]) => Response;
  // Si conferma PRIMA di rispondere: chi riceve "fatto" deve poterlo rileggere. Se la conferma fallisce, la risposta diventa un errore
  res.end = ((...a: unknown[]) => {
    res.end = rispondi as Response["end"];
    const bene = res.statusCode < 400;
    (async () => {
      if (bene) await t.dentro(() => segnaCambiato(tripId, uid));
      await t.chiudi(bene);
    })().then(() => rispondi(...a), async (err) => {
      console.error("Modifica non confermata:", guasto(err));
      await t.chiudi(false);
      for (const h of ["Content-Length", "ETag"]) res.removeHeader(h);
      res.status(500).type("json");
      rispondi(JSON.stringify({ error: "Non sono riuscito a salvare. Riprova tra poco." }));
    });
    return res;
  }) as Response["end"];
  try {
    const ancora = await t.dentro(async () => {
      await una("SELECT 1 FROM trips WHERE id = ? FOR UPDATE", tripId);
      return permesso(uid, cosa.tabella, cosa.id);   // tra il primo controllo e adesso potrebbero averti tolto
    });
    if (!ancora && cosa.tabella === "trips") res.set("X-Kippu", "fuori");
    if (!ancora) return void res.status(404).json({ error: "Viaggio non trovato" });
    res.locals.viaggio.seiCreatore = ancora.seiCreatore;   // chi l'aveva creato può averlo appena passato a te
    t.dentro(next);
  } catch (e) {
    next(e);   // risponde la rotta degli errori, e res.end annulla tutto
  }
}

export function segnaCambiato(tripId: number, uid: string) {
  return esegui("UPDATE trips SET cambiato = now(), cambiato_da = ? WHERE id = ?", uid, tripId);
}
