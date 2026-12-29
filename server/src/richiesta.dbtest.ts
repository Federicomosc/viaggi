// Test col database, con richieste HTTP vere: ogni modifica vale tutta o niente, e non si perde né si raddoppia nulla.
// Doppioni, spazio dei file, eliminazioni, inviti, uscita dal gruppo, account, notifiche.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, tutte, una } from "./db";
import { creaApp } from "./crea";
import { creaViaggio } from "./routes/trips";
import { completaEliminazione } from "./routes/me";
import { MASSIMO, PIENO, SPAZIO } from "./routes/allegati";
import { destinatari } from "./notifiche";

const ADA = "ric-ada", BEA = "ric-bea", FUORI = "ric-fuori";
let server: Server, base = "", viaggio = 0;
type Extra = { codice?: string; tipo?: string };
async function chiedi(chi: string, metodo: string, url: string, corpo?: object | Buffer, { codice, tipo }: Extra = {}) {
  const res = await fetch(`${base}/api${url}`, {
    method: metodo, headers: { "x-chi": chi, "Content-Type": tipo ?? "application/json", ...(codice ? { "X-Richiesta": codice } : {}) },
    body: Buffer.isBuffer(corpo) ? new Uint8Array(corpo) : corpo && JSON.stringify(corpo),
  });
  const testo = await res.text();
  return { stato: res.status, dati: testo ? JSON.parse(testo) : null };
}
const pulisci = async () => {
  await esegui("DELETE FROM trips WHERE creato_da LIKE 'ric-%'");
  await esegui("DELETE FROM utenti WHERE uid LIKE 'ric-%'");
};
before(async () => {
  await pulisci();
  for (const u of [ADA, BEA, FUORI]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  viaggio = (await creaViaggio(ADA, { name: "Prova", start: "2027-04-01", end: "2027-04-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  server = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: `${req.get("x-chi")}@test.it`, foto: null }; next(); }).listen(0, "127.0.0.1");
  await once(server, "listening");   // un indirizzo solo: con tutti, su macOS può rispondere un altro programma sulla stessa porta
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { server.closeAllConnections(); server.close(); await pulisci(); });

const museo = { title: "Museo", date: "2027-04-07", time: "09:00", end_time: "", place: "Osaka", category: "visita", transfer: "", booked: "", transfer_after: null, lat: null, lng: null };
const treno = { type: "treno", title: "Haruka 12", date: "2027-04-07", end_date: "2027-04-07", depart_time: "08:05", arrive_time: "08:39", prenotato: true };
const pdf = (n = 40) => Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(n, 32)]);
const quante = async (tabella: string, dove = "TRUE") => (await una<{ n: number }>(`SELECT count(*)::int AS n FROM ${tabella} WHERE trip_id = ? AND ${dove}`, viaggio))!.n;
const membro = async (uid: string) => (await una<{ id: number }>("SELECT id FROM members WHERE trip_id = ? AND uid = ?", viaggio, uid))?.id;

test("Museo: Ada 11:00, Bea a Nara, in tutti e due gli ordini → 11:00 a Nara", async () => {
  for (const primaAda of [true, false]) {
    const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
    const ora = () => chiedi(ADA, "PUT", `/activities/${a.id}`, { ...museo, time: "11:00", prima: { time: "09:00" } });
    const luogo = () => chiedi(BEA, "PUT", `/activities/${a.id}`, { ...museo, place: "Nara", prima: { place: "Osaka" } });
    for (const fai of primaAda ? [ora, luogo] : [luogo, ora]) assert.equal((await fai()).stato, 200);
    assert.deepEqual(await una("SELECT time, place FROM activities WHERE id = ?", a.id), { time: "11:00", place: "Nara" });
    const dodici = await chiedi(BEA, "PUT", `/activities/${a.id}`, { ...museo, time: "12:00", prima: { time: "09:00" } });
    assert.deepEqual([dodici.stato, dodici.dati.conflitti], [409, { time: "11:00" }]);
  }
});

test("due modifiche nello stesso istante: una passa, l'altra è un conflitto", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
  const esiti = await Promise.all([[ADA, "11:00"], [BEA, "12:00"]].map(([chi, time]) => chiedi(chi, "PUT", `/activities/${a.id}`, { ...museo, time, prima: { time: "09:00" } })));
  assert.deepEqual(esiti.map((e) => e.stato).sort(), [200, 409]);
});

test("eliminare qualcosa che un altro ha appena cambiato: si chiede prima", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
  await chiedi(ADA, "PUT", `/activities/${a.id}`, { ...museo, time: "11:00", prima: { time: "09:00" } });
  const no = await chiedi(BEA, "DELETE", `/activities/${a.id}`, { prima: museo });
  assert.deepEqual([no.stato, no.dati.conflitti], [409, { time: "11:00" }]);
  assert.equal((await chiedi(BEA, "DELETE", `/activities/${a.id}`, { prima: { ...museo, time: "11:00" } })).stato, 204);
});

test("la stessa creazione mandata due volte (anche insieme) nasce una volta sola", async () => {
  const prima = await quante("activities"), manda = () => chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo, { codice: "activities:doppia" });
  const [a, b] = await Promise.all([manda(), manda()]), c = await manda();
  assert.equal(await quante("activities"), prima + 1);
  assert.deepEqual([b.dati.id, c.dati.id], [a.dati.id, a.dati.id]);
});

