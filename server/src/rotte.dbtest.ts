// Tutti gli indirizzi del server, letti dal codice: senza accesso 401, da fuori del viaggio 404 e niente cambia.
// Una rotta nuova entra da sola in queste prove; se non parla di un viaggio va scritta in SENZA_VIAGGIO
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, tutte, una } from "./db";
import { creaApp } from "./crea";
import { guasto } from "./guasto";
import { richiediLogin } from "./login";
import { permesso, type Tabella } from "./viaggio";
import { creaViaggio } from "./routes/trips";

const ADA = "rotte-ada", BEA = "rotte-bea", FUORI = "rotte-fuori";
const cartella = join(__dirname, "routes");
const ROTTE = readdirSync(cartella).flatMap((f) => [...readFileSync(join(cartella, f), "utf8").matchAll(/^\w+Router\.(get|post|put|patch|delete)\("([^"]+)"/gm)].map((m) => ({ metodo: m[1].toUpperCase(), via: m[2] })));
const SENZA_VIAGGIO = ["GET /trips", "POST /trips", "GET /me", "PUT /me", "DELETE /me", "POST /me/notifiche", "DELETE /me/notifiche", "POST /me/esci-ovunque", "GET /inviti/:codice", "POST /inviti/:codice", "GET /ristoranti", ...["strada", "zona", "posti", "mezzi"].flatMap((v) => [`GET /mappa/${v}`, `POST /mappa/${v}`]), "POST /foto", "POST /foto/galleria", "POST /foto/cerca"];
const TABELLE = ["activities", "stops", "checklist", "bookings", "spese", "rimborsi", "idee", "allegati", "members"] as const;

let finto: Server, vero: Server, viaggio = 0;
const righe = {} as Record<(typeof TABELLE)[number], number>;
const base = (s: Server) => `http://127.0.0.1:${(s.address() as AddressInfo).port}/api`;
const manda = (s: Server, chi: string, metodo: string, via: string, corpo?: object | Buffer) => fetch(base(s) + via, {
  method: metodo, headers: { "x-chi": chi, "Content-Type": Buffer.isBuffer(corpo) ? "application/pdf" : "application/json" },
  body: metodo === "GET" ? undefined : Buffer.isBuffer(corpo) ? new Uint8Array(corpo) : JSON.stringify(corpo ?? {}),
});
const vera = (via: string) => via.replace(":id", String(via.startsWith("/trips/") ? viaggio : righe[via.split("/")[1] as (typeof TABELLE)[number]])).replace(":codice", "inventato");
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da LIKE 'rotte-%'"); await esegui("DELETE FROM utenti WHERE uid LIKE 'rotte-%'"); };

before(async () => {
  await pulisci();
  for (const u of [ADA, BEA, FUORI]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  viaggio = (await creaViaggio(ADA, { name: "Prova", start: "2027-04-01", end: "2027-04-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  await esegui("INSERT INTO cambi (data, valuta, per_euro) VALUES (?, 'JPY', 160) ON CONFLICT DO NOTHING", new Date().toISOString().slice(0, 10));
  finto = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: "x@test.it", foto: null }; next(); }).listen(0, "127.0.0.1");
  vero = creaApp(richiediLogin).listen(0, "127.0.0.1");
  await Promise.all([finto, vero].map((s) => s.listening || once(s, "listening")));
  const crea: [string, object | Buffer][] = [
    ["activities", { title: "Museo", date: "2027-04-07" }], ["stops", { city: "Osaka", start: "2027-04-06", end: "2027-04-09" }], ["checklist", { text: "Adattatore" }],
    ["bookings", { type: "treno", title: "Haruka", date: "2027-04-07" }], ["idee", { nome: "Acquario", lat: 34.6, lng: 135.4 }],
    ["spese", { titolo: "Cena", categoria: "cibo", data: new Date().toISOString().slice(0, 10), importo: 30, valuta: "EUR", divisione: "uguale", pagatori: [{ uid: ADA, importo: 30 }], quote: [{ uid: ADA, valore: 1 }] }],
    ["quest", { azione: "pesca" }], ["rimborsi", { da: BEA, a: ADA, importo: 5, valuta: "EUR" }], ["allegati?nome=x.pdf", Buffer.from("%PDF-1.4\nfinto\n%%EOF")],
  ];
  for (const [via, corpo] of crea) { const r = await manda(finto, ADA, "POST", `/trips/${viaggio}/${via}`, corpo); assert.ok(r.ok, `${via}: ${r.status} ${await r.text()}`); }
  for (const t of TABELLE) righe[t] = (await una<{ id: number }>(`SELECT id FROM ${t} WHERE trip_id = ? ORDER BY id LIMIT 1`, viaggio))!.id;
});
after(async () => { for (const s of [finto, vero]) { s.closeAllConnections(); s.close(); } await pulisci(); });

const foto = async () => JSON.stringify([await tutte("SELECT * FROM trips WHERE id = ?", viaggio), await tutte("SELECT * FROM quest WHERE trip_id = ?", viaggio), ...(await Promise.all(TABELLE.map((t) => tutte(`SELECT * FROM ${t} WHERE trip_id = ? ORDER BY id`, viaggio))))]);

test("da fuori del viaggio ogni indirizzo che ne parla risponde 404, e non cambia niente", async () => {
  const sue = ROTTE.filter((r) => !SENZA_VIAGGIO.includes(`${r.metodo} ${r.via}`)), prima = await foto();
  assert.ok(sue.length >= 45 && ROTTE.length === sue.length + SENZA_VIAGGIO.length, `${ROTTE.length} rotte, ${sue.length} di un viaggio`);
  for (const t of TABELLE) assert.ok(await permesso(ADA, t as Tabella, righe[t]), t);   // la riga c'è, e chi è dentro la raggiunge
  for (const { metodo, via } of sue) assert.equal((await manda(finto, FUORI, metodo, vera(via))).status, 404, `${metodo} ${via}`);
  assert.equal(await foto(), prima);
  for (const { via } of sue.filter((r) => r.metodo === "GET" && !/copertina/.test(r.via))) assert.equal((await manda(finto, ADA, "GET", vera(via))).status, 200, via);
});

test("senza accesso nessun indirizzo risponde, neanche i promemoria del mattino", async () => {
  for (const { metodo, via } of [...ROTTE, { metodo: "GET", via: "/cron/promemoria" }]) assert.equal((await manda(vero, ADA, metodo, vera(via))).status, 401, `${metodo} ${via}`);
});

test("un guasto nei log dice dove e che cosa, mai il contenuto del viaggio", async (t) => {
  const scritti: unknown[] = [];
  t.mock.method(console, "error", (...a: unknown[]) => { scritti.push(...a); });
  const err = await esegui("INSERT INTO bookings (trip_id, type, title, date, code) VALUES (?, 'razzo', 'Volo segreto', '2027-04-07', 'PNR999')", viaggio).then(() => assert.fail("doveva rifiutare"), (e) => e);
  assert.match(JSON.stringify({ ...err }), /PNR999/);   // Postgres la riga la racconta davvero
  const detto = JSON.stringify(guasto(err));
  assert.doesNotMatch(detto, /PNR999|segreto|razzo/);
  assert.match(detto, /23514.*bookings/);
  const r = await fetch(`${base(finto)}/trips`, { method: "POST", headers: { "x-chi": ADA, "Content-Type": "application/json" }, body: '{"name":"Viaggio segreto",' });
  assert.equal(r.status, 400);
  assert.ok(scritti.length);
  assert.doesNotMatch(JSON.stringify(scritti), /segreto/);
});
