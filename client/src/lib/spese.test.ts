/// <reference types="node" />
// Test dei conti delle spese: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { chiDeveAChi, contiAperti, converti, inVista, partiDi, perGiorno, saldi, soldi } from "./spese.ts";
import type { Spesa } from "./types.ts";

const spesa = (x: Partial<Spesa>): Spesa => ({
  id: 1, trip_id: 1, titolo: "Cena", categoria: "cibo", data: "2027-04-12", importo: 90, valuta: "EUR",
  divisione: "uguale", cambio_del: "2027-04-12", creata_da: "a",
  pagatori: [{ uid: "a", importo: 90 }],
  quote: [{ uid: "a", valore: 1, importo: 30 }, { uid: "b", valore: 1, importo: 30 }, { uid: "c", valore: 1, importo: 30 }],
  ...x,
});

test("saldi e debiti restano nella loro valuta", () => {
  const yen = spesa({ valuta: "JPY", importo: 3000, pagatori: [{ uid: "b", importo: 3000 }], quote: [{ uid: "a", valore: 1, importo: 1500 }, { uid: "b", valore: 1, importo: 1500 }] });
  const s = saldi([spesa({}), yen], []);
  assert.equal(s.get("EUR")!.get("a"), 60);
  assert.equal(s.get("JPY")!.get("a"), -1500);
  assert.deepEqual(chiDeveAChi(s), [
    { da: "b", a: "a", importo: 30, valuta: "EUR" },
    { da: "c", a: "a", importo: 30, valuta: "EUR" },
    { da: "a", a: "b", importo: 1500, valuta: "JPY" },
  ]);
});

test("un pagamento chiude il debito", () => {
  const s = saldi([spesa({})], [{ id: 1, trip_id: 1, da: "b", a: "a", importo: 30, valuta: "EUR", data: "2027-04-13", creato_da: "b" }]);
  assert.deepEqual(chiDeveAChi(s), [{ da: "c", a: "a", importo: 30, valuta: "EUR" }]);
});

test("i resti sotto mezzo centesimo non sono debiti", () => {
  assert.deepEqual(chiDeveAChi(new Map([["EUR", new Map([["a", 0.004], ["b", -0.004]])]])), []);
});

test("converte col cambio del giorno della spesa, o di oggi se manca", () => {
  const cambi = { "2027-04-12": { EUR: 1, JPY: 160 }, oggi: { EUR: 1, JPY: 150 } };
  assert.equal(inVista(spesa({ valuta: "JPY", importo: 1600 }), "EUR", cambi), 10);
  assert.equal(inVista(spesa({ valuta: "JPY", importo: 1500, cambio_del: "1999-01-01" }), "EUR", cambi), 10);
  assert.ok(Number.isNaN(converti(1, "USD", "EUR", { EUR: 1 })));
});

test("giorno per giorno, con prima di partire e dopo il ritorno a parte", () => {
  const g = perGiorno([spesa({ data: "2027-03-01" }), spesa({ data: "2027-04-12" }), spesa({ data: "2027-05-01" })], "EUR", { "2027-04-12": { EUR: 1 } }, ["2027-04-12", "2027-04-13"]);
  assert.deepEqual(g, { colonne: [{ g: "2027-04-12", x: 90 }, { g: "2027-04-13", x: 0 }], prima: 90, dopo: 90 });
});

test("le parti come le fa il server", () => {
  const tre = [{ uid: "a", valore: 1 }, { uid: "b", valore: 1 }, { uid: "c", valore: 1 }];
  assert.deepEqual(partiDi(100, "EUR", "uguale", tre).map((p) => p.importo), [33.34, 33.33, 33.33]);
  assert.deepEqual(partiDi(1000, "JPY", "uguale", tre).map((p) => p.importo), [334, 333, 333]);
  assert.deepEqual(partiDi(200, "EUR", "percentuali", [{ uid: "a", valore: 25 }, { uid: "b", valore: 75 }, { uid: "c", valore: 0 }]).map((p) => p.importo), [50, 150]);
});

test("le cifre", () => {
  assert.equal(soldi(1234.5, "EUR"), "1.234,50\u00a0€");
  assert.equal(soldi(14200, "JPY"), "14.200\u00a0¥");
  assert.equal(soldi(1234.5, "EUR", true), "1.235\u00a0€");
});

test("i conti aperti di chi sta per uscire", () => {
  const dati = { spese: [spesa({})], rimborsi: [] };
  assert.equal(contiAperti(dati, "b"), "deve dare 30,00 €");
  assert.equal(contiAperti({ spese: [], rimborsi: [] }, "b"), "");
});
