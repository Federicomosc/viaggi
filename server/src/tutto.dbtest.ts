// Test delle rotte della nuova interfaccia, con due persone vere e proprie richieste HTTP: chi vede i documenti
// privati, i segni, la copertina, le tappe. Si lanciano con `npm run test:db` (database di sviluppo).
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import express from "express";
import type { AddressInfo, Server } from "node:net";
import { esegui } from "./db";
import { controllaViaggio } from "./viaggio";
import { tripsRouter } from "./routes/trips";
import { stopsRouter } from "./routes/stops";
import { bookingsRouter } from "./routes/booking";
import { checklistRouter } from "./routes/checklist";
import { allegatiRouter } from "./routes/allegati";
import { membersRouter } from "./routes/members";
import { invitiRouter } from "./routes/inviti";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  console.error("Questo è il database VERO: i test si fanno su quello di sviluppo.");
  process.exit(1);
}

const ADA = "prova-tutto-ada", BEA = "prova-tutto-bea";
let server: Server, base = "", viaggio = 0;

// `chi` fa una richiesta; il corpo è JSON, oppure un file se passi { tipo, dati }
async function chiedi(chi: string, metodo: string, url: string, corpo?: object) {
  const file = corpo && "dati" in corpo ? (corpo as { tipo: string; dati: BodyInit }) : null;
  const res = await fetch(base + url, {
    method: metodo,
    headers: { "x-chi": chi, ...(corpo ? { "Content-Type": file?.tipo ?? "application/json" } : {}) },
    body: file ? file.dati : corpo && JSON.stringify(corpo),
  });
  const testo = await res.text();
  return { stato: res.status, dati: testo.startsWith("{") || testo.startsWith("[") ? JSON.parse(testo) : testo };
}

before(async () => {
  await pulisci();
  for (const uid of [ADA, BEA]) await esegui("INSERT INTO utenti (uid, email, nome, cognome, ammesso) VALUES (?, ?, ?, '', TRUE)", uid, `${uid}@example.org`, uid);
  const app = express();
  app.use(express.json());
  app.use("/api", (req, res, next) => { const uid = String(req.headers["x-chi"]); res.locals.utente = { uid, email: `${uid}@example.org`, foto: null }; next(); }, controllaViaggio);
  app.use("/api", tripsRouter, stopsRouter, bookingsRouter, checklistRouter, allegatiRouter, membersRouter, invitiRouter);
  await new Promise<void>((ok) => { server = app.listen(0, "127.0.0.1", () => ok()) as Server; });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
  const t = (await chiedi(ADA, "POST", "/trips", { name: "Prova", start: "2027-07-16", end: "2027-08-02" })).dati;
  viaggio = t.id;
  await chiedi(BEA, "POST", `/inviti/${t.invito}`, {});
});
after(async () => {
  server.close();
  await pulisci();
});
async function pulisci() {
  await esegui("DELETE FROM trips WHERE creato_da IN (?, ?)", ADA, BEA);
  await esegui("DELETE FROM utenti WHERE uid IN (?, ?)", ADA, BEA);
}

test("un documento privato esiste solo per chi l'ha caricato", async () => {
  const pdf = { tipo: "application/pdf", dati: "%PDF-1.4 segreto" };
  const { dati: d } = await chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=passaporto.pdf&privato=1&categoria=id&titolare=${ADA}`, pdf);
  assert.equal(d.privato, true);
  assert.equal((await chiedi(ADA, "GET", `/trips/${viaggio}/tutto`)).dati.allegati.length, 1);
  assert.equal((await chiedi(BEA, "GET", `/trips/${viaggio}/tutto`)).dati.allegati.length, 0);
  assert.equal((await chiedi(BEA, "GET", `/trips/${viaggio}/allegati`)).dati.length, 0);
  for (const metodo of ["GET", "DELETE"]) assert.equal((await chiedi(BEA, metodo, `/allegati/${d.id}`)).stato, 404);
  assert.equal((await chiedi(BEA, "PATCH", `/allegati/${d.id}`, { nome: "mio", privato: false })).stato, 404);

  // Condiviso: Bea lo vede, ma non può renderlo privato al posto di Ada
  await chiedi(ADA, "PATCH", `/allegati/${d.id}`, { nome: "Passaporto", privato: false });
  assert.equal((await chiedi(BEA, "GET", `/allegati/${d.id}`)).stato, 200);
  assert.equal((await chiedi(BEA, "PATCH", `/allegati/${d.id}`, { nome: "Passaporto", privato: true })).dati.privato, false);
});

test("un documento entra in un biglietto e ne esce, ma non in quello di un altro viaggio", async () => {
  const nuovo = async (t: number) => (await chiedi(ADA, "POST", `/trips/${t}/bookings`, { type: "volo", title: "Andata", date: "2027-07-16" })).dati.id;
  const { dati: d } = await chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=volo.pdf&privato=1&categoria=ride`, { tipo: "application/pdf", dati: "%PDF-1.4 volo" });
  const { dati: t } = await chiedi(ADA, "POST", "/trips", { name: "Altro", start: "2027-07-15", end: "2027-08-01" });
  const b = await nuovo(viaggio);
  assert.ok(Number.isInteger(b));
  assert.equal((await chiedi(ADA, "PATCH", `/allegati/${d.id}`, { biglietto: await nuovo(t.id) })).stato, 400);
  assert.equal((await chiedi(BEA, "PATCH", `/allegati/${d.id}`, { biglietto: b })).stato, 404);   // privato di Ada
  const { dati: dentro } = await chiedi(ADA, "PATCH", `/allegati/${d.id}`, { biglietto: b });
  assert.deepEqual([dentro.booking_id, dentro.privato, dentro.categoria], [b, false, "ride"]);
  // Fuori dal biglietto: eliminarlo non porta via il documento
  await chiedi(ADA, "PATCH", `/allegati/${d.id}`, { nome: "volo.pdf", categoria: "ride", privato: false });
  assert.equal((await chiedi(ADA, "DELETE", `/bookings/${b}`)).stato, 204);
  assert.equal((await chiedi(BEA, "GET", `/allegati/${d.id}`)).stato, 200);
});

