/// <reference types="node" />
// Controlla in index.css che ogni colore d'accento si legga, in tutti e due i temi.
// Contrasto minimo (WCAG): 4,5:1 per il testo normale, 3:1 per i numeri grandi.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../index.css", import.meta.url), "utf8");
const ACCENTI = ["rosso", "blu", "verde", "viola", "arancio", "rosa"];

// Le variabili della regola [data-accento="nome"] → { "--rosso": "#ff1e3c", ... }
function variabili(accento: string) {
  const regola = css.match(new RegExp(`\\[data-accento="${accento}"\\][^{]*\\{([^}]*)\\}`));
  assert.ok(regola, `manca la regola [data-accento="${accento}"]`);
  return Object.fromEntries([...regola[1].matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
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

for (const accento of ACCENTI) {
  test(`l'accento ${accento} si legge in tutti e due i temi`, () => {
    const v = variabili(accento);
    const almeno = (a: string, b: string, minimo: number, cosa: string) =>
      assert.ok(contrasto(a, b) >= minimo, `${accento}, ${cosa}: ${contrasto(a, b).toFixed(2)}:1`);

    almeno(v["--su-rosso"], v["--rosso"], 4.5, "testo sul riempimento");
    almeno(v["--rosso-scuro"], "#ffffff", 4.5, "scritte su bianco");
    almeno(v["--rosso-scuro"], "#f2f2f2", 4.5, "scritte sul fondo grigio");
    almeno(v["--rosso-notte"], "#161616", 4.5, "scritte nel tema scuro");
    almeno(v["--rosso"], "#000000", 3, "numero grande sul biglietto nero");
  });
}
