// =============================================================
//  ROTTE: SPESE E PAGAMENTI ("Salda")
//
//  GET    /api/trips/:id/spese     → { spese, rimborsi, cambi, persone }
//  POST   /api/trips/:id/spese     → nuova spesa
//  PUT    /api/spese/:id           → modifica una spesa
//  DELETE /api/spese/:id           → elimina una spesa
//  POST   /api/trips/:id/rimborsi  → registra un pagamento tra due persone
//  DELETE /api/rimborsi/:id        → lo annulla
//
//  Che tu sia nel viaggio l'ha già controllato viaggio.ts (res.locals.viaggio).
//  Le persone sono uid: chi è uscito dal viaggio resta nei conti, ma non entra in spese nuove.
// =============================================================

import { Router, type Response } from "express";
import { tutte, una, transazione, rottaElimina } from "../db";
import { cambiDel } from "../cambi";
import { controllaSpesa, MASSIMO_IMPORTO, partiDi, type DatiSpesa } from "../conti";
import { dataValida, type Corpo } from "../testo";
import { VALUTE } from "../valute";
import { avvisaViaggio, prezzo } from "../notifiche";

export const speseRouter = Router();

const NO_CAMBIO = "Non riesco a sapere il cambio, riprova tra poco";
const NON_TROVATA = "Spesa non trovata";
const NOMI: Record<string, string> = { cibo: "Cibo", alloggio: "Alloggio", trasporti: "Trasporti", attivita: "Attività", shopping: "Shopping", altro: "Altro" };

const oggi = () => new Date().toISOString().slice(0, 10);
const uids = (righe: { uid: string }[]) => new Set(righe.map((r) => r.uid));

// Chi è nel viaggio adesso
async function nelViaggio(tripId: number) {
  return uids(await tutte("SELECT uid FROM members WHERE trip_id = ?", tripId));
}

// Chi compare nelle spese o nei pagamenti del viaggio, anche se nel frattempo è uscito
async function comparsi(tripId: number) {
  return uids(await tutte(
    `SELECT p.uid FROM spese_pagatori p JOIN spese s ON s.id = p.spesa_id WHERE s.trip_id = ?
     UNION SELECT q.uid FROM spese_quote q JOIN spese s ON s.id = q.spesa_id WHERE s.trip_id = ?
     UNION SELECT da FROM rimborsi WHERE trip_id = ?
     UNION SELECT a FROM rimborsi WHERE trip_id = ?`,
    tripId, tripId, tripId, tripId
  ));
}

// Il corpo della richiesta, con i tipi giusti (dal telefono arriva di tutto)
function leggiDati(b: Corpo): DatiSpesa {
  const lista = (x: unknown): (Corpo | null)[] => (Array.isArray(x) ? x : []);
  return {
    titolo: String(b.titolo ?? "").trim() || NOMI[String(b.categoria)] || "Spesa",
    categoria: String(b.categoria ?? ""),
    data: String(b.data ?? ""),
    importo: Number(b.importo),
    valuta: String(b.valuta ?? ""),
    divisione: b.divisione as DatiSpesa["divisione"],   // se non è uno dei nostri, lo dice controllaSpesa
    pagata: b.pagata !== false,
    pagatori: lista(b.pagatori).map((p) => ({ uid: String(p?.uid), importo: Number(p?.importo) })).filter((p) => p.importo > 0),
    quote: lista(b.quote).map((q) => ({ uid: String(q?.uid), valore: Number(q?.valore) })).filter((q) => q.valore > 0),
  };
}

