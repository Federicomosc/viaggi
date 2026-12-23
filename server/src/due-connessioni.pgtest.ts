// Solo su un PostgreSQL completo (npm run test:postgres): due richieste su due connessioni diverse, ferme davvero sulla stessa riga.
// Una terza connessione tiene bloccato il viaggio finché il database non dice che tutte e due stanno aspettando: nessuna attesa a caso.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { Client } from "pg";
import { esegui, tutte, una } from "./db";
import { creaApp } from "./crea";
import { creaViaggio } from "./routes/trips";
import { eliminaAccount } from "./routes/me";
import { salvaAllegato } from "./routes/allegati";

const ADA = "due-ada", BEA = "due-bea", FUORI = "due-fuori", guardia = new Client({ connectionString: process.env.DATABASE_URL }), occhio = new Client({ connectionString: process.env.DATABASE_URL });
let server: Server, base = "", viaggio = 0;
const chiedi = async (chi: string, metodo: string, url: string, corpo: object = {}, codice = "") => {
  const r = await fetch(`${base}/api${url}`, { method: metodo, headers: { "x-chi": chi, "Content-Type": "application/json", ...(codice ? { "X-Richiesta": codice } : {}) }, body: JSON.stringify(corpo) });
  const t = await r.text();
  return { stato: r.status, dati: t ? JSON.parse(t) : null };
};
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da LIKE 'due-%'"); await esegui("DELETE FROM members WHERE uid LIKE 'due-%'"); await esegui("DELETE FROM utenti WHERE uid LIKE 'due-%'"); };
before(async () => {
  await guardia.connect(); await occhio.connect(); await pulisci();
  for (const u of [ADA, BEA, FUORI]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  viaggio = (await creaViaggio(ADA, { name: "Prova", start: "2027-04-01", end: "2027-04-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  server = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: `${req.get("x-chi")}@test.it`, foto: null }; next(); }).listen(0, "127.0.0.1");
  await once(server, "listening");   // un indirizzo solo: con tutti, su macOS può rispondere un altro programma sulla stessa porta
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

// ---- Eliminare l'account mentre succede altro. Il viaggio non deve mai restare senza nessuno dentro, né in mano a chi non c'è più
let giro = 0;
async function gruppo(...nomi: string[]) {
  const uid = nomi.map((n) => `due-${n}-${++giro}`);
  for (const u of uid) await esegui("INSERT INTO utenti (uid, email, nome, ammesso) VALUES (?, ?, ?, TRUE)", u, `${u}@test.it`, u);
  const id = (await creaViaggio(uid[0], { name: "Gruppo", start: "2027-04-01", end: "2027-04-30", code: null })).id as number;
  for (const u of uid.slice(1)) await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", id, u);
  return { uid, id };
}
// Ferma il viaggio, fa partire tutte le richieste, aspetta che siano ferme o finite, poi lascia andare
let devono = true;
async function accavalla(id: number, ...richieste: (() => Promise<unknown>)[]) {
  await guardia.query("BEGIN");
  await guardia.query("SELECT 1 FROM trips WHERE id = $1 FOR UPDATE", [id]);
  let finite = 0;
  const esiti: Promise<PromiseSettledResult<unknown>[]>[] = [], ferme = async () => (await occhio.query("SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'")).rows[0].n as number;
  for (const [i, r] of richieste.entries()) {
    esiti.push(Promise.allSettled([r().finally(() => finite++)]));
    const limite = Date.now() + 5000;
    while ((await ferme()) + finite < i + 1 && Date.now() < limite);   // una alla volta: l'ordine è quello scritto
  }
  if (devono) assert.ok(await ferme(), "nessuno ha aspettato: la prova non dimostra niente");
  await guardia.query("COMMIT");
  return (await Promise.all(esiti)).flat();
}
const sano = async (id: number) => {
  const t = await una<{ creato_da: string }>("SELECT creato_da FROM trips WHERE id = ?", id);
  if (!t) return "eliminato";
  const dentro = (await tutte<{ uid: string }>("SELECT uid FROM members WHERE trip_id = ?", id)).map((m) => m.uid);
  assert.ok(dentro.includes(t.creato_da), `il viaggio è di ${t.creato_da}, che non c'è più: dentro ${dentro.join() || "nessuno"}`);
  const spariti = await tutte("SELECT uid FROM utenti WHERE uid = ANY(?::text[]) AND eliminazione IS NOT NULL", dentro);
  assert.deepEqual(spariti, [], "un account eliminato è ancora nel viaggio");
  return "vivo";
};
for (const ordine of [[0, 1], [1, 0]]) test(`due compagni eliminano l'account insieme (prima il ${ordine[0] + 1}°): il viaggio sparisce con loro`, async () => {
  const { uid, id } = await gruppo("a", "b");
  const e = await accavalla(id, ...ordine.map((i) => () => eliminaAccount(uid[i])));
  assert.deepEqual(e.map((x) => x.status), ["fulfilled", "fulfilled"]);
  assert.equal(await sano(id), "eliminato");
});
for (const prima of ["esce", "elimina"]) test(`uno esce e l'altro elimina l'account (prima chi ${prima}): il viaggio non resta senza nessuno`, async () => {
  const { uid, id } = await gruppo("a", "b"), riga = (await una("SELECT id FROM members WHERE trip_id = ? AND uid = ?", id, uid[1]))!.id;
  const passi = [() => chiedi(uid[1], "DELETE", `/members/${riga}`), () => eliminaAccount(uid[0])];
  const e = await accavalla(id, ...(prima === "esce" ? passi : passi.reverse()));
  assert.deepEqual(e.map((x) => x.status), ["fulfilled", "fulfilled"]);
  await sano(id);
});
test("qualcuno entra mentre il creatore elimina l'account: chi è entrato trova il viaggio", async () => {
  const { uid, id } = await gruppo("a"), link = (await una("SELECT invito FROM trips WHERE id = ?", id))!.invito;
  const [entra] = await accavalla(id, () => chiedi(FUORI, "POST", `/inviti/${link}`), () => eliminaAccount(uid[0]));
  assert.equal((entra as PromiseFulfilledResult<{ stato: number }>).value.stato, 200);
  assert.equal(await sano(id), "vivo");
});
for (const prima of ["entra", "elimina"]) test(`da un telefono entri in un viaggio, dall'altro elimini l'account (prima ${prima}): non resti dentro`, async () => {
  const { uid: [io] } = await gruppo("c"), { id } = await gruppo("d"), link = (await una("SELECT invito FROM trips WHERE id = ?", id))!.invito;
  const passi = [() => chiedi(io, "POST", `/inviti/${link}`), () => eliminaAccount(io)];
  devono = prima === "entra";   // al contrario l'account è già eliminato e nessuno deve aspettare: si dice di no subito
  await accavalla(id, ...(prima === "entra" ? passi : passi.reverse())).finally(() => { devono = true; });
  assert.equal(await sano(id), "vivo");
});
test("crei un viaggio da un telefono mentre dall'altro elimini l'account: non ne resta uno tuo", async () => {
  const { uid: [io], id } = await gruppo("e");
  // Ferma l'eliminazione a metà, sul viaggio che c'è già; intanto l'altro telefono ne crea uno
  await accavalla(id, () => eliminaAccount(io), () => chiedi(io, "POST", "/trips", { name: "Nato tardi", start: "2027-05-01", end: "2027-05-03", code: null }, "codice-tardi"));
  assert.deepEqual(await tutte("SELECT id FROM trips WHERE creato_da = ?", io), []);
  assert.deepEqual(await tutte("SELECT id FROM members WHERE uid = ?", io), []);
});
test("un compagno ti mette in una spesa mentre elimini l'account: nessun blocco incrociato, e i conti restano", async () => {
  const { uid, id } = await gruppo("a", "b");
  const spesa = { titolo: "Cena", categoria: "cibo", data: "2027-04-07", importo: 50, valuta: "EUR", divisione: "uguale", pagata: true, pagatori: [{ uid: uid[0], importo: 50 }], quote: uid.map((u) => ({ uid: u, valore: 1 })) };
  const [s, e] = await accavalla(id, () => chiedi(uid[1], "POST", `/trips/${id}/spese`, spesa), () => eliminaAccount(uid[0]));
  assert.equal((s as PromiseFulfilledResult<{ stato: number; dati: unknown }>).value.stato, 201, JSON.stringify(s));
  assert.equal(e.status, "fulfilled");
  assert.equal(await sano(id), "vivo");
  assert.equal((await tutte("SELECT 1 FROM spese s JOIN spese_quote q ON q.spesa_id = s.id WHERE s.trip_id = ?", id)).length, 2);
});
test("due file insieme non superano lo spazio del viaggio", async () => {
  const { uid: [io], id } = await gruppo("a"), pdf = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(2 * 1024 * 1024)]);
  await esegui("INSERT INTO allegati (trip_id, nome, tipo, dimensione, dati, creato_da) VALUES (?, 'pieno', 'application/pdf', ?, '', ?)", id, 50 * 1024 * 1024 - 3 * 1024 * 1024, io);
  const e = await accavalla(id, ...[1, 2].map((n) => () => salvaAllegato(id, io, { nome: `f${n}.pdf`, tipo: "application/pdf", dati: pdf, bookingId: null } as never)));
  assert.equal(e.filter((x) => typeof (x as PromiseFulfilledResult<unknown>).value === "string").length, 1);
});
for (const prima of ["cambia", "elimina"]) test(`uno ${prima === "cambia" ? "cambia" : "elimina"} e l'altro ${prima === "cambia" ? "elimina" : "cambia"} la stessa visita: nessun sì a vuoto`, async () => {
  const { uid, id } = await gruppo("a", "b"), { dati: a } = await chiedi(uid[0], "POST", `/trips/${id}/activities`, museo);
  const passi = [() => chiedi(uid[0], "PUT", `/activities/${a.id}`, { ...museo, time: "11:00", prima: { time: "09:00" } }), () => chiedi(uid[1], "DELETE", `/activities/${a.id}`, { prima: { time: "09:00" } })];
  const [x, y] = (await accavalla(id, ...(prima === "cambia" ? passi : passi.reverse()))).map((e) => (e as PromiseFulfilledResult<{ stato: number }>).value.stato);
  const riga = await una("SELECT time FROM activities WHERE id = ?", a.id);
  if (prima === "cambia") { assert.deepEqual([x, y], [200, 409]); assert.equal(riga!.time, "11:00"); }   // chi elimina vede che è cambiata
  else { assert.deepEqual([x, y], [204, 404]); assert.equal(riga, undefined); }
});
test("due compagni con due viaggi in comune eliminano l'account insieme: nessun blocco incrociato", async () => {
  const { uid: [a, b], id } = await gruppo("a", "b"), altro = (await creaViaggio(b, { name: "Secondo", start: "2027-06-01", end: "2027-06-03", code: null })).id as number;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", altro, a);
  const e = await accavalla(id, () => eliminaAccount(a), () => eliminaAccount(b));
  assert.deepEqual(e.map((x) => x.status), ["fulfilled", "fulfilled"]);
  assert.deepEqual([await sano(id), await sano(altro)], ["eliminato", "eliminato"]);
});
test("quaranta modifiche di due persone alla rinfusa, su otto visite: niente errori, niente perso", async () => {
  const { uid, id } = await gruppo("a", "b");
  const visite = await Promise.all(Array.from({ length: 8 }, (_, i) => chiedi(uid[i % 2], "POST", `/trips/${id}/activities`, { ...museo, title: `V${i}` }, `rinfusa-${giro}-${i}`)));
  // Ognuno cambia un campo suo: l'ultimo valore scritto da ciascuno deve esserci
  const esiti = await Promise.all(Array.from({ length: 40 }, (_, i) => chiedi(uid[i % 2], "PUT", `/activities/${visite[i % 8].dati.id}`, { ...museo, title: `V${i % 8}`, ...(i % 2 ? { place: "Kyoto", prima: { place: "Osaka" } } : { time: "10:30", prima: { time: "09:00" } }) })));
  assert.deepEqual([...new Set(esiti.map((e) => e.stato))], [200], JSON.stringify(esiti.find((e) => e.stato !== 200)));
  const righe = await tutte<{ title: string; time: string; place: string }>("SELECT title, time, place FROM activities WHERE trip_id = ? ORDER BY title", id);
  assert.equal(righe.length, 8);
  for (const [i, x] of righe.entries()) assert.deepEqual([x.time, x.place], i % 2 ? ["09:00", "Kyoto"] : ["10:30", "Osaka"]);
});
