// =============================================================
//  ROTTE: LA MAPPA (strade, tempi, zone, posti intorno, mezzi pubblici)
//  I punti sono "lat,lng"; mezzo è piedi, bici o auto. Non parlano di un viaggio: basta essere entrati.
//
//  GET /api/mappa/strada?da=&a=&mezzo=                 → la strada tra due punti, con le indicazioni
//  GET /api/mappa/zona?da=&mezzo=                      → fin dove si arriva in 5, 10, 15 e 30 minuti
//  GET /api/mappa/posti?categoria=&lat=&lng=&raggio=   → i posti intorno (raggio in metri, 100-5000)
//  GET /api/mappa/mezzi?da=&a=&quando=[&arrivo=1]      → treni, metro e bus; spento senza TRASPORTI_PUBBLICI=si
//
//  Le stesse con POST e i dati nel corpo = si parte da dove si trova adesso la persona: la posizione non resta
//  negli indirizzi che il server si annota, e non si conserva (percorsi.ts).
// =============================================================

import { Router, type Request, type RequestHandler, type Response } from "express";
import { guasto } from "../guasto";
import { CATEGORIE, MEZZI, Muto, metri, mezzi, posti, strada, zona, type Mezzo } from "../percorsi";
import { coordinate, type Coordinate } from "../posto";

export const percorsiRouter = Router();

export function punto(v: unknown): Coordinate | null {
  const p = typeof v === "string" ? v.split(",").map((x) => x.trim()) : [];
  return p.length === 2 ? coordinate(p[0], p[1]) : null;
}
const eMezzo = (v: unknown): v is Mezzo => typeof v === "string" && Object.hasOwn(MEZZI, v);
const viva = (req: Request) => req.method === "POST";
const chiesto = (req: Request): Record<string, unknown> => (viva(req) ? req.body ?? {} : req.query);
const no = (res: Response, error: string) => void res.status(400).json({ error });
const PUNTO = "Posizione non valida", MEZZO = "Scegli come ti muovi: a piedi, in bici o in auto";

async function rispondi(res: Response, dati: Promise<object>) {
  try {
    res.json(await dati);
  } catch (e) {
    if (e instanceof Muto) return void res.status(e.stato).json({ error: e.message });
    console.error("Mappa:", { ...guasto(e), messaggio: undefined });   // il messaggio può riportare un pezzo della risposta, posizioni comprese
    res.status(503).json({ error: "Il servizio delle mappe non risponde: riprova tra poco" });
  }
}

// I servizi sono di volontari: una persona sola non deve poterli riempire di domande.
// shortcut: il conto sta nella memoria di questa copia del server; con molte persone va nel database
export function limite(massimo: number, error: string): RequestHandler {
  const conti = new Map<string, { fino: number; n: number }>();
  return (_req, res, next) => {
    const ora = Date.now(), chi = String(res.locals.utente?.uid);
    for (const [k, c] of conti) if (c.fino <= ora) conti.delete(k);
    const c = conti.get(chi) ?? { fino: ora + 60_000, n: 0 };
    conti.set(chi, c);
    if (++c.n > massimo) return void res.status(429).json({ error });
    next();
  };
}
percorsiRouter.use("/mappa", limite(120, "Troppe richieste alla mappa: riprova tra un minuto"));

type Rotta = (req: Request, res: Response) => Promise<void>;

const chiediStrada: Rotta = async (req, res) => {
  const q = chiesto(req), { mezzo } = q, da = punto(q.da), a = punto(q.a);
  if (!da || !a) return no(res, PUNTO);
  if (!eMezzo(mezzo)) return no(res, MEZZO);
  const { massimo } = MEZZI[mezzo];
  if (metri(da, a) > massimo * 1000) return no(res, `Troppo lontano ${mezzo === "piedi" ? "a piedi" : `in ${mezzo}`}: al massimo ${massimo} km`);
  await rispondi(res, strada(da, a, mezzo, viva(req)));
};

const chiediZona: Rotta = async (req, res) => {
  const q = chiesto(req), { mezzo } = q, da = punto(q.da);
  if (!da) return no(res, PUNTO);
  if (!eMezzo(mezzo)) return no(res, MEZZO);
  await rispondi(res, zona(da, mezzo, viva(req)));
};

const chiediPosti: Rotta = async (req, res) => {
  const q = chiesto(req), { categoria } = q, centro = coordinate(q.lat, q.lng), raggio = Number(q.raggio);
  if (typeof categoria !== "string" || !Object.hasOwn(CATEGORIE, categoria)) return no(res, "Categoria non valida");
  if (!centro) return no(res, PUNTO);
  if (!(raggio >= 100 && raggio <= 5000)) return no(res, "Il raggio va da 100 metri a 5 km");
  await rispondi(res, posti(categoria, centro, raggio, viva(req)));
};

const chiediMezzi: Rotta = async (req, res) => {
  if (process.env.TRASPORTI_PUBBLICI !== "si") return void res.json({ attivo: false, soluzioni: [] });
  const q = chiesto(req), da = punto(q.da), a = punto(q.a), quando = String(q.quando);
  if (!da || !a) return no(res, PUNTO);
  // Col fuso scritto: "alle 10" senza dire dove sarebbe l'ora del server
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d.*(Z|[+-]\d\d:\d\d)$/.test(quando) || !Number.isFinite(Date.parse(quando))) return no(res, "Data e ora non valide");
  await rispondi(res, mezzi(da, a, new Date(quando), q.arrivo === "1", viva(req)));
};

// Scritte una per una: così rotte.dbtest.ts le trova da solo
percorsiRouter.get("/mappa/strada", chiediStrada);
percorsiRouter.post("/mappa/strada", chiediStrada);
percorsiRouter.get("/mappa/zona", chiediZona);
percorsiRouter.post("/mappa/zona", chiediZona);
percorsiRouter.get("/mappa/posti", chiediPosti);
percorsiRouter.post("/mappa/posti", chiediPosti);
percorsiRouter.get("/mappa/mezzi", chiediMezzi);
percorsiRouter.post("/mappa/mezzi", chiediMezzi);
