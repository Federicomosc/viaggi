// =============================================================
//  DUE PERSONE, LA STESSA RIGA
//  Il telefono manda la riga intera e, in `prima`, com'erano i campi che ha cambiato: { time: "15:00", ..., prima: { time: "10:00" } }.
//  Qui gli altri campi si riprendono dal database, così non si cancella quello che ha cambiato un altro nel frattempo.
//  Se avete cambiato lo stesso campo in due modi diversi: 409 coi valori che ci sono adesso, e l'app chiede quale tenere.
//  Lo stesso per eliminare: { prima: tutta la riga } → 409 se nel frattempo un altro l'ha cambiata.
//  Il viaggio è bloccato finché la richiesta non finisce (viaggio.ts): tra il controllo e la scrittura non si infila nessuno.
//  Senza `prima` (l'app vecchia ancora aperta su un telefono) si salva la riga intera, come una volta.
//  I test stanno in unione.test.ts e unione.dbtest.ts.
// =============================================================
import type { Request, Response, NextFunction } from "express";
import { tutte, una } from "./db";
import { giorniDopo } from "./testo";

type Riga = Record<string, unknown>;
const TABELLE = ["trips", "stops", "bookings", "activities", "checklist", "spese", "allegati"];
const SENZA_CHIEDERE = ["lat", "lng", "design", "motivo"];   // seguono il luogo, o è solo un disegno: vale l'ultimo

// Vuoto, null e "" sono la stessa cosa; 1 e true pure; i soldi arrivano da Postgres come testo ("20.00")
function forma(v: unknown): string {
  if (v == null || v === "") return "";
  if (Array.isArray(v)) return JSON.stringify(v.map((x) => [x.uid, Number(x.importo ?? x.valore)]).sort());
  if (typeof v === "boolean") return String(Number(v));
  return String(v).trim();
}
export const uguali = (a: unknown, b: unknown) =>
  forma(a) === forma(b) || ((typeof a === "number" || typeof b === "number") && forma(a) !== "" && forma(b) !== "" && Number(a) === Number(b));

// Vuoto è uno stato come gli altri: se qualcuno ha tolto l'ora e tu la cambi, si chiede.
// Alcuni campi però sono vuoti solo perché la riga è vecchia, e l'app li riempie da sé (client/src/lib/dati.ts): qui valgono quello che si vede sullo schermo.
// undefined = da questa riga non si può sapere: non si chiede
function siVede(tabella: string, r: Riga, campo: string): unknown {
  if (forma(r[campo])) return r[campo];
  const vista: Record<string, () => unknown> = {
    "bookings.end_date": () => (r.type !== "hotel" && r.depart_time && r.arrive_time && r.arrive_time < r.depart_time ? giorniDopo(String(r.date), 1) : r.date),
    "bookings.origin_city": () => r.origin,
    "bookings.destination_city": () => (r.type === "hotel" ? undefined : r.destination || r.place),   // la città di un hotel vecchio è quella della tappa
    "activities.category": () => "altro", "checklist.category": () => "altro", "allegati.titolare": () => "gruppo",
  };
  const f = vista[`${tabella}.${campo}`];
  return f ? f() : r[campo] ?? null;
}
const discordi = (tabella: string, attuale: Riga, prima: Riga, campo: string) => {
  const ora = siVede(tabella, attuale, campo);
  return campo in attuale && !SENZA_CHIEDERE.includes(campo) && ora !== undefined && !uguali(ora, prima[campo]) ? { ora } : null;
};

export function unisci(attuale: Riga, nuova: Riga, prima: Riga, tabella = "") {
  const riga = { ...nuova }, conflitti: Riga = {};
  for (const campo of Object.keys(nuova)) {
    if (!(campo in attuale)) continue;
    if (!(campo in prima)) riga[campo] = attuale[campo];
    else {
      const d = discordi(tabella, attuale, prima, campo);
      if (d && !uguali(d.ora, nuova[campo])) conflitti[campo] = d.ora;
    }
  }
  return { riga, conflitti, cambiati: Object.keys(prima).filter((c) => c in nuova) };
}

async function leggiRiga(tabella: string, id: number, uid: string): Promise<Riga | undefined> {
  // Un documento privato di un altro non c'è, neanche nella risposta di un conflitto
  if (tabella === "allegati") return una<Riga>("SELECT nome, categoria, titolare, privato FROM allegati WHERE id = ? AND (NOT privato OR creato_da = ?)", id, uid);
  const riga = await una<Riga>(`SELECT * FROM ${tabella} WHERE id = ?`, id);   // il nome viene da TABELLE, mai dall'indirizzo
  if (riga && tabella === "spese") {
    riga.importo = Number(riga.importo);
    riga.pagatori = await tutte("SELECT uid, importo::float8 AS importo FROM spese_pagatori WHERE spesa_id = ?", id);
    riga.quote = await tutte("SELECT uid, valore::float8 AS valore FROM spese_quote WHERE spesa_id = ?", id);
  }
  return riga;
}

export async function unisciModifiche(req: Request, res: Response, next: NextFunction) {
  const [, tabella, id] = req.path.toLowerCase().match(/^\/(\w+)\/(\d+)\/?$/) ?? [];
  const { prima, ...nuova } = req.body ?? {};
  if (!["PUT", "PATCH", "DELETE"].includes(req.method) || !TABELLE.includes(tabella) || !prima || typeof prima !== "object") return next();
  const attuale = await leggiRiga(tabella, Number(id), res.locals.utente.uid);
  if (!attuale) return next();   // risponde la rotta: 404
  if (req.method === "DELETE") {
    const conflitti = Object.fromEntries(Object.keys(prima).flatMap((c) => { const d = discordi(tabella, attuale, prima, c); return d ? [[c, d.ora]] : []; }));
    if (!Object.keys(conflitti).length) return next();
    res.status(409).json({ error: "Un tuo compagno l'ha appena cambiata", conflitti });
    return;
  }
  const { riga, conflitti, cambiati } = unisci(attuale, nuova, prima, tabella);
  if (Object.keys(conflitti).length) {
    res.status(409).json({ error: "Un tuo compagno ha cambiato la stessa cosa", conflitti });
    return;
  }
  req.body = riga;
  res.locals.cambiati = cambiati;   // le rotte scrivono solo questi: due richieste nello stesso istante non si pestano
  next();
}
