// Solo su un PostgreSQL completo (npm run test:postgres): due richieste su due connessioni diverse, ferme davvero sulla stessa riga.
// Una terza connessione tiene bloccato il viaggio finché il database non dice che tutte e due stanno aspettando: nessuna attesa a caso.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "pg";
import { esegui, tutte, una } from "./db";
import { creaApp } from "./crea";
import { creaViaggio } from "./routes/trips";

const ADA = "due-ada", BEA = "due-bea", FUORI = "due-fuori", guardia = new Client({ connectionString: process.env.DATABASE_URL }), occhio = new Client({ connectionString: process.env.DATABASE_URL });
let server: Server, base = "", viaggio = 0;
const chiedi = async (chi: string, metodo: string, url: string, corpo: object = {}, codice = "") => {
  const r = await fetch(`${base}/api${url}`, { method: metodo, headers: { "x-chi": chi, "Content-Type": "application/json", ...(codice ? { "X-Richiesta": codice } : {}) }, body: JSON.stringify(corpo) });
  const t = await r.text();
  return { stato: r.status, dati: t ? JSON.parse(t) : null };
};
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da LIKE 'due-%'"); await esegui("DELETE FROM utenti WHERE uid LIKE 'due-%'"); };
before(async () => {
  await guardia.connect(); await occhio.connect(); await pulisci();
  for (const u of [ADA, BEA, FUORI]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  viaggio = (await creaViaggio(ADA, { name: "Prova", start: "2027-04-01", end: "2027-04-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  server = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: `${req.get("x-chi")}@test.it`, foto: null }; next(); }).listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { server.closeAllConnections(); server.close(); await pulisci(); await guardia.end(); await occhio.end(); });

// Le due richieste partono, si fermano entrambe sul viaggio, e solo allora si lascia andare
async function insieme<T>(...richieste: (() => Promise<T>)[]) {
  await guardia.query("BEGIN");
  await guardia.query("SELECT 1 FROM trips WHERE id = $1 FOR UPDATE", [viaggio]);
  const esiti = Promise.all(richieste.map((r) => r()));
  const limite = Date.now() + 8000;
  let ferme: number[] = [];
  while (ferme.length < richieste.length && Date.now() < limite) ferme = (await occhio.query("SELECT pid FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")).rows.map((r) => r.pid);
  await guardia.query("COMMIT");
  const fatte = await esiti;
  assert.equal(new Set(ferme).size, richieste.length, "le richieste non hanno aspettato su connessioni diverse: la prova non dimostra niente");
  return fatte;
}
const museo = { title: "Museo", date: "2027-04-07", time: "09:00", end_time: "", place: "Osaka", category: "visita", transfer: "", booked: "", transfer_after: null, lat: null, lng: null };

test("stesso campo da due connessioni: una passa, l'altra è un conflitto, e resta quello della prima", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
  const cambia = (chi: string, time: string) => () => chiedi(chi, "PUT", `/activities/${a.id}`, { ...museo, time, prima: { time: "09:00" } });
  const esiti = await insieme(cambia(ADA, "11:00"), cambia(BEA, "12:00"));
  assert.deepEqual(esiti.map((e) => e.stato).sort(), [200, 409]);
  assert.equal((await una("SELECT time FROM activities WHERE id = ?", a.id))!.time, esiti[0].stato === 200 ? "11:00" : "12:00");
});

test("uno toglie l'orario, l'altro lo cambia (Q01): mai due sì", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
  const esiti = await insieme(...[[ADA, ""], [BEA, "12:00"]].map(([chi, time]) => () => chiedi(chi, "PUT", `/activities/${a.id}`, { ...museo, time, prima: { time: "09:00" } })));
  assert.deepEqual(esiti.map((e) => e.stato).sort(), [200, 409]);
});

test("la stessa creazione due volte insieme nasce una volta sola (Q02)", async () => {
  const esiti = await insieme(...[1, 2].map(() => () => chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...museo, title: "Una sola" }, "codice-unico-di-prova-1")));
  assert.equal(new Set(esiti.map((e) => e.dati.id)).size, 1);
  assert.equal((await tutte("SELECT id FROM activities WHERE trip_id = ? AND title = 'Una sola'", viaggio)).length, 1);
});

test("entrare mentre il link cambia: o sei dentro, o il link non vale (Q06)", async () => {
  const link = (await una("SELECT invito FROM trips WHERE id = ?", viaggio))!.invito;
  const [entra] = await insieme(() => chiedi(FUORI, "POST", `/inviti/${link}`), () => chiedi(ADA, "POST", `/trips/${viaggio}/nuovo-link`));
  assert.equal(entra.stato === 200, !!(await una("SELECT 1 AS x FROM members WHERE trip_id = ? AND uid = ?", viaggio, FUORI)));
});
