/// <reference types="node" />
// Test dei due piani di un viaggio, con un server finto che tiene le righe. `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daServer } from "./dati.ts";
import { aperti, archivia, cose, creaPiani, eliminaPiano, mostraPiano, riprendi, separa } from "./piani.ts";
import { ErroreServer } from "./errore.ts";
import { Sincro } from "./sincro.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
function prova() {
  let n = 100;
  const rete = { restano: Infinity };
  const db: any = {
    trip: { id: 7, name: "G", start: "2027-07-15", end: "2027-08-01" }, members: [{ id: 1, uid: "io", name: "Ada" }],
    stops: [{ id: 1, city: "Nagoya", start: "2027-07-24", end: "2027-07-25" }, { id: 2, city: "Shimoda", start: "2027-07-27", end: "2027-07-28" }],
    bookings: [{ id: 3, type: "hotel", title: "ibis", date: "2027-07-24", end_date: "2027-07-25", prenotato: true }, { id: 4, type: "hotel", title: "Fuji", date: "2027-07-25", end_date: "2027-07-27", prenotato: false }],
    activities: [{ id: 5, title: "Castello", date: "2027-07-24", category: "visita" }], checklist: [], idee: [], segni: [],
    allegati: [{ id: 9, booking_id: 3, nome: "ibis.pdf", tipo: "application/pdf", dimensione: 1, creato_da: "io", privato: false }],
    spese: { persone: [], cambi: {}, rimborsi: [], spese: [] },
  };
  const apri = (piano: string) => { const T = daServer(structuredClone(db), "io"); mostraPiano(T, piano); return T; };
  const chiedi = async (url: string, metodo = "GET", corpo: any = {}) => {
    if (rete.restano-- <= 0) throw new ErroreServer("giù", 0);
    const [, tabella, id] = url.match(/^\/api\/(?:trips\/7\/)?(\w+)(?:\/(\w+))?$/)!;
    if (tabella === "segni") {
      db.segni = db.segni.filter((s: any) => s.tipo !== corpo.tipo || s.chiave !== corpo.chiave);
      if (corpo.valore !== null) db.segni.push(corpo);
    } else if (metodo === "POST") { db[tabella].push({ ...corpo, id: ++n }); return { id: n }; }
    else if (metodo === "DELETE") db[tabella] = db[tabella].filter((r: any) => r.id !== Number(id));
    else if (tabella === "allegati") Object.assign(db.allegati.find((r: any) => r.id === Number(id)), { booking_id: corpo.biglietto ?? null });
    else Object.assign(db[tabella].find((r: any) => r.id === Number(id)), corpo);
  };
  const T = apri("a"), s = new Sincro(T, chiedi, { ricarica: () => assert.fail("rifiutata"), inAttesa: () => { if (rete.restano > 0) assert.fail("offline"); } });
  const salva = async () => { separa(T); await s.salva(); assert.equal(s.inSospeso, false); };
  return { T, db, apri, salva, rete, s };
}
const vede = (T: any) => [T.stops.map((x: any) => `${x.city} ${x.start.slice(8)}-${x.end.slice(8)}`), T.books.map((b: any) => b.name + (b.code ? ` ${b.code}` : "")), T.activities.map((a: any) => a.name)];

test("i cambi restano nel loro piano, anche dopo aver ricaricato", async () => {
  const { T, db, apri, salva } = prova(), prima = vede(T);
  creaPiani(T, { a: "Con Nagoya", b: "Più mare" });
  await salva();
  assert.equal(db.segni.length, 2);   // solo i nomi: finché sono uguali niente è doppio
  T.stops = T.stops.filter((s: any) => s.city !== "Nagoya");
  T.books = T.books.filter((b: any) => b.name !== "ibis");
  T.stops[0].start = "2027-07-26";
  T.activities.push({ id: "tmp", name: "Mare", date: "2027-07-27", time: "", until: "", kind: "other", via: "", reserve: "" });
  await salva();
  const b = [["Shimoda 26-28"], ["Fuji"], ["Castello", "Mare"]];
  assert.deepEqual(vede(T), b);
  assert.deepEqual(vede(apri("b")), b);
  assert.deepEqual(vede(apri("a")), prima);
  assert.equal(apri("a").books[0].files.length, 1);
  mostraPiano(T, "a");
  assert.deepEqual(vede(T), prima);
});

