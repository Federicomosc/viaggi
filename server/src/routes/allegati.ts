// =============================================================
//  ALLEGATI: biglietti (dentro una prenotazione) e documenti del viaggio.
//  Il file arriva così com'è, non in JSON: il corpo della richiesta è il file,
//  il nome e la prenotazione stanno nell'indirizzo (?nome=...&prenotazione=12).
//  viaggio.ts controlla già che tu sia nel viaggio (anche per /allegati/5).
// =============================================================

import express, { Router, type Request, type Response, type NextFunction } from "express";
import { tutte, una, esegui, transazione } from "../db";
import { parola } from "../testo";
import { MASSIMO_CORPO } from "../viaggio";

export const allegatiRouter = Router();

export const MASSIMO = MASSIMO_CORPO;   // 4 MB
// I file stanno nel database, e quello gratuito di Neon tiene circa 500 MB in tutto: 50 MB a viaggio
export const SPAZIO = 50 * 1024 * 1024;
export const PIENO = "I documenti di questo viaggio hanno riempito lo spazio (50 MB): elimina quelli che non servono più";
const TIPI = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SENZA_DATI = "id, trip_id, booking_id, nome, tipo, dimensione, creato_da, creato_il, categoria, titolare, privato";
// Un documento privato esiste solo per chi l'ha caricato: ogni domanda su un allegato passa da qui
const LO_VEDI = "(NOT privato OR creato_da = ?)";

export type NuovoAllegato = { nome: string; tipo: string; dati: Buffer; bookingId: number | null; categoria?: string | null; titolare?: string | null; privato?: boolean };