test("lo stesso viaggio creato due volte insieme nasce una volta sola, e ognuno ha i suoi codici", async () => {
  await esegui("UPDATE utenti SET ammesso = TRUE WHERE uid IN (?, ?)", ADA, BEA);
  const corpo = { name: "Doppio", start: "2027-05-01", end: "2027-05-03", code: "" }, codice = "viaggio-doppio";
  const nuovi = await Promise.all([1, 2].map(() => chiedi(ADA, "POST", "/trips", corpo, { codice })));
  nuovi.push(await chiedi(ADA, "POST", "/trips", corpo, { codice }));
  assert.equal(new Set(nuovi.map((n) => n.dati.id)).size, 1);
  const diBea = await chiedi(BEA, "POST", "/trips", corpo, { codice });
  assert.notEqual(diBea.dati.id, nuovi[0].dati.id);
  assert.equal((await una<{ n: number }>("SELECT count(*)::int AS n FROM trips WHERE name = 'Doppio' AND creato_da = ?", ADA))!.n, 1);
});

test("lo stesso codice con un contenuto o un tipo diverso: respinto, con l'id che c'è già", async () => {
  const { dati: a } = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo, { codice: "activities:riuso" });
  const altro = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...museo, title: "Castello" }, { codice: "activities:riuso" });
  assert.deepEqual([altro.stato, altro.dati.riga], [409, a.id]);
  assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/checklist`, { text: "Torcia" }, { codice: "activities:riuso" })).stato, 409);
  assert.equal(await quante("checklist"), 0);
  // un altro utente può usare lo stesso codice: è un'altra operazione
  assert.equal((await chiedi(BEA, "POST", `/trips/${viaggio}/activities`, museo, { codice: "activities:riuso" })).stato, 201);
});

test("una creazione rifiutata non occupa il codice", async () => {
  assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...museo, date: "2027-02-31" }, { codice: "activities:no" })).stato, 400);
  assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo, { codice: "activities:no" })).stato, 201);
});

test("se manca la protezione dai doppioni non si salva facendo finta di niente", async () => {
  await esegui("ALTER TABLE richieste RENAME TO richieste_via");
  try {
    const prima = await quante("activities");
    const r = await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo, { codice: "activities:senza" });
    assert.equal(r.stato, 503);
    assert.equal(await quante("activities"), prima);
  } finally { await esegui("ALTER TABLE richieste_via RENAME TO richieste"); }
});

test("la versione del viaggio cambia con la modifica, e solo se riesce", async () => {
  const versione = async () => String((await una<{ cambiato: Date }>("SELECT cambiato FROM trips WHERE id = ?", viaggio))!.cambiato.getTime());
  const v = await versione();
  await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...museo, title: "" });
  assert.equal(await versione(), v);
  await new Promise((ok) => setTimeout(ok, 5));
  await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, museo);
  assert.notEqual(await versione(), v);
});

test("eliminato il biglietto, i suoi file restano: stesso numero, stessi byte, visibili al gruppo", async () => {
  const { dati: b } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, treno);
  const file = pdf(123), { dati: f } = await chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=treno.pdf&prenotazione=${b.id}`, file, { tipo: "application/pdf" });
  assert.equal((await chiedi(BEA, "DELETE", `/bookings/${b.id}`)).stato, 204);
  const r = (await una<{ booking_id: number | null; privato: boolean; dati: Buffer }>("SELECT booking_id, privato, dati FROM allegati WHERE id = ?", f.id))!;
  assert.deepEqual([r.booking_id, r.privato, r.dati.equals(file)], [null, false, true]);
});

