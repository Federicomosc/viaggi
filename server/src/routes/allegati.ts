// =============================================================
//  ALLEGATI: biglietti (dentro una prenotazione) e documenti del viaggio.
//  Il file arriva così com'è, non in JSON: il corpo della richiesta è il file,
//  il nome e la prenotazione stanno nell'indirizzo (?nome=...&prenotazione=12).
//  viaggio.ts controlla già che tu sia nel viaggio (anche per /allegati/5).
// =============================================================

import express, { Router, type Request, type Response, type NextFunction } from "express";
import { tutte, una, rottaElimina } from "../db";

export const allegatiRouter = Router();

export const MASSIMO = 4 * 1024 * 1024;   // 4 MB: sopra i 4,5 MB Vercel rifiuta la richiesta
// I file stanno nel database, e quello gratuito di Neon tiene circa 500 MB in tutto: 50 MB a viaggio
export const SPAZIO = 50 * 1024 * 1024;
export const PIENO = "I documenti di questo viaggio hanno riempito lo spazio (50 MB): elimina quelli che non servono più";
const TIPI = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const SENZA_DATI = "id, trip_id, booking_id, nome, tipo, dimensione, creato_da, creato_il";

export type NuovoAllegato = { nome: string; tipo: string; dati: Buffer; bookingId: number | null };

// Salva un allegato; restituisce la riga (senza il file) o il messaggio d'errore
export async function salvaAllegato(tripId: number, uid: string, a: NuovoAllegato) {
  if (!a.dati.length) return "Scegli un file";
  if (a.dati.length > MASSIMO) return "Il file è troppo grande: massimo 4 MB";
  if (!TIPI.includes(a.tipo)) return "Si possono allegare solo PDF e foto";
  if (a.bookingId !== null) {
    const c = Number.isInteger(a.bookingId) && (await una("SELECT 1 FROM bookings WHERE id = ? AND trip_id = ?", a.bookingId, tripId));
    if (!c) return "Prenotazione non trovata";
  }
  // shortcut: due caricamenti nello stesso istante possono sforare di un file (4 MB), va bene così
  const usato = await una<{ n: number }>("SELECT coalesce(sum(dimensione), 0)::int AS n FROM allegati WHERE trip_id = ?", tripId);
  if (usato!.n + a.dati.length > SPAZIO) return PIENO;
  const nome = a.nome.trim().slice(0, 120) || "documento";
  return (await una(
    `INSERT INTO allegati (trip_id, booking_id, nome, tipo, dimensione, dati, creato_da)
     VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING ${SENZA_DATI}`,
    tripId, a.bookingId, nome, a.tipo, a.dati.length, a.dati, uid
  ))!;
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
allegatiRouter.get("/trips/:id/allegati", async (req, res) => {
  res.json(await tutte(`SELECT ${SENZA_DATI} FROM allegati WHERE trip_id = ? ORDER BY id`, Number(req.params.id)));
});

allegatiRouter.post("/trips/:id/allegati", corpoFile, async (req, res) => {
  const r = await salvaAllegato(res.locals.viaggio.id, res.locals.utente.uid, {
    nome: String(req.query.nome ?? ""),
    tipo: String(req.get("content-type") ?? "").split(";")[0].trim(),
    dati: Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0),
    bookingId: req.query.prenotazione ? Number(req.query.prenotazione) : null,
  });
  if (typeof r === "string") res.status(400).json({ error: r });
  else res.status(201).json(r);
});

// Il file vero e proprio, da aprire nel telefono
allegatiRouter.get("/allegati/:id", async (req, res) => {
  const a = await una<{ nome: string; tipo: string; dati: Buffer }>("SELECT nome, tipo, dati FROM allegati WHERE id = ?", Number(req.params.id));
  if (!a) {
    res.status(404).json({ error: "Allegato non trovato" });
    return;
  }
  res.type(a.tipo).set("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(a.nome)}`).send(a.dati);
});

allegatiRouter.delete("/allegati/:id", rottaElimina("allegati", "Allegato non trovato"));