// Che file è lo dicono i primi byte, non chi lo manda: una pagina travestita da PDF non entra
export function tipoDaiByte(d: Buffer): string | null {
  if (d.subarray(0, 1024).includes("%PDF-")) return "application/pdf";
  if (d[0] === 0xff && d[1] === 0xd8 && d[2] === 0xff) return "image/jpeg";
  if (d.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  return d.toString("latin1", 0, 4) === "RIFF" && d.toString("latin1", 8, 12) === "WEBP" ? "image/webp" : null;
}

// Salva un allegato; restituisce la riga (senza il file) o il messaggio d'errore
export async function salvaAllegato(tripId: number, uid: string, a: NuovoAllegato) {
  if (!a.dati.length) return "Scegli un file";
  if (a.dati.length > MASSIMO) return "Il file è troppo grande: massimo 4 MB";
  const tipo = tipoDaiByte(a.dati);
  if (!TIPI.includes(a.tipo) || !tipo) return "Si possono allegare solo PDF e foto";
  // Il viaggio resta bloccato tra la somma e il salvataggio: due file insieme non superano lo spazio
  return transazione(async () => {
  await una("SELECT 1 FROM trips WHERE id = ? FOR UPDATE", tripId);
  if (a.bookingId !== null) {
    const c = Number.isInteger(a.bookingId) && (await una("SELECT 1 FROM bookings WHERE id = ? AND trip_id = ?", a.bookingId, tripId));
    if (!c) return "Prenotazione non trovata";
  }
  const usato = await una<{ n: number }>("SELECT coalesce(sum(dimensione), 0)::int AS n FROM allegati WHERE trip_id = ?", tripId);
  if (usato!.n + a.dati.length > SPAZIO) return PIENO;
  const nome = a.nome.trim().slice(0, 120) || "documento";
  return (await una(
    `INSERT INTO allegati (trip_id, booking_id, nome, tipo, dimensione, dati, creato_da, categoria, titolare, privato)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${SENZA_DATI}`,
    tripId, a.bookingId, nome, tipo, a.dati.length, a.dati, uid,
    a.categoria ?? null, a.titolare ?? null, a.privato === true && a.bookingId === null   // i biglietti sono sempre del gruppo
  ))!;
  });
}

// Legge il file grezzo; se è troppo grande risponde con un messaggio, non con una pagina d'errore
const leggiFile = express.raw({ type: () => true, limit: MASSIMO });
export function corpoFile(req: Request, res: Response, next: NextFunction) {   // anche per leggere un biglietto (routes/booking.ts)
  leggiFile(req, res, (err?: unknown) => {
    if (err) res.status(413).json({ error: "Il file è troppo grande: massimo 4 MB" });
    else next();
  });
}

// L'elenco, senza i file (si scaricano uno alla volta)
export const leggiAllegati = (tripId: number, uid: string) =>
  tutte(`SELECT ${SENZA_DATI} FROM allegati WHERE trip_id = ? AND ${LO_VEDI} ORDER BY id`, tripId, uid);

allegatiRouter.get("/trips/:id/allegati", async (_req, res) => {
  res.json(await leggiAllegati(res.locals.viaggio.id, res.locals.utente.uid));
});

allegatiRouter.post("/trips/:id/allegati", corpoFile, async (req, res) => {
  const r = await salvaAllegato(res.locals.viaggio.id, res.locals.utente.uid, {
    nome: String(req.query.nome ?? ""),
    tipo: String(req.get("content-type") ?? "").split(";")[0].trim(),
    dati: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
    bookingId: req.query.prenotazione ? Number(req.query.prenotazione) : null,
    categoria: parola(req.query.categoria),
    titolare: await titolareValido(req.query.titolare, res.locals.viaggio.id),
    privato: req.query.privato === "1",
  });
  if (typeof r === "string") res.status(400).json({ error: r });
  else res.status(201).json(r);
});

// Il file vero e proprio, da aprire nel telefono
allegatiRouter.get("/allegati/:id", async (req, res) => {
  const a = await una<{ nome: string; tipo: string; dati: Buffer }>(`SELECT nome, tipo, dati FROM allegati WHERE id = ? AND ${LO_VEDI}`, Number(req.params.id), res.locals.utente.uid);
  if (!a) {
    res.status(404).json({ error: "Allegato non trovato" });
    return;
  }
  res.type(a.tipo).set("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`).send(a.dati);
});

// { biglietto } = il documento entra in quella prenotazione, e da lì lo vede tutto il gruppo.
// Altrimenti è un documento (se era in un biglietto, ne esce): nome, categoria, titolare e chi lo vede.
// Solo chi l'ha caricato può renderlo privato o condividerlo
allegatiRouter.patch("/allegati/:id", async (req, res) => {
  const { uid } = res.locals.utente;
  // Il consenso a condividere vale per la situazione vista al momento della conferma.
  // Il viaggio resta bloccato fino alla scrittura. I client precedenti omettono questi campi.
  if (req.body.dalBiglietto !== undefined) {
    const attuale = await una<{ booking_id: number | null; privato: boolean }>(
      `SELECT booking_id, privato FROM allegati WHERE id = ? AND ${LO_VEDI}`, Number(req.params.id), uid
    );
    if (!attuale) return void res.status(404).json({ error: "Allegato non trovato" });
    if (attuale.booking_id !== req.body.dalBiglietto || (req.body.eraPrivato !== undefined && attuale.privato !== req.body.eraPrivato)) {
      return void res.status(412).json({ error: "Il collegamento o la visibilità del documento sono cambiati." });
    }
  }
  if (req.body.biglietto !== undefined) {
    const b = Number(req.body.biglietto);
    if (!Number.isInteger(b) || !(await una("SELECT 1 FROM bookings WHERE id = ? AND trip_id = ?", b, res.locals.viaggio.id))) {
      res.status(400).json({ error: "Prenotazione non trovata" });
      return;
    }
    const messo = await una(`UPDATE allegati SET booking_id = ?, privato = FALSE WHERE id = ? AND ${LO_VEDI} RETURNING ${SENZA_DATI}`, b, Number(req.params.id), uid);
    if (!messo) res.status(404).json({ error: "Allegato non trovato" });
    else res.json(messo);
    return;
  }
  const nome = String(req.body.nome ?? "").trim().slice(0, 120);
  if (!nome) {
    res.status(400).json({ error: "Scrivi un nome per il documento" });
    return;
  }
  const a = await una(
    `UPDATE allegati SET booking_id = NULL, nome = ?, categoria = ?, titolare = ?, privato = CASE WHEN creato_da = ? AND booking_id IS NULL THEN ? ELSE privato END
     WHERE id = ? AND ${LO_VEDI} RETURNING ${SENZA_DATI}`,
    nome, parola(req.body.categoria), await titolareValido(req.body.titolare, res.locals.viaggio.id), uid, req.body.privato === true, Number(req.params.id), uid
  );
  if (!a) res.status(404).json({ error: "Allegato non trovato" });
  else res.json(a);
});

allegatiRouter.delete("/allegati/:id", async (req, res) => {
  const tolti = await esegui(`DELETE FROM allegati WHERE id = ? AND ${LO_VEDI}`, Number(req.params.id), res.locals.utente.uid);
  if (!tolti) res.status(404).json({ error: "Allegato non trovato" });
  else res.status(204).end();
});

// Di chi è: "gruppo" o una persona del viaggio
async function titolareValido(v: unknown, tripId: number) {
  if (v === "gruppo") return v;
  return (await una<{ uid: string }>("SELECT uid FROM members WHERE trip_id = ? AND uid = ?", tripId, String(v ?? "")))?.uid ?? null;
}
