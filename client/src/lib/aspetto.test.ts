/// <reference types="node" />
// Test dell'aspetto: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { leggiAspetto, PREDEFINITO } from "./aspetto.ts";

test("senza copia salvata usa l'aspetto predefinito", () => {
  assert.deepEqual(leggiAspetto(null), { accento: "rosso", tema: "auto", sfondo: "nessuno" });
  assert.deepEqual(PREDEFINITO, { accento: "rosso", tema: "auto", sfondo: "nessuno" });
});

test("legge la copia salvata", () => {
  const salvato = JSON.stringify({ accento: "blu", tema: "scuro", sfondo: "onde" });
  assert.deepEqual(leggiAspetto(salvato), { accento: "blu", tema: "scuro", sfondo: "onde" });
});

test("una copia rovinata non blocca l'app: torna al predefinito", () => {
  assert.deepEqual(leggiAspetto("{non è json"), PREDEFINITO);
});

test("un valore sconosciuto torna al predefinito solo per quel campo", () => {
  const salvato = JSON.stringify({ accento: "giallo", tema: "scuro", sfondo: "stelle" });
  assert.deepEqual(leggiAspetto(salvato), { accento: "rosso", tema: "scuro", sfondo: "nessuno" });
});
