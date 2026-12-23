// Due telefoni simulati: la sincronizzazione vera dell'app (client/src/lib) che gira in Node, contro il server e il database usa e getta di `npm run test:db`.
// Nessun telefono e nessun browser: quelli stanno in client/e2e/vero.spec.ts (Chrome) e nel collaudo a mano (doc/qualita/collaudo-e-rilascio.md).
// Scenari F (collaborazione) e G (telefono perso) della revisione di qualità
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, una } from "./db";
import { creaApp } from "./crea";
import { creaViaggio } from "./routes/trips";
import { daServer, type Viaggio } from "../../client/src/lib/dati";
import { ErroreServer } from "../../client/src/lib/errore";
import { Sincro, type Ripresa } from "../../client/src/lib/sincro";

const ADA = "disp-ada", BEA = "disp-bea";
let server: Server, base = "", viaggio = 0;
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da LIKE 'disp-%'"); await esegui("DELETE FROM utenti WHERE uid LIKE 'disp-%'"); };
before(async () => {
  await pulisci();
  for (const u of [ADA, BEA]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  await esegui(`INSERT INTO cambi (data, valuta, per_euro) SELECT to_char(now() + g * interval '1 day', 'YYYY-MM-DD'), v, c FROM generate_series(-1, 1) g, (VALUES ('EUR', 1), ('JPY', 160)) x (v, c) ON CONFLICT DO NOTHING`);   // se no la spesa chiede i cambi a internet
  viaggio = (await creaViaggio(ADA, { name: "Due telefoni", start: "2027-04-01", end: "2027-04-30", code: null })).id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, BEA);
  server = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: "", foto: null }; next(); }).listen(0, "127.0.0.1");
  await once(server, "listening");   // un indirizzo solo: con tutti, su macOS può rispondere un altro programma sulla stessa porta
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { server.closeAllConnections(); server.close(); await pulisci(); });

