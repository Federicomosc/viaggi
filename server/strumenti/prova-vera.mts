// Il server vero (rotte, transazioni, database) con davanti l'app compilata, per le prove nel browser: `npm run prova:vera -- <cartella> <porta>`.
// Di finto ci sono solo l'accesso (il pass dice chi sei) e i comandi di /prova: trattenere una risposta, perderla, sparire, dare un'altra versione.
// Il database è quello in memoria di db-prova.mts: con un altro non parte.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import express, { type Request, type Response } from "express";
import { creaApp } from "../src/crea";
import { esegui, tutte, una } from "../src/db";
import { esciOvunque } from "../src/routes/me";

const [cartella, porta] = [resolve(process.argv[2]), Number(process.argv[3])];
if (new URL(process.env.DATABASE_URL!).hostname !== "127.0.0.1") throw new Error("Solo sul database di prova");
const { headers: [{ headers }] } = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8"));

// quando: "prima" = la richiesta resta fuori dalla porta; "dopo" = il server ha già salvato, ma la risposta non esce
type Barriera = { metodo: string; indirizzo: string; quando: "prima" | "dopo" };
// Una risposta che non viene da Kippu (l'hosting, il Wi-Fi di un albergo) o un guasto suo, per `volte` volte (vuoto = sempre)
type Guasto = { metodo?: string; indirizzo: string; stato: number; tipo?: string; corpo?: string; volte?: number };
type Stato = { guasto?: Guasto | Guasto[] | null; codici: string[]; giu: boolean; pagina: boolean; versione: "a" | "b"; pieno: boolean; ritardo?: number; barriera?: Barriera; arrivate: string[] };
const nuovo = (): Stato => ({ giu: false, pagina: false, versione: "a", pieno: false, arrivate: [], codici: [] });
let stato = nuovo(), fermi: { vai: () => void; perdi: () => void }[] = [];
const libera = (come: "vai" | "perdi") => { const f = fermi; fermi = []; delete stato.barriera; f.forEach((x) => x[come]()); };