test("uno scollegamento in ritardo non rende pubblico il documento già spostato", async () => {
  const { dati: b } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, treno);
  const { dati: f } = await chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=file.pdf&prenotazione=${b.id}`, pdf(), { tipo: "application/pdf" });
  const url = `/allegati/${f.id}`, scollega = { nome: "file.pdf", privato: false, dalBiglietto: b.id };
  assert.equal((await chiedi(ADA, "PATCH", url, scollega)).stato, 200);
  assert.equal((await chiedi(ADA, "PATCH", url, { nome: "riservato.pdf", privato: true })).stato, 200);
  assert.equal((await chiedi(ADA, "PATCH", url, scollega)).stato, 412);
  assert.equal((await chiedi(BEA, "PATCH", url, scollega)).stato, 404);
  assert.deepEqual(await una("SELECT nome, privato, booking_id FROM allegati WHERE id = ?", f.id), { nome: "riservato.pdf", privato: true, booking_id: null });
});

test("un collegamento in ritardo rispetta visibilità e prenotazione attuali", async () => {
  const { dati: b } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, treno);
  const { dati: f } = await chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=file.pdf`, pdf(), { tipo: "application/pdf" });
  const url = `/allegati/${f.id}`, collega = { biglietto: b.id, dalBiglietto: null, eraPrivato: false };
  assert.equal((await chiedi(ADA, "PATCH", url, { nome: "riservato.pdf", privato: true })).stato, 200);
  assert.equal((await chiedi(ADA, "PATCH", url, collega)).stato, 412);
  assert.equal((await chiedi(BEA, "PATCH", url, collega)).stato, 404);
  assert.deepEqual(await una("SELECT privato, booking_id FROM allegati WHERE id = ?", f.id), { privato: true, booking_id: null });
  assert.equal((await chiedi(ADA, "PATCH", url, { ...collega, eraPrivato: true })).stato, 200);
  const { dati: altro } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, treno);
  assert.equal((await chiedi(ADA, "PATCH", url, { ...collega, biglietto: altro.id })).stato, 412);
  assert.deepEqual(await una("SELECT privato, booking_id FROM allegati WHERE id = ?", f.id), { privato: false, booking_id: b.id });
  assert.equal((await chiedi(ADA, "PATCH", url, { biglietto: altro.id })).stato, 200);  // client precedente
});