// Un telefono: la sua copia del viaggio, la sua rete. persa = il server salva, ma la risposta non arriva
async function telefono(chi: string, ripresa?: Ripresa) {
  const rete = { su: true, persa: false };
  const chiedi = async (url: string, metodo = "GET", corpo?: unknown, codice?: string) => {
    if (!rete.su) throw new ErroreServer("Senza rete", 0);
    const res = await fetch(base + url, { method: metodo, headers: { "x-chi": chi, "Content-Type": "application/json", ...(codice ? { "X-Richiesta": codice } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    const testo = await res.text(), dati = testo ? JSON.parse(testo) : null;
    if (rete.persa) throw new ErroreServer("Risposta persa", 0);
    if (!res.ok) throw new ErroreServer(dati?.error ?? "", res.status, dati?.conflitti ?? undefined, { riga: dati?.riga });
    return dati;
  };
  const leggi = async () => daServer(await chiedi(`/api/trips/${viaggio}/tutto`), chi);
  const T = ripresa?.T ?? await leggi();
  const s: Sincro = new Sincro(T, chiedi, { inAttesa: () => s.ferma(), ricarica: () => {} }, ripresa);
  return { T, s, rete, leggi, salva: async () => { Object.assign(s, { chiusa: false }); await s.salva(); } };
}
const visita = (nome: string) => ({ id: "nuova-" + nome, name: nome, date: "2027-04-07", time: "09:00", until: "", place: "Osaka", kind: "visit", via: "", reserve: "", next: "" });
type Visita = ReturnType<typeof visita>;
const visite = (T: Viaggio): Visita[] => T.activities, veduto = (T: Viaggio) => visite(T).map((a) => [a.name, a.time, a.place]);

test("F: campi diversi restano tutti e due; lo stesso campo chiede; alla fine i due telefoni vedono lo stesso", async () => {
  const ada = await telefono(ADA);
  ada.T.activities.push(visita("Museo"));
  await ada.salva();
  const bea = await telefono(BEA);
  bea.rete.su = false;                       // Bea è in metropolitana
  bea.T.activities[0].place = "Nara";
  await bea.salva();
  ada.T.activities[0].time = "11:00";
  await ada.salva();
  const riaperto = await telefono(BEA, bea.s.ripresa());   // Bea chiude l'app, la riapre e torna la rete
  await riaperto.salva();
  assert.equal(riaperto.s.inSospeso, false);
  assert.deepEqual(veduto(await ada.leggi()), [["Museo", "11:00", "Nara"]]);

  const [a, b] = [await telefono(ADA), await telefono(BEA)];
  a.T.activities[0].time = "14:00"; b.T.activities[0].time = "15:00";
  await a.salva(); await b.salva();
  const [[chiave, conflitto]] = [...b.s.conflitti];
  assert.deepEqual([conflitto.tipo, conflitto.adesso.time], ["campi", "14:00"]);
  assert.deepEqual(veduto(await a.leggi()), [["Museo", "14:00", "Nara"]]);   // niente sovrascritto in silenzio
  await b.s.risolvi(chiave, true);
  assert.deepEqual([veduto(await a.leggi()), veduto(await b.leggi())], [[["Museo", "15:00", "Nara"]], [["Museo", "15:00", "Nara"]]]);
});

// Q01: chi toglie e chi cambia. L'ordine d'arrivo non deve decidere al posto delle persone
for (const primo of ["toglie", "cambia"] as const) for (const [campo, colonna, base, altro] of [["time", "time", "10:00", "11:00"], ["place", "place", "Tokyo", "Osaka"]] as const)
  test(`F: ${campo === "time" ? "l'ora" : "il luogo"}: uno la toglie, l'altro la cambia; arriva prima chi ${primo}`, async () => {
    const semina = await telefono(ADA), nome = `Q01-${primo}-${campo}`;
    semina.T.activities.push({ ...visita(nome), [campo]: base });
    await semina.salva();
    const [a, b] = [await telefono(ADA), await telefono(BEA)], mia = (T: Viaggio) => visite(T).find((x) => x.name === nome)!;
    const nelDb = async () => (await una(`SELECT ${colonna} AS v FROM activities WHERE title = ?`, nome))!.v;
    mia(a.T)[campo] = primo === "toglie" ? "" : altro;
    mia(b.T)[campo] = primo === "toglie" ? altro : "";
    await a.salva();
    const dopoA = await nelDb();
    await b.salva();
    assert.equal(b.s.conflitti.size, 1, "si chiede");
    assert.equal([...b.s.conflitti.values()][0].adesso[colonna] ?? "", primo === "toglie" ? "" : altro);
    assert.equal(await nelDb(), dopoA, "finché non si sceglie il database non cambia");
    const riaperto = await telefono(BEA, JSON.parse(JSON.stringify(b.s.ripresa())));   // l'app si chiude e si riapre
    await riaperto.salva();
    assert.deepEqual([riaperto.s.conflitti.size, await nelDb()], [1, dopoA]);
    await riaperto.s.risolvi([...riaperto.s.conflitti.keys()][0], true);
    const voluto = primo === "toglie" ? altro : "";
    assert.deepEqual([(await nelDb()) ?? "", mia(await a.leggi())[campo], mia(await b.leggi())[campo]], [voluto, voluto, voluto]);
    await esegui("DELETE FROM activities WHERE title = ?", nome);
  });

test("F: una spesa con la risposta persa non raddoppia i saldi", async () => {
  const ada = await telefono(ADA);
  ada.T.money.push({ id: "nuova-cena", name: "Cena", cat: "Cibo", data: "2027-04-07", paid: true, value: 30, cur: "EUR", rate: 1, who: 0, parts: [0, 1] });
  ada.rete.persa = true;
  await ada.salva();
  assert.equal(ada.s.inSospeso, true);
  ada.rete.persa = false;
  const riaperto = await telefono(ADA, ada.s.ripresa());
  await riaperto.salva();
  assert.equal(riaperto.s.inSospeso, false);
  assert.equal((await una<{ n: number }>("SELECT count(*)::int AS n FROM spese WHERE trip_id = ?", viaggio))!.n, 1);
});

test("G: sul telefono nuovo c'è quello che era arrivato; quello solo sul vecchio no, e si sa quante sono", async () => {
  const vecchio = await telefono(ADA);
  vecchio.T.activities.push(visita("Arrivata"));
  await vecchio.salva();
  vecchio.rete.su = false;
  vecchio.T.activities.push(visita("Solo sul telefono"));
  await vecchio.salva();
  assert.equal(vecchio.s.quante, 1);
  const nomi = visite((await telefono(ADA)).T).map((a) => a.name);
  assert.deepEqual([nomi.includes("Arrivata"), nomi.includes("Solo sul telefono")], [true, false]);
});