test("chi non è nel viaggio non legge niente", async () => {
  for (const url of ["tutto", "copertina"]) assert.ok((await chiedi("estraneo", "GET", `/trips/${viaggio}/${url}`)).stato >= 403);
  assert.ok((await chiedi("estraneo", "PUT", `/trips/${viaggio}/segni`, { tipo: "libero", chiave: "2027-07-20", valore: "" })).stato >= 403);
});

test("i segni si mettono e si tolgono uno alla volta", async () => {
  const segni = async () => (await chiedi(BEA, "GET", `/trips/${viaggio}/tutto`)).dati.segni;
  assert.equal((await chiedi(ADA, "PUT", `/trips/${viaggio}/segni`, { tipo: "libero", chiave: "2027-07-20", valore: "" })).stato, 204);
  await chiedi(BEA, "PUT", `/trips/${viaggio}/segni`, { tipo: "assegnato", chiave: "ride1", valore: ADA });
  assert.equal((await segni()).length, 2);
  await chiedi(ADA, "PUT", `/trips/${viaggio}/segni`, { tipo: "libero", chiave: "2027-07-20", valore: null });
  assert.deepEqual(await segni(), [{ tipo: "assegnato", chiave: "ride1", valore: ADA }]);
  assert.equal((await chiedi(ADA, "PUT", `/trips/${viaggio}/segni`, { tipo: "boh", chiave: "x", valore: "" })).stato, 400);
  for (const chiave of ["val-mp-1", "val-altro"]) await chiedi(ADA, "PUT", `/trips/${viaggio}/segni`, { tipo: "preferito", chiave, valore: "x".repeat(1200) });
  assert.deepEqual((await segni()).filter((s: { tipo: string }) => s.tipo === "preferito").map((s: { valore: string }) => s.valore.length), [200, 1000]);   // solo le note della mappa sono lunghe
});

test("copertina: solo una foto, e la vede il gruppo", async () => {
  const foto = "data:image/webp;base64,UklGRg==";
  assert.equal((await chiedi(ADA, "PUT", `/trips/${viaggio}/copertina`, { tipo: "text/plain", dati: "data:text/html;base64,PHNjcmlwdD4=" })).stato, 400);
  assert.equal((await chiedi(ADA, "PUT", `/trips/${viaggio}/copertina`, { tipo: "text/plain", dati: foto })).stato, 204);
  assert.equal((await chiedi(BEA, "GET", `/trips/${viaggio}/copertina`)).dati.dati, foto);
  assert.ok((await chiedi(BEA, "GET", "/trips")).dati[0].foto_v);
});

test("tappe, biglietti e valigia si modificano con le loro regole", async () => {
  const { dati: s } = await chiedi(ADA, "POST", `/trips/${viaggio}/stops`, { city: "Osaka", start: "2027-07-17", end: "2027-07-19" });
  assert.equal((await chiedi(BEA, "PUT", `/stops/${s.id}`, { city: "Osaka", start: "2027-07-17", end: "2027-09-01" })).stato, 400);
  assert.equal((await chiedi(BEA, "PUT", `/stops/${s.id}`, { city: "Kyoto", start: "2027-07-17", end: "2027-07-20", lat: 35, lng: 135.7, visitata: true })).dati.visitata, true);

  const bus = { type: "bus", title: "Bus notturno", date: "2027-08-02", end_date: "2027-08-03", depart_time: "22:00", arrive_time: "06:00", origin_city: "Tokyo", destination_city: "Osaka", zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo", posto: "4A" };
  const { dati: b, stato } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, bus);
  assert.equal(stato, 201);
  assert.equal(b.posto, "4A");
  assert.equal((await chiedi(ADA, "PUT", `/bookings/${b.id}`, { ...bus, zona_arrivo: "Marte/Base" })).stato, 400);

  const { dati: c } = await chiedi(ADA, "POST", `/trips/${viaggio}/checklist`, { text: "Adattatore", category: "elettronica" });
  assert.equal((await chiedi(BEA, "PUT", `/checklist/${c.id}`, { text: "Adattatore JP", category: "elettronica", done: true })).dati.done, 1);
});