test("Ada vede 3 file, Bea 2, chi è fuori niente; un privato non si raggiunge neanche col suo numero", async () => {
  await esegui("DELETE FROM allegati WHERE trip_id = ?", viaggio);
  const { dati: b } = await chiedi(ADA, "POST", `/trips/${viaggio}/bookings`, treno), manda = (q: string) => chiedi(ADA, "POST", `/trips/${viaggio}/allegati?${q}`, pdf(), { tipo: "application/pdf" });
  const privato = (await manda("nome=passaporto.pdf&privato=1&titolare=gruppo")).dati.id;
  await manda("nome=assicurazione.pdf");
  await manda(`nome=treno.pdf&prenotazione=${b.id}`);
  const nomi = async (chi: string) => (await chiedi(chi, "GET", `/trips/${viaggio}/allegati`)).dati.map?.((a: { nome: string }) => a.nome);
  assert.deepEqual(await nomi(ADA), ["passaporto.pdf", "assicurazione.pdf", "treno.pdf"]);
  assert.deepEqual(await nomi(BEA), ["assicurazione.pdf", "treno.pdf"]);
  assert.equal((await chiedi(FUORI, "GET", `/trips/${viaggio}/allegati`)).stato, 404);
  for (const [m, corpo] of [["GET"], ["PATCH", { nome: "mio", prima: { nome: "x" } }], ["PATCH", { biglietto: b.id }], ["DELETE"]] as [string, object?][]) {
    const r = await chiedi(BEA, m, `/allegati/${privato}`, corpo);
    assert.equal(r.stato, 404, m);
    assert.ok(!JSON.stringify(r.dati).includes("passaporto"));
  }
  assert.equal(await quante("allegati", "privato"), 1);
});

