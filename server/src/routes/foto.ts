// =============================================================
//  ROTTE: LE FOTO DEI LUOGHI (foto.ts). Non parlano di un viaggio: basta essere entrati.
//  Tutte in POST: i nomi li scrivono le persone, e negli indirizzi il server se li annoterebbe.
//
//  POST /api/foto           { luoghi: [{ nome, xy?, citta?, cat?, q?, file? }] }  → { luoghi: [scheda o null], dopo? }   (al massimo 12)
//                           dopo: [1, 4] = per questi, contati da zero, non si è fatto in tempo: si richiedono tra qualche secondo
//  POST /api/foto/galleria  { q?, commons?, wiki?, file? }                         → { foto }   (al massimo 12)
//  POST /api/foto/cerca     { testo, xy? }                                         → { foto }   (al massimo 18)
// =============================================================

import { Router, type Response } from "express";
import { cercaFoto, galleria, schede, type DaGalleria, type Luogo } from "../foto";
import { guasto } from "../guasto";
import { Muto } from "../percorsi";
import { coordinate, type Coordinate } from "../posto";
import { limite } from "./percorsi";

export const fotoRouter = Router();
const MUTO = "Le fotografie non arrivano: riprova tra poco";
fotoRouter.use("/foto", limite(60, "Troppe richieste di fotografie: riprova tra un minuto"));

const no = (res: Response, error: string) => void res.status(400).json({ error });
async function rispondi(res: Response, dati: Promise<object>) {
  try {
    res.json(await dati);
  } catch (e) {
    if (!(e instanceof Muto)) console.error("Foto:", { ...guasto(e), messaggio: undefined });   // il messaggio può riportare un nome scritto da una persona
    res.status(503).json({ error: MUTO });
  }
}

const manca = (v: unknown) => v === undefined || v === null;
const testo = (v: unknown, massimo: number) => (typeof v === "string" && v.trim() && v.length <= massimo ? v.trim() : null);
const punto = (v: unknown): Coordinate | null => (Array.isArray(v) && v.length === 2 && v.every((n) => typeof n === "number") ? coordinate(v[0], v[1]) : null);
const eQ = (v: unknown): v is string => typeof v === "string" && /^Q[1-9]\d{0,11}$/.test(v);
// Il nome di un file o di una categoria di Commons, senza i segni che lì vogliono dire altro
const titolo = (v: unknown) => { const t = testo(v, 240); return t && !/[|#<>[\]{}\n]/.test(t) ? t.replace(/^(File|Category):/i, "") : null; };
// I campi facoltativi: se ci sono devono essere giusti
const forse = <T>(v: unknown, leggi: (v: unknown) => T | null): T | undefined | null => (manca(v) ? undefined : leggi(v));

export function leggiLuogo(v: unknown): Luogo | null {
  const o = (v ?? {}) as Record<string, unknown>;
  const l = { nome: testo(o.nome, 200), xy: forse(o.xy, punto), citta: o.citta === "" ? undefined : forse(o.citta, (x) => testo(x, 120)), cat: o.cat === "" ? undefined : forse(o.cat, (x) => testo(x, 60)), q: forse(o.q, (x) => (eQ(x) ? x : null)), file: forse(o.file, titolo) };
  return Object.values(l).includes(null) ? null : (l as Luogo);
}
export function leggiWiki(v: unknown): { lingua: string; titolo: string } | null {
  const m = typeof v === "string" && v.length <= 1000 ? v.match(/^https:\/\/([a-z]{2,3})\.wikipedia\.org\/wiki\/([^?#]+)$/) : null;
  try { const t = m && titolo(decodeURIComponent(m[2]).replaceAll("_", " ")); return t ? { lingua: m[1], titolo: t } : null; } catch { return null; }
}

fotoRouter.post("/foto", async (req, res) => {
  const { luoghi } = req.body;
  if (!Array.isArray(luoghi) || !luoghi.length || luoghi.length > 12) return no(res, "Da 1 a 12 luoghi alla volta");
  const letti = luoghi.map(leggiLuogo);
  if (letti.includes(null)) return no(res, "Luogo non valido");
  await rispondi(res, schede(letti as Luogo[]));
});

fotoRouter.post("/foto/galleria", async (req, res) => {
  const { q, commons, wiki, file } = req.body, d = { q: forse(q, (x) => (eQ(x) ? x : null)), commons: forse(commons, titolo), wiki: forse(wiki, leggiWiki), file: forse(file, titolo) };
  if (Object.values(d).includes(null) || !Object.values(d).some(Boolean)) return no(res, "Luogo non valido");
  await rispondi(res, galleria(d as DaGalleria));
});

fotoRouter.post("/foto/cerca", async (req, res) => {
  const t = testo(req.body.testo, 120), xy = forse(req.body.xy, punto);
  if (!t || !/[\p{L}\p{N}]/u.test(t)) return no(res, "Scrivi che cosa cercare");
  if (xy === null) return no(res, "Posizione non valida");
  await rispondi(res, cercaFoto(t, xy));
});
