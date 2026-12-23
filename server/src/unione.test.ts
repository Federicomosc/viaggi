import { test } from "node:test";
import assert from "node:assert/strict";
import { unisci, uguali } from "./unione";

const attuale = { title: "Castello", time: "10:00", place: null, done: 1, budget: "1500.00" };

test("i campi che non ho cambiato restano come li ha lasciati l'altro", () => {
  const { riga, conflitti, cambiati } = unisci(attuale, { title: "Castello di Osaka", time: "09:00", place: "" }, { title: "Castello" });
  assert.deepEqual([riga, conflitti, cambiati], [{ title: "Castello di Osaka", time: "10:00", place: null }, {}, ["title"]]);
});
test("lo stesso campo cambiato in due modi è un conflitto; nello stesso modo no", () => {
  assert.deepEqual(unisci(attuale, { time: "11:00" }, { time: "09:00" }).conflitti, { time: "10:00" });
  assert.deepEqual(unisci(attuale, { time: "10:00" }, { time: "09:00" }).conflitti, {});
});
// Fino al 23/12/2026 un campo vuoto nel database non faceva mai domande: chi aveva tolto l'ora la vedeva tornare senza saperlo.
// Il requisito adesso: vuoto è uno stato del dato, e conta chi parte da che cosa, non chi arriva prima
test("togliere e cambiare lo stesso campo è un conflitto, in tutti e due gli ordini", () => {
  for (const [campo, prima, altro] of [["time", "10:00", "11:00"], ["place", "Tokyo", "Osaka"]]) for (const vuoto of [null, ""]) {
    assert.deepEqual(unisci({ [campo]: vuoto }, { [campo]: altro }, { [campo]: prima }).conflitti, { [campo]: vuoto }, `${campo}: tolto, poi cambiato`);
    assert.deepEqual(unisci({ [campo]: altro }, { [campo]: "" }, { [campo]: prima }).conflitti, { [campo]: altro }, `${campo}: cambiato, poi tolto`);
  }
  assert.deepEqual(unisci({ done: 0 }, { done: true }, { done: false }).conflitti, {});           // 0 e false sono valori, e qui sono lo stesso
  assert.deepEqual(unisci({ budget: 0 }, { budget: 100 }, { budget: 50 }).conflitti, { budget: 0 });
});
test("nessuna domanda se lo stesso esito, se il campo è come prima, o se i campi sono diversi", () => {
  assert.deepEqual(unisci({ time: null }, { time: "" }, { time: "10:00" }).conflitti, {});         // l'hanno tolta tutti e due
  assert.deepEqual(unisci({ time: null }, { time: "11:00" }, { time: "" }).conflitti, {});         // era vuota, l'ho scritta io
  assert.deepEqual(unisci({ time: null, place: "Osaka" }, { time: "10:00", place: "Nara" }, { place: "Osaka" }), { riga: { time: null, place: "Nara" }, conflitti: {}, cambiati: ["place"] });
  assert.deepEqual(unisci({ lat: null }, { lat: 1 }, { lat: 2 }).conflitti, {});                   // segue il luogo: la domanda la fa lui
});
test("una riga scritta da una versione vecchia: il campo vuoto che l'app riempie da sola non è la modifica di qualcuno", () => {
  const treno = { type: "treno", date: "2027-07-10", end_date: null, depart_time: "22:00", arrive_time: "07:00", origin: "Osaka", origin_city: null, destination: "Kyoto", destination_city: null };
  const visto = { end_date: "2027-07-11", origin_city: "Osaka", destination_city: "Kyoto" };       // come lo mostra client/src/lib/dati.ts
  assert.deepEqual(unisci(treno, { ...treno, ...visto, origin_city: "Kobe" }, visto, "bookings").conflitti, {});
  assert.deepEqual(unisci({ ...treno, date: "2027-07-12" }, { ...treno, ...visto, end_date: "2027-07-15" }, visto, "bookings").conflitti, { end_date: "2027-07-13" });
  assert.deepEqual(unisci({ category: null }, { category: "cibo" }, { category: "altro" }, "activities").conflitti, {});
  assert.deepEqual(unisci({ titolare: null }, { titolare: "ada" }, { titolare: "gruppo" }, "allegati").conflitti, {});
});
test("forme diverse dello stesso valore sono uguali", () => {
  assert.ok(uguali("", null) && uguali(1, true) && uguali("1500.00", 1500) && !uguali("007", "7") && !uguali(0, null));
  assert.ok(uguali([{ uid: "b", importo: "2.00" }, { uid: "a", importo: 1 }], [{ uid: "a", importo: 1 }, { uid: "b", importo: 2 }]));
});