// Crea (senza id) o modifica una spesa. Restituisce l'id, o il messaggio d'errore.
export async function salvaSpesa(tripId: number, uid: string, d: DatiSpesa, id?: number): Promise<number | string> {
  const ammessi = await nelViaggio(tripId);
  if (id !== undefined) {
    if (!(await una("SELECT id FROM spese WHERE id = ? AND trip_id = ?", id, tripId))) return NON_TROVATA;
    // chi era già nella spesa ci può restare, anche se è uscito dal viaggio
    for (const u of uids(await tutte("SELECT uid FROM spese_pagatori WHERE spesa_id = ? UNION SELECT uid FROM spese_quote WHERE spesa_id = ?", id, id))) ammessi.add(u);
  }
  const errore = controllaSpesa(d, ammessi);
  if (errore) return errore;

  const cambi = await cambiDel(d.data, oggi());
  if (!cambi) return NO_CAMBIO;

  const parti = partiDi(d);
  return transazione(async (q) => {
    let spesaId = id;
    if (spesaId === undefined) {
      spesaId = (await q.una<{ id: number }>(
        `INSERT INTO spese (trip_id, titolo, categoria, data, importo, valuta, divisione, cambio_del, creata_da, pagata)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        tripId, d.titolo, d.categoria, d.data, d.importo, d.valuta, d.divisione, cambi.giorno, uid, d.pagata !== false
      ))!.id;
    } else {
      await q.esegui(
        "UPDATE spese SET titolo = ?, categoria = ?, data = ?, importo = ?, valuta = ?, divisione = ?, cambio_del = ?, pagata = ? WHERE id = ?",
        d.titolo, d.categoria, d.data, d.importo, d.valuta, d.divisione, cambi.giorno, d.pagata !== false, spesaId
      );
      await q.esegui("DELETE FROM spese_pagatori WHERE spesa_id = ?", spesaId);
      await q.esegui("DELETE FROM spese_quote WHERE spesa_id = ?", spesaId);
    }
    await q.esegui(
      "INSERT INTO spese_pagatori (spesa_id, uid, importo) SELECT ?, unnest(?::text[]), unnest(?::numeric[])",
      spesaId, d.pagatori.map((p) => p.uid), d.pagatori.map((p) => p.importo)
    );
    await q.esegui(
      "INSERT INTO spese_quote (spesa_id, uid, valore, importo) SELECT ?, unnest(?::text[]), unnest(?::numeric[]), unnest(?::numeric[])",
      spesaId, d.quote.map((x) => x.uid), d.quote.map((x) => x.valore), parti.map((x) => x.importo)
    );
    return spesaId;
  });
}

// Tutto quello che serve alla scheda Spese. NUMERIC arriva da pg come testo: ::float8 lo fa numero
export async function leggiSpese(tripId: number) {
  // Le domande partono tutte insieme: ognuna è un viaggio fino al database, così si aspetta una volta sola
  const [spese, pagatori, quote, rimborsi, righeCambi, diOggi, membri, comparsiNelleSpese] = await Promise.all([
    tutte<{ id: number; trip_id: number; titolo: string; categoria: string; data: string; importo: number; valuta: string; divisione: string; cambio_del: string; creata_da: string; pagata: boolean }>(
      `SELECT id, trip_id, titolo, categoria, data, importo::float8 AS importo, valuta, divisione, cambio_del, creata_da, pagata
       FROM spese WHERE trip_id = ? ORDER BY data DESC, id DESC`, tripId),
    tutte<{ spesa_id: number; uid: string; importo: number }>(
      "SELECT p.spesa_id, p.uid, p.importo::float8 AS importo FROM spese_pagatori p JOIN spese s ON s.id = p.spesa_id WHERE s.trip_id = ?", tripId),
    tutte<{ spesa_id: number; uid: string; valore: number; importo: number }>(
      "SELECT q.spesa_id, q.uid, q.valore::float8 AS valore, q.importo::float8 AS importo FROM spese_quote q JOIN spese s ON s.id = q.spesa_id WHERE s.trip_id = ?", tripId),
    tutte(
      "SELECT id, trip_id, da, a, importo::float8 AS importo, valuta, data, creato_da FROM rimborsi WHERE trip_id = ? ORDER BY data DESC, id DESC", tripId),
    tutte<{ data: string; valuta: string; per_euro: number }>(
      "SELECT data, valuta, per_euro FROM cambi WHERE data IN (SELECT cambio_del FROM spese WHERE trip_id = ?)", tripId),
    cambiDel(oggi(), oggi()).catch(() => null),
    nelViaggio(tripId),
    comparsi(tripId),
  ]);

  // I cambi di ogni giorno usato, più quelli di oggi (per "≈ in tutto" e per saldare in un'altra valuta)
  const cambi: Record<string, Record<string, number>> = {};
  for (const r of righeCambi) (cambi[r.data] ??= {})[r.valuta] = r.per_euro;
  if (diOggi) cambi.oggi = diOggi.cambi;

  const chi = [...new Set([...membri, ...comparsiNelleSpese])];
  const persone = await tutte(
    `SELECT uid, nome AS name, foto, EXISTS (SELECT 1 FROM members m WHERE m.trip_id = ? AND m.uid = u.uid) AS nel_viaggio
     FROM utenti u WHERE uid = ANY(?::text[])`, tripId, chi);

  const pagatoriDi = Map.groupBy(pagatori, (p) => p.spesa_id), quoteDi = Map.groupBy(quote, (q) => q.spesa_id);
  return {
    spese: spese.map((s) => ({
      ...s,
      pagatori: (pagatoriDi.get(s.id) ?? []).map(({ uid, importo }) => ({ uid, importo })),
      quote: (quoteDi.get(s.id) ?? []).map(({ uid, valore, importo }) => ({ uid, valore, importo })),
    })),
    rimborsi,
    cambi,
    persone,
  };
}

function rispondi(res: Response, risultato: number | string, stato: number) {
  if (typeof risultato === "number") return res.status(stato).json({ id: risultato });
  const codice = risultato === NON_TROVATA ? 404 : risultato === NO_CAMBIO ? 503 : 400;
  res.status(codice).json({ error: risultato });
}

speseRouter.get("/trips/:id/spese", async (_req, res) => {
  res.json(await leggiSpese(res.locals.viaggio.id));
});

speseRouter.post("/trips/:id/spese", async (req, res) => {
  const tripId = res.locals.viaggio.id;
  const dati = leggiDati(req.body);
  const id = await salvaSpesa(tripId, res.locals.utente.uid, dati);
  if (typeof id === "number") {   // salvata: gli altri del viaggio ricevono la notifica
    await avvisaViaggio(tripId, res.locals.utente.uid, `ha aggiunto "${dati.titolo}" · ${prezzo(dati.importo, dati.valuta)}`, `/trips/${tripId}/spese`);
  }
  rispondi(res, id, 201);
});

speseRouter.put("/spese/:id", async (req, res) => {
  rispondi(res, await salvaSpesa(res.locals.viaggio.id, res.locals.utente.uid, leggiDati(req.body), Number(req.params.id)), 200);
});

speseRouter.delete("/spese/:id", rottaElimina("spese", NON_TROVATA));

// SALDA: "Marco ti ha dato 3.000 ¥". Si può saldare anche con chi è uscito dal viaggio
speseRouter.post("/trips/:id/rimborsi", async (req, res) => {
  const tripId = res.locals.viaggio.id;
  const { da, a, valuta } = req.body;
  const importo = Number(req.body.importo);
  const data = req.body.data || oggi();
  const ammessi = new Set([...(await nelViaggio(tripId)), ...(await comparsi(tripId))]);

  let errore = null;
  if (!(importo > 0)) errore = "Scrivi quanto hai speso";
  else if (importo > MASSIMO_IMPORTO) errore = "L'importo è troppo grande";
  else if (!dataValida(data)) errore = "Giorno non valido";
  else if (!Object.hasOwn(VALUTE, valuta)) errore = "Valuta non valida";
  else if (da === a || !ammessi.has(da) || !ammessi.has(a)) errore = "Questa persona non è nel viaggio";
  if (errore) {
    res.status(400).json({ error: errore });
    return;
  }

  const r = await una<{ id: number }>(
    "INSERT INTO rimborsi (trip_id, da, a, importo, valuta, data, creato_da) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
    tripId, da, a, importo, valuta, data, res.locals.utente.uid
  );
  // Lo saprà l'altra persona del pagamento (non chi l'ha segnato)
  const io = res.locals.utente.uid;
  const soldi = prezzo(importo, valuta);
  if (io === da) await avvisaViaggio(tripId, io, `ti ha dato ${soldi}`, `/trips/${tripId}/spese`, a);
  else if (io === a) await avvisaViaggio(tripId, io, `ha segnato che hai dato ${soldi}`, `/trips/${tripId}/spese`, da);
  res.status(201).json({ id: r!.id });
});

speseRouter.delete("/rimborsi/:id", rottaElimina("rimborsi", "Pagamento non trovato"));