async function daCapo() {
  libera("perdi");
  stato = nuovo();
  await esegui("DELETE FROM trips");
  await esegui("DELETE FROM utenti");
  for (const [uid, nome] of [["ada", "Ada"], ["bea", "Bea"]]) await esegui("INSERT INTO utenti (uid, email, nome, ammesso, tema) VALUES (?, ?, ?, TRUE, 'chiaro')", uid, `${uid}@test.it`, nome);
  await esegui(`INSERT INTO cambi (data, valuta, per_euro) SELECT to_char(now() + g * interval '1 day', 'YYYY-MM-DD'), v, c FROM generate_series(-1, 1) g, (VALUES ('EUR', 1), ('JPY', 160)) x (v, c) ON CONFLICT DO NOTHING`);   // se no una spesa chiede i cambi a internet
  const t = (await una(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Giappone vero', '2027-07-01', '2027-07-20', 'ada', 'invito-vero') RETURNING id`)).id;
  for (const u of ["ada", "bea"]) await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", t, u);
  await esegui(`INSERT INTO stops (trip_id, city, start, "end", lat, lng) VALUES (?, 'Osaka', '2027-07-01', '2027-07-20', 34.69, 135.5)`, t);
  const visita = (await una("INSERT INTO activities (trip_id, date, time, title, place, category) VALUES (?, '2027-07-10', '10:00', 'Museo', 'Osaka', 'visita') RETURNING id", t)).id;
  const treno = (await una(`INSERT INTO bookings (trip_id, type, title, date, depart_time, arrive_time, origin_city, destination_city, code, prenotato, zona_partenza, zona_arrivo)
    VALUES (?, 'treno', 'Shinkansen', '2027-07-10', '18:00', '19:00', 'Osaka', 'Kyoto', 'PROVA1', TRUE, 'Asia/Tokyo', 'Asia/Tokyo') RETURNING id`, t)).id;
  const file: number[] = [];
  for (const n of [1, 2, 3]) {
    const dati = Buffer.from(`%PDF-1.4 titolo ${n}`);
    file.push((await una("INSERT INTO allegati (trip_id, booking_id, nome, tipo, dati, dimensione, creato_da) VALUES (?, ?, ?, 'application/pdf', ?, ?, 'ada') RETURNING id", t, treno, `titolo-${n}.pdf`, dati, dati.length)).id);
  }
  return { viaggio: t, visita, treno, file };
}

const app = express();
app.post("/prova", express.json(), async (req, res) => {
  const c = req.body, r: Record<string, unknown> = {};
  if (c.daCapo) Object.assign(r, await daCapo());
  if (c.libera || c.perdi) libera(c.perdi ? "perdi" : "vai");
  for (const k of ["giu", "pagina", "versione", "pieno", "ritardo", "barriera", "guasto"] as const) if (k in c) Object.assign(stato, { [k]: c[k] });
  if (c.sql) r.righe = await tutte(c.sql, ...(c.valori ?? []));
  res.json({ ...r, arrivate: stato.arrivate, codici: stato.codici, fermi: fermi.length });
});
app.use((_req, _res, next) => (stato.ritardo ? void setTimeout(next, stato.ritardo) : next()));   // una rete debole: ogni risposta arriva dopo tanti millisecondi
app.use((req, res, next) => {
  if (stato.giu) return void req.socket.destroy();
  if (stato.pagina && req.path.startsWith("/api/")) return void res.status(404).type("html").send("<h1>404: NOT_FOUND</h1>");
  if (req.path.startsWith("/api/") && req.method !== "GET") stato.arrivate.push(`${req.method} ${req.path}`);
  if (req.path === "/api/trips" && req.method === "POST") stato.codici.push(req.get("x-richiesta") ?? "");
  const b = stato.barriera, g = [stato.guasto ?? []].flat().find((x) => (x.metodo ?? "GET") === req.method && new RegExp(x.indirizzo).test(req.path) && x.volte !== 0);
  if (g) {
    if (g.volte) g.volte--;
    const rispondi = () => (g.stato ? void res.status(g.stato).type(g.tipo ?? "json").send(g.corpo ?? "{}") : void req.socket.destroy());   // 0 = la rete cade, ogni volta che ci riprova
    // con una barriera sullo stesso indirizzo arriva quando lo dice la prova
    if (b && b.metodo === req.method && new RegExp(b.indirizzo).test(req.path)) return void fermi.push({ vai: rispondi, perdi: () => req.socket.destroy() });
    return rispondi();
  }
  if (!b || b.metodo !== req.method || !new RegExp(b.indirizzo).test(req.path)) return next();
  const perdi = () => req.socket.destroy();
  if (b.quando === "prima") return void fermi.push({ vai: next, perdi });
  // La conferma della transazione sta dentro res.end di viaggio.ts, che alla fine chiama questa: qui è già tutto salvato
  const fine = res.end.bind(res) as (...a: unknown[]) => Response;
  // Persa a metà: se cadesse prima dell'inizio, Chrome la rimanderebbe da solo
  const aMeta = () => { if (req.socket.destroyed) return; res.writeHead(200, { "Content-Length": "9999" }); res.flushHeaders(); setTimeout(perdi, 50); };
  res.end = ((...a: unknown[]) => { fermi.push({ vai: () => void fine(...a), perdi: aMeta }); return res; }) as Response["end"];
  next();
});
creaApp((req: Request, res, next) => {
  const uid = req.get("authorization")?.match(/^Bearer (\w+)\|/)?.[1];
  if (!uid) return void res.status(401).json({ error: "Entra con il tuo account per continuare" });
  res.locals.utente = { uid, email: `${uid}@test.it`, foto: null };
  if (req.originalUrl === "/api/me/esci-ovunque") return void esciOvunque(uid, async () => {}).then((x) => res.json(x));   // la revoca vera passa da Firebase, che qui non c'è
  next();
}, app);

app.use((_req, res, next) => { for (const h of headers as { key: string; value: string }[]) res.set(h.key, h.value); next(); });
// Il postino della versione B è lo stesso file con una riga in più, che dice chi è. `pieno`: il telefono rifiuta di scrivere le copie
app.get("/sw.js", (_req, res) => {
  const pieno = `{ const metti = Cache.prototype.put; Cache.prototype.put = function (...a) { return self.pieno ? Promise.reject(new DOMException("pieno", "QuotaExceededError")) : metti.apply(this, a); };
    self.addEventListener("message", (e) => { if (e.data?.prova) { if ("pieno" in e.data) self.pieno = e.data.pieno; e.ports[0].postMessage(${JSON.stringify(stato.versione)}); } }); }\n`;
  res.type("js").set("Cache-Control", "no-cache").send(pieno + readFileSync(`${stato.versione === "b" ? `${cartella}-b` : cartella}/sw.js`, "utf8"));
});
app.use((req, res, next) => express.static(stato.versione === "b" ? `${cartella}-b` : cartella, { index: false, redirect: false })(req, res, () => express.static(cartella, { index: false, redirect: false })(req, res, next)));
app.use((_req, res) => res.set("Cache-Control", "no-cache").sendFile(`${stato.versione === "b" ? `${cartella}-b` : cartella}/index.html`));
app.listen(porta, "127.0.0.1", () => console.log(`Banco di prova su http://localhost:${porta}`));
