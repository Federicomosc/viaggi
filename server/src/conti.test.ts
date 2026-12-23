// Test dei conti di una spesa: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { controllaSpesa, partiDi, type DatiSpesa } from "./conti";

const tre = [{ uid: "a", valore: 1 }, { uid: "b", valore: 1 }, { uid: "c", valore: 1 }];
const importi = (p: { importo: number }[]) => p.map((x) => x.importo);

test("in parti uguali, i centesimi tornano sempre", () => {
  assert.deepEqual(importi(partiDi({ importo: 90, valuta: "EUR", divisione: "uguale", quote: tre })), [30, 30, 30]);
  assert.deepEqual(importi(partiDi({ importo: 100, valuta: "EUR", divisione: "uguale", quote: tre })), [33.34, 33.33, 33.33]);
  assert.deepEqual(importi(partiDi({ importo: 10, valuta: "EUR", divisione: "uguale", quote: tre })), [3.34, 3.33, 3.33]);
  assert.deepEqual(importi(partiDi({ importo: 1000, valuta: "JPY", divisione: "uguale", quote: tre })), [334, 333, 333]);
});

test("percentuali, quote e importi", () => {
  const perc = partiDi({ importo: 10, valuta: "EUR", divisione: "percentuali", quote: [{ uid: "a", valore: 33 }, { uid: "b", valore: 33 }, { uid: "c", valore: 34 }] });
  assert.equal(Math.round(importi(perc).reduce((t, x) => t + x, 0) * 100), 1000);
  assert.deepEqual(importi(partiDi({ importo: 90, valuta: "EUR", divisione: "quote", quote: [{ uid: "a", valore: 2 }, { uid: "b", valore: 1 }] })), [60, 30]);
  assert.deepEqual(importi(partiDi({ importo: 90, valuta: "EUR", divisione: "importi", quote: [{ uid: "a", valore: 50 }, { uid: "b", valore: 40 }] })), [50, 40]);
});

test("chi ha valore 0 non c'entra", () => {
  const p = partiDi({ importo: 90, valuta: "EUR", divisione: "uguale", quote: [{ uid: "a", valore: 1 }, { uid: "b", valore: 0 }] });
  assert.deepEqual(p, [{ uid: "a", importo: 90 }]);
});

test("i controlli, uno per uno", () => {
  const buona: DatiSpesa = { titolo: "Cena", categoria: "cibo", data: "2027-04-12", importo: 90, valuta: "EUR", divisione: "uguale", pagatori: [{ uid: "a", importo: 90 }], quote: tre };
  const amici = new Set(["a", "b", "c"]);
  const prova = (cambia: Partial<DatiSpesa>) => controllaSpesa({ ...buona, ...cambia }, amici);
  assert.equal(prova({}), null);
  assert.equal(prova({ importo: 0 }), "Scrivi quanto hai speso");
  assert.equal(prova({ valuta: "XXX" }), "Valuta non valida");
  assert.equal(prova({ valuta: "constructor" }), "Valuta non valida");   // parola di JavaScript, non una valuta
  assert.equal(prova({ categoria: "boh" }), "Categoria non valida");
  assert.equal(prova({ data: "12/04/2027" }), "Giorno non valido");
  assert.equal(prova({ pagatori: [{ uid: "a", importo: 50 }, { uid: "b", importo: 30 }] }), "Chi ha pagato deve fare il totale");
  assert.equal(prova({ quote: [] }), "Scegli almeno una persona");
  assert.equal(prova({ divisione: "importi", quote: [{ uid: "a", valore: 40 }, { uid: "b", valore: 40 }] }), "Gli importi devono fare il totale: manca 10 EUR");
  assert.equal(prova({ divisione: "percentuali", quote: [{ uid: "a", valore: 50 }, { uid: "b", valore: 40 }] }), "Le percentuali devono fare 100: manca 10%");
  assert.equal(prova({ divisione: "percentuali", quote: [{ uid: "a", valore: 50 }, { uid: "b", valore: 45 }] }), "Le percentuali devono fare 100: manca 5%");
  assert.equal(prova({ data: "2027-02-31" }), "Giorno non valido");
  assert.equal(prova({ importo: Infinity, pagatori: [{ uid: "a", importo: Infinity }] }), "L'importo è troppo grande");
  assert.equal(prova({ quote: [tre[0], tre[0]] }), "La stessa persona compare due volte");
  assert.equal(prova({ quote: [...tre, { uid: "z", valore: 1 }] }), "Questa persona non è nel viaggio");
  assert.equal(prova({ pagatori: [{ uid: "z", importo: 90 }] }), "Questa persona non è nel viaggio");
});
