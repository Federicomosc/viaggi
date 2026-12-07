/// <reference types="node" />
// Controlla in index.css che ogni colore d'accento si legga, di giorno e di notte.
// Contrasto minimo (WCAG): 4,5:1 per il testo normale, 3:1 per i numeri grandi.
// I colori dei temi li legge da index.css: se li cambi, il test controlla quelli nuovi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const ACCENTI = ["rosso", "blu", "verde", "viola", "arancio", "rosa"];

// Le variabili esadecimali della prima regola che comincia con `selettore` → { "--rosso": "#ff1e3c", ... }
function variabili(selettore: string) {
  const inizio = css.indexOf(selettore);
  assert.ok(inizio >= 0, `manca la regola ${selettore}`);
  const corpo = css.slice(css.indexOf("{", inizio) + 1, css.indexOf("}", inizio));
  return Object.fromEntries([...corpo.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
}

function luce(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrasto(a: string, b: string) {
  const [x, y] = [luce(a), luce(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const giorno = variabili(":root {");
const notte = variabili(':root[data-tema="scuro"]');

test("i testi di base si leggono, di giorno e di notte", () => {
  for (const [nome, t] of [["giorno", giorno], ["notte", notte]] as const) {
    assert.ok(contrasto(t["--nero"], t["--bianco"]) >= 4.5, `${nome}: testo`);
    assert.ok(contrasto(t["--grafite"], t["--bianco"]) >= 4.5, `${nome}: testo grigio`);
    assert.ok(contrasto(t["--grafite"], t["--fondo"]) >= 4.5, `${nome}: testo grigio sul fondo`);
    assert.ok(contrasto(t["--su-blocco"], t["--blocco"]) >= 4.5, `${nome}: testo sui blocchi`);
    assert.ok(contrasto(t["--su-blocco-tenue"], t["--blocco"]) >= 4.5, `${nome}: testo grigio sui blocchi`);
  }
});

test("i colori sono quelli dell'anteprima scelta (carta di giorno, inchiostro di notte)", () => {
  assert.equal(giorno["--fondo"], "#f3efe8");
  assert.equal(notte["--fondo"], "#141311");
  assert.equal(variabili('[data-accento="blu"]')["--rosso"], "#2f5d9e");
});

for (const accento of ACCENTI) {
  test(`l'accento ${accento} si legge di giorno e di notte`, () => {
    const v = variabili(`[data-accento="${accento}"]`);
    const almeno = (a: string, b: string, minimo: number, cosa: string) =>
      assert.ok(contrasto(a, b) >= minimo, `${accento}, ${cosa}: ${contrasto(a, b).toFixed(2)}:1`);

    almeno(v["--su-rosso"], v["--rosso"], 4.5, "testo sopra il colore");
    almeno(v["--rosso-scuro"], giorno["--bianco"], 4.5, "scritte di giorno");
    almeno(v["--rosso-scuro"], giorno["--fondo"], 4.5, "scritte di giorno sul fondo");
    almeno(v["--rosso-notte"], notte["--bianco"], 4.5, "scritte di notte");
    almeno(v["--rosso-notte"], notte["--fondo"], 4.5, "scritte di notte sul fondo");
    // Il biglietto è --blocco: scuro sia di giorno sia di notte, il numero usa il tono chiaro
    almeno(v["--rosso-notte"], giorno["--blocco"], 3, "numero sul biglietto di giorno");
    almeno(v["--rosso-notte"], notte["--blocco"], 3, "numero sul biglietto di notte");
  });
}
