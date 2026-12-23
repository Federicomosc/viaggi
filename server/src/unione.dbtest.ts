// Test col database: due persone cambiano la stessa riga, con richieste HTTP vere. Anche i permessi di ogni indirizzo.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, una } from "./db";
import { controllaViaggio } from "./viaggio";
import { unisciModifiche } from "./unione";
import { creaViaggio, tripsRouter } from "./routes/trips";
import { activitiesRouter } from "./routes/activities";
import { stopsRouter } from "./routes/stops";
import { bookingsRouter } from "./routes/booking";
import { checklistRouter } from "./routes/checklist";
import { membersRouter } from "./routes/members";
import { invitiRouter } from "./routes/inviti";
import { speseRouter } from "./routes/spese";
import { ideeRouter } from "./routes/idee";
import { allegatiRouter } from "./routes/allegati";

const ADA = "unione-ada", BEA = "unione-bea", FUORI = "unione-fuori";
let server: Server, base = "", viaggio = 0;
async function chiedi(chi: string, metodo: string, url: string, corpo?: object) {
  const res = await fetch(base + url, { method: metodo, headers: { "x-chi": chi, "Content-Type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  return { stato: res.status, dati: res.status === 204 ? null : await res.json() };
}
const pulisci = async () => {
  await esegui("DELETE FROM trips WHERE creato_da LIKE 'unione-%'");
  await esegui("DELETE FROM utenti WHERE uid LIKE 'unione-%'");
};
before(async () => {
  await pulisci();
  for (const u of [ADA, BEA, FUORI]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  viaggio = (await creaViaggio(ADA, { name: "Prova", start: "2027-07-15", end: "2027-07-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  const oggi = new Date().toISOString().slice(0, 10);
  await esegui("INSERT INTO cambi (data, valuta, per_euro) VALUES (?, 'JPY', 160) ON CONFLICT DO NOTHING", oggi);
  const app = express();
  app.use(express.json(), (req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: "x@test.it", foto: null }; next(); }, controllaViaggio, unisciModifiche);
  app.use(tripsRouter, activitiesRouter, stopsRouter, bookingsRouter, checklistRouter, membersRouter, invitiRouter, speseRouter, ideeRouter, allegatiRouter);
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");   // un indirizzo solo: con tutti, su macOS può rispondere un altro programma sulla stessa porta
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { server.closeAllConnections(); server.close(); await pulisci(); });

const attivita = { title: "Castello", date: "2027-07-17", time: "10:00", end_time: "", place: "Osaka", category: "visita", transfer: "", booked: "", transfer_after: null, lat: null, lng: null };

test("campi diversi: restano tutti e due", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, attivita);
  assert.equal((await chiedi(ADA, "PUT", `/activities/${a.id}`, { ...attivita, time: "15:00", prima: { time: "10:00" } })).stato, 200);
  const { dati } = await chiedi(BEA, "PUT", `/activities/${a.id}`, { ...attivita, title: "Castello di Osaka", prima: { title: "Castello" } });
  assert.deepEqual([dati.title, dati.time], ["Castello di Osaka", "15:00"]);
});

test("stesso campo: 409 coi valori di adesso, e chi insiste vince", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, attivita);
  await chiedi(ADA, "PUT", `/activities/${a.id}`, { ...attivita, time: "15:00", prima: { time: "10:00" } });
  const no = await chiedi(BEA, "PUT", `/activities/${a.id}`, { ...attivita, time: "09:00", prima: { time: "10:00" } });
  assert.deepEqual([no.stato, no.dati.conflitti], [409, { time: "15:00" }]);
  assert.equal((await chiedi(BEA, "PUT", `/activities/${a.id}`, { ...attivita, time: "09:00", prima: no.dati.conflitti })).dati.time, "09:00");
});

test("una prenotazione vecchia si elimina e si cambia senza domande inventate; se il giorno è cambiato davvero si chiede", async () => {
  const nuova = async () => (await una("INSERT INTO bookings (trip_id, type, title, date, depart_time, arrive_time, origin, destination) VALUES (?, 'treno', 'Notturno', '2027-07-17', '22:00', '07:00', 'Osaka', 'Kyoto') RETURNING id", viaggio))!.id;
  const prima = { type: "treno", title: "Notturno", date: "2027-07-17", end_date: "2027-07-18", origin_city: "Osaka", destination_city: "Kyoto" }, a = await nuova();
  assert.equal((await chiedi(ADA, "DELETE", `/bookings/${a}`, { prima })).stato, 204);
  const b = await nuova();
  await esegui("UPDATE bookings SET date = '2027-07-20' WHERE id = ?", b);
  assert.deepEqual((await chiedi(ADA, "DELETE", `/bookings/${b}`, { prima })).dati.conflitti, { date: "2027-07-20", end_date: "2027-07-21" });
  await esegui("DELETE FROM bookings WHERE id = ?", b);
});

test("l'app vecchia, senza `prima`, salva come una volta", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, attivita);
  assert.equal((await chiedi(BEA, "PUT", `/activities/${a.id}`, { ...attivita, time: "18:00" })).dati.time, "18:00");
});

test("una spesa: il nome di uno e l'importo dell'altro", async () => {
  const oggi = new Date().toISOString().slice(0, 10);
  const spesa = { titolo: "Cena", categoria: "cibo", data: oggi, importo: 3000, valuta: "JPY", pagata: true, divisione: "uguale", pagatori: [{ uid: ADA, importo: 3000 }], quote: [{ uid: ADA, valore: 1 }, { uid: BEA, valore: 1 }] };
  const { dati: s } = await chiedi(ADA, "POST", `/trips/${viaggio}/spese`, spesa);
  assert.equal((await chiedi(ADA, "PUT", `/spese/${s.id}`, { ...spesa, importo: 4000, pagatori: [{ uid: ADA, importo: 4000 }], prima: { importo: 3000, pagatori: spesa.pagatori } })).stato, 200);
  assert.equal((await chiedi(BEA, "PUT", `/spese/${s.id}`, { ...spesa, titolo: "Ramen", prima: { titolo: "Cena" } })).stato, 200);
  const r = (await chiedi(ADA, "GET", `/trips/${viaggio}/spese`)).dati.spese.find((x: { id: number }) => x.id === s.id);
  assert.deepEqual([r.titolo, r.importo, r.pagatori, r.quote.map((q: { importo: number }) => q.importo)], ["Ramen", 4000, [{ uid: ADA, importo: 4000 }], [2000, 2000]]);
});

test("il budget si può anche togliere, senza toccare il nome cambiato dall'altro", async () => {
  const t = { name: "Prova", start: "2027-07-15", end: "2027-07-30", code: "", design: null };
  await chiedi(ADA, "PUT", `/trips/${viaggio}`, { ...t, budget: 1500, prima: { budget: null } });
  await chiedi(BEA, "PUT", `/trips/${viaggio}`, { ...t, name: "Giappone", budget: null, prima: { name: "Prova" } });
  assert.equal(Number((await una("SELECT budget FROM trips WHERE id = ?", viaggio))!.budget), 1500);
  const { dati } = await chiedi(ADA, "PUT", `/trips/${viaggio}`, { ...t, budget: null, prima: { budget: 1500 } });
  assert.deepEqual([dati.name, dati.budget], ["Giappone", null]);
});

test("date e ore storte: 400", async () => {
  for (const x of [{ date: "2027-07-17<b>" }, { time: "25:00" }]) assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...attivita, ...x })).stato, 400);
  assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/stops`, { city: "Osaka", start: "2027-07-17", end: "2027-07-1x" })).stato, 400);
});

test("chi è fuori dal viaggio riceve 404 da ogni indirizzo", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, attivita);
  const { dati: s } = await chiedi(ADA, "POST", `/trips/${viaggio}/stops`, { city: "Osaka", start: "2027-07-17", end: "2027-07-19" });
  const { dati: c } = await chiedi(ADA, "POST", `/trips/${viaggio}/checklist`, { text: "Adattatore" });
  const io = (await una("SELECT id FROM members WHERE trip_id = ? AND uid = ?", viaggio, ADA))!.id;
  const letture = ["", "/tutto", "/cambiato", "/activities", "/stops", "/bookings", "/checklist", "/members", "/spese", "/allegati", "/idee", "/copertina"].map((p) => ["GET", `/trips/${viaggio}${p}`]);
  const scritture = [["PUT", `/trips/${viaggio}`], ["DELETE", `/trips/${viaggio}`], ["POST", `/trips/${viaggio}/nuovo-link`], ["PUT", `/trips/${viaggio}/segni`], ["POST", `/trips/${viaggio}/activities`],
    ...[`/activities/${a.id}`, `/stops/${s.id}`, `/checklist/${c.id}`].flatMap((u) => [["PUT", u], ["DELETE", u]]), ["DELETE", `/members/${io}`]];
  for (const [m, u] of [...letture, ...scritture]) assert.equal((await chiedi(FUORI, m, u, m === "GET" ? undefined : { ...attivita, prima: { title: "x" } })).stato, 404, `${m} ${u}`);
});

test("tolta una persona, il suo link d'invito non vale più", async () => {
  const invito = async () => (await una("SELECT invito FROM trips WHERE id = ?", viaggio))!.invito, vecchio = await invito();
  await chiedi(ADA, "DELETE", `/members/${(await una("SELECT id FROM members WHERE trip_id = ? AND uid = ?", viaggio, BEA))!.id}`);
  assert.notEqual(await invito(), vecchio);
  assert.equal((await chiedi(BEA, "GET", `/inviti/${vecchio}`)).stato, 404);
});