test("una prenotazione già fatta si modifica nei due piani insieme, una da fare no", async () => {
  const { T, apri, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  await salva();
  T.books[0].code = "X1";
  T.books[1].code = "X2";
  await salva();
  assert.deepEqual([vede(apri("a"))[1], vede(apri("b"))[1]], [["ibis X1", "Fuji"], ["ibis X1", "Fuji X2"]]);
});

test("tolta e rimessa con Annulla: torna in comune", async () => {
  const { T, db, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  await salva();
  const [via] = T.books.splice(0, 1);
  await salva();
  assert.equal(db.segni.length, 3);
  T.books.push(via);
  await salva();
  assert.equal(db.segni.length, 2);
  assert.equal(db.bookings.length, 2);
});

test("un piano in archivio non si vede, tiene la sua versione, e torna com'era", async () => {
  const { T, db, apri, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  T.stops = T.stops.filter((s: any) => s.city !== "Nagoya");
  T.activities.push({ id: "tmp", name: "Mare", date: "2027-07-27", time: "", until: "", kind: "other", via: "", reserve: "" });
  await salva();
  const a = vede(apri("a")), b = vede(apri("b"));
  mostraPiano(T, "a");
  archivia(T, "b");
  await salva();
  assert.deepEqual([aperti(apri("b")), apri("b").piano], [["a"], "a"]);   // chi lo stava guardando passa a quello aperto
  T.activities[0].name = "Castello di sera";
  T.books[0].code = "X9";                       // già prenotato: vale anche per chi è in archivio
  await salva();
  assert.deepEqual(cose(apri("a"), "b").activities.map((x: any) => x.name).sort(), ["Castello", "Mare"]);
  riprendi(T, "b");
  await salva();
  assert.deepEqual(vede(apri("b")), [b[0], ["ibis X9", "Fuji"], b[2]]);
  assert.deepEqual(vede(apri("a")), [a[0], ["ibis X9", "Fuji"], ["Castello di sera"]]);
  assert.equal(db.segni.some((s: any) => s.chiave.startsWith("archivio")), false);
});

test("con un piano in archivio se ne crea un altro, e si elimina quello di partenza", async () => {
  const { T, apri, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  T.activities.push({ id: "tmp", name: "Mare", date: "2027-07-27", time: "", until: "", kind: "other", via: "", reserve: "" });
  await salva();
  archivia(T, "a");
  creaPiani(T, { ...T.piani, c: "C" });
  await salva();
  const c = vede(apri("c"));
  assert.deepEqual([aperti(T), T.piano], [["b", "c"], "c"]);
  eliminaPiano(T, "a");
  await salva();
  assert.deepEqual([Object.keys(apri("b").piani), vede(apri("b")), vede(apri("c"))], [["b", "c"], c, c]);
});

test("eliminato l'altro piano, i suoi file restano", async () => {
  const { T, db, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  T.books.splice(0, 1);
  T.stops[1].end = "2027-07-29";
  await salva();
  eliminaPiano(T, "a");
  await salva();
  assert.deepEqual([db.segni, db.bookings.map((b: any) => b.title), db.stops.map((s: any) => s.end)], [[], ["Fuji"], ["2027-07-25", "2027-07-29"]]);
  assert.deepEqual(db.allegati.map((a: any) => a.booking_id), [null]);
});

test("il terzo piano parte da quello che guardi e non tocca gli altri", async () => {
  const { T, apri, salva } = prova();
  creaPiani(T, { a: "A", b: "B" });
  T.stops = T.stops.filter((s: any) => s.city !== "Nagoya");
  T.activities.push({ id: "tmp", name: "Mare", date: "2027-07-27", time: "", until: "", kind: "other", via: "", reserve: "" });
  await salva();
  const a = vede(apri("a")), b = vede(apri("b"));
  creaPiani(T, { ...T.piani, c: "C" });
  await salva();
  assert.deepEqual(["a", "b", "c"].map((p) => vede(apri(p))), [a, b, b]);
  T.stops[0].start = "2027-07-26";                                    // in tutti e tre
  T.activities.find((x: any) => x.name === "Mare").name = "Scogli";   // solo in b e c
  const [via] = T.books.splice(1, 1);
  await salva();
  const c = [["Shimoda 26-28"], ["ibis"], ["Castello", "Scogli"]];
  assert.deepEqual(["a", "b", "c"].map((p) => vede(apri(p))), [a, b, c]);
  T.books.push(via);
  await salva();
  assert.equal(via.piano, undefined);
  mostraPiano(T, "b");
  T.activities = [];
  await salva();
  assert.deepEqual(["a", "c"].map((p) => vede(apri(p))), [a, [c[0], ["ibis", "Fuji"], c[2]]]);
});

test("se il salvataggio si ferma a metà, l'altro piano non perde e non cambia niente", async () => {
  for (let dopo = 0; dopo < 12; dopo++) {
    const { T, apri, salva, rete, s } = prova(), prima = vede(T);
    creaPiani(T, { a: "A", b: "B" });
    await salva();
    T.stops[1].start = "2027-07-26";
    T.activities[0].name = "Scogli";
    T.activities.push({ id: "tmp", name: "Mare", date: "2027-07-27", time: "", until: "", kind: "other", via: "", reserve: "" });
    rete.restano = dopo;
    separa(T);
    await s.salva();
    const a = vede(apri("a"));
    // finché non riprende, una cosa può essere doppia e una nuova può vedersi anche qui: mai una persa o cambiata
    prima.forEach((l: string[], i: number) => assert.ok(l.every((x) => a[i].includes(x)), `dopo ${dopo}: ${JSON.stringify(a)}`));
    assert.ok(new Set(a.flat()).size <= prima.flat().length + 1, `dopo ${dopo}: ${JSON.stringify(a)}`);
    rete.restano = Infinity;
    await s.salva();
    assert.deepEqual([vede(apri("a")), vede(apri("b"))], [prima, vede(T)]);
  }
});