test("due file insieme con spazio per uno: uno entra, l'altro ha la spiegazione", async () => {
  await esegui("DELETE FROM allegati WHERE trip_id = ?", viaggio);
  await esegui("INSERT INTO allegati (trip_id, nome, tipo, dimensione, dati, creato_da) VALUES (?, 'grosso.pdf', 'application/pdf', ?, 'x', ?)", viaggio, SPAZIO - 150, ADA);
  const esiti = await Promise.all([1, 2].map((n) => chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=${n}.pdf`, pdf(100), { tipo: "application/pdf" })));
  assert.deepEqual(esiti.map((e) => e.stato).sort(), [201, 400]);
  assert.equal(esiti.find((e) => e.stato === 400)!.dati.error, PIENO);
  await esegui("DELETE FROM allegati WHERE trip_id = ?", viaggio);
});

test("conta il contenuto del file, non quello che dichiara", async () => {
  const manda = (dati: Buffer, tipo: string) => chiedi(ADA, "POST", `/trips/${viaggio}/allegati?nome=x`, dati, { tipo });
  assert.equal((await manda(Buffer.from("<!doctype html><script>1</script>"), "application/pdf")).stato, 400);
  assert.equal((await manda(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]), "image/png")).dati.tipo, "image/jpeg");
  assert.equal((await manda(Buffer.concat([pdf(), Buffer.alloc(MASSIMO)]), "application/pdf")).stato, 413);
});

test("l'invito scade, si sostituisce, e chi è già dentro passa comunque", async () => {
  const codice = async () => (await una("SELECT invito FROM trips WHERE id = ?", viaggio))!.invito;
  assert.ok((await una("SELECT invito_scade > now() + interval '29 days' AS ok FROM trips WHERE id = ?", viaggio))!.ok);
  await esegui("UPDATE trips SET invito_scade = now() - interval '1 minute' WHERE id = ?", viaggio);
  for (const m of ["GET", "POST"]) assert.equal((await chiedi(FUORI, m, `/inviti/${await codice()}`, m === "POST" ? {} : undefined)).stato, 410);
  assert.equal((await chiedi(BEA, "GET", `/inviti/${await codice()}`)).dati.ci_sei, true);
  const vecchio = await codice();
  const { dati } = await chiedi(ADA, "POST", `/trips/${viaggio}/nuovo-link`, {});
  assert.ok(Date.parse(dati.scade) > Date.now());
  assert.equal((await chiedi(FUORI, "GET", `/inviti/${vecchio}`)).stato, 404);
  assert.equal((await chiedi(FUORI, "GET", `/inviti/${dati.invito}`)).dati.ci_sei, false);
});

test("l'invito all'app fa creare viaggi, ma non fa entrare in quelli degli altri", async () => {
  const nuovo = { name: "Mio", start: "2027-05-01", end: "2027-05-02", code: null }, link = "/inviti/codice-dell-app";
  assert.equal((await chiedi(FUORI, "GET", link)).stato, 404);   // senza la variabile il link non esiste
  process.env.INVITO_APP = "codice-dell-app";
  try {
    assert.equal((await chiedi(FUORI, "POST", "/trips", nuovo)).stato, 403);
    assert.deepEqual((await chiedi(FUORI, "GET", link)).dati, { app: true, ci_sei: false });
    assert.equal((await chiedi(FUORI, "POST", "/trips", nuovo)).stato, 403);   // guardare l'invito non basta
    assert.deepEqual((await chiedi(FUORI, "POST", link, {})).dati, { trip_id: null });
    assert.deepEqual((await chiedi(FUORI, "GET", link)).dati, { app: true, ci_sei: true });
    assert.deepEqual((await chiedi(FUORI, "GET", "/trips")).dati, []);
    assert.equal((await chiedi(FUORI, "GET", `/trips/${viaggio}/tutto`)).stato, 404);
    const { stato, dati } = await chiedi(FUORI, "POST", "/trips", nuovo);
    assert.equal(stato, 201);
    assert.equal((await chiedi(ADA, "GET", `/trips/${dati.id}/tutto`)).stato, 404);   // e il suo non lo vede chi l'ha invitato
  } finally {
    delete process.env.INVITO_APP;
    await esegui("DELETE FROM trips WHERE creato_da = ?", FUORI);
    await esegui("UPDATE utenti SET ammesso = FALSE WHERE uid = ?", FUORI);
  }
});

test("chi esce da solo non rientra col link di prima, e porta via solo i suoi file privati", async () => {
  await chiedi(BEA, "POST", `/trips/${viaggio}/allegati?nome=mio.pdf&privato=1`, pdf(), { tipo: "application/pdf" });
  await chiedi(BEA, "POST", `/trips/${viaggio}/allegati?nome=di-tutti.pdf`, pdf(), { tipo: "application/pdf" });
  const link = (await una("SELECT invito FROM trips WHERE id = ?", viaggio))!.invito;
  assert.equal((await chiedi(BEA, "DELETE", `/members/${await membro(BEA)}`)).stato, 204);
  assert.equal((await chiedi(BEA, "POST", `/inviti/${link}`, {})).stato, 404);
  assert.deepEqual((await tutte("SELECT nome FROM allegati WHERE trip_id = ? AND creato_da = ?", viaggio, BEA)).map((a) => a.nome), ["di-tutti.pdf"]);
  assert.equal((await chiedi(BEA, "POST", `/trips/${viaggio}/activities`, museo)).stato, 404);
});

test("entrare mentre il link viene cambiato: o sei dentro, o il link non vale. Mai a metà", async () => {
  const link = (await una("SELECT invito FROM trips WHERE id = ?", viaggio))!.invito;
  const [entra] = await Promise.all([chiedi(FUORI, "POST", `/inviti/${link}`, {}), chiedi(ADA, "POST", `/trips/${viaggio}/nuovo-link`, {})]);
  assert.equal(entra.stato === 200, !!(await membro(FUORI)));
  if (await membro(FUORI)) await chiedi(ADA, "DELETE", `/members/${await membro(FUORI)}`);
});

test("uscendo si scollega solo quel telefono, e solo se è tuo", async () => {
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  const telefono = (n: number) => `telefono-finto-numero-${n}`;
  for (const n of [1, 2]) await esegui("INSERT INTO notifiche_token (token, uid) VALUES (?, ?)", telefono(n), BEA);
  assert.equal((await chiedi(ADA, "DELETE", "/me/notifiche", { token: telefono(1) })).stato, 204);
  assert.equal((await destinatari(viaggio, ADA)).length, 2);
  await chiedi(BEA, "DELETE", "/me/notifiche", { token: telefono(1) });
  assert.deepEqual((await destinatari(viaggio, ADA)).map((d) => [d.token, d.dettagli]), [[telefono(2), false]]);   // di base senza dettagli
});

test("date, importi e persone impossibili: 400 con il motivo, mai un guasto", async () => {
  const spesa = { titolo: "Cena", categoria: "cibo", data: "2027-04-07", importo: 1000, valuta: "JPY", divisione: "uguale", pagatori: [{ uid: ADA, importo: 1000 }], quote: [{ uid: ADA, valore: 1 }] };
  const casi: [string, string, object][] = [
    ["PUT", `/trips/${viaggio}`, { name: "Prova", start: "2027-04-01", end: "2028-04-01" }],            // 367 giorni
    ["POST", `/trips/${viaggio}/stops`, { city: "Osaka", start: "2027-04-31", end: "2027-04-31" }],
    ["POST", `/trips/${viaggio}/rimborsi`, { da: ADA, a: BEA, importo: 10, valuta: "EUR", data: "2027-02-31" }],
    ["POST", `/trips/${viaggio}/rimborsi`, { da: ADA, a: BEA, importo: "1e999", valuta: "EUR", data: "2027-04-07" }],
    ["POST", `/trips/${viaggio}/spese`, { ...spesa, data: "2027-02-31" }],
    ["POST", `/trips/${viaggio}/spese`, { ...spesa, importo: 1e13, pagatori: [{ uid: ADA, importo: 1e13 }] }],
    ["POST", `/trips/${viaggio}/spese`, { ...spesa, pagatori: [{ uid: ADA, importo: 500 }, { uid: ADA, importo: 500 }] }],
    ["POST", `/trips/${viaggio}/checklist`, { text: "Torcia", member_id: "uno" }],
  ];
  for (const [m, u, c] of casi) { const r = await chiedi(ADA, m, u, c); assert.equal(r.stato, 400, `${u} ${JSON.stringify(c)} → ${r.stato}`); assert.ok(r.dati.error); }
  assert.equal((await chiedi(ADA, "POST", `/trips/${viaggio}/activities`)).stato, 400);   // senza corpo
});

test("accorciare il viaggio non nasconde quello che resta fuori: si dice cosa spostare", async () => {
  await chiedi(ADA, "POST", `/trips/${viaggio}/activities`, { ...museo, date: "2027-04-29" });
  const r = await chiedi(ADA, "PUT", `/trips/${viaggio}`, { name: "Prova", start: "2027-04-01", end: "2027-04-20", prima: { end: "2027-04-30" } });
  assert.equal(r.stato, 400);
  assert.match(r.dati.error, /fuori dalle nuove date/);
});

test("account: se Google non risponde si completa dopo, e intanto non si torna a metà", async () => {
  const guasto = async () => { throw new Error("rete"); };
  let tolti = 0;
  assert.equal(await completaEliminazione(FUORI, guasto), false);
  assert.equal((await chiedi(FUORI, "GET", "/me")).stato, 410);
  assert.equal((await chiedi(FUORI, "POST", "/trips", { name: "X", start: "2027-04-01", end: "2027-04-02" })).stato, 410);
  assert.deepEqual(await una("SELECT nome, email, foto FROM utenti WHERE uid = ?", FUORI), { nome: "Utente eliminato", email: "", foto: null });
  assert.equal(await completaEliminazione(FUORI, async () => { tolti++; }), true);
  assert.equal(await completaEliminazione(FUORI, async () => { tolti++; }), true);   // ripetuta: niente di nuovo
  assert.equal(tolti, 1);
  // la risposta persa: Google l'aveva già tolto
  await esegui("UPDATE utenti SET eliminazione = 'identita' WHERE uid = ?", FUORI);
  assert.equal(await completaEliminazione(FUORI, async () => { throw Object.assign(new Error("no"), { code: "auth/user-not-found" }); }), true);
});
