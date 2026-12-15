// =============================================================
//  SEI NEL VIAGGIO?
//  Un controllo unico, davanti a tutte le rotte che parlano di un viaggio
//  (index.ts lo aggancia subito dopo il login). Così nessuna rotta può
//  dimenticarselo: se non sei nel viaggio, la richiesta non arriva alla rotta.
//    /trips/7/...      → il viaggio è il 7
//    /activities/5     → il viaggio è quello dell'attività 5 (idem per le altre tabelle)
//  Chi non è nel viaggio riceve 404 "Viaggio non trovato": non scopre neanche che esiste.
//  I test stanno in viaggio.test.ts (indirizzi) e viaggio.dbtest.ts (database).
// =============================================================

import type { Request, Response, NextFunction } from "express";
import { una, esegui } from "./db";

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
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // Le rotte sanno di quale viaggio si parla e se sei tu il creatore (es. per eliminarlo)
  res.locals.viaggio = { id: trovato.tripId, seiCreatore: trovato.seiCreatore };

  // Una modifica (non una lettura) andata bene: segno il viaggio come cambiato, così i telefoni
  // degli altri si aggiornano (GET /trips/:id/cambiato). Lo segno PRIMA di rispondere: su Vercel,
  // dopo la risposta il server si può fermare e la riga non verrebbe mai scritta.
  if (req.method !== "GET") {
    const rispondi = res.end.bind(res) as (...a: unknown[]) => Response;
    res.end = ((...a: unknown[]) => {
      if (res.statusCode >= 400) return rispondi(...a);
      segnaCambiato(trovato.tripId, res.locals.utente.uid)
        .catch((err) => console.error("Cambiato non segnato:", err))
        .finally(() => rispondi(...a));
      return res;
    }) as Response["end"];
  }
  next();
}

export function segnaCambiato(tripId: number, uid: string) {
  return esegui("UPDATE trips SET cambiato = now(), cambiato_da = ? WHERE id = ?", uid, tripId);
}
