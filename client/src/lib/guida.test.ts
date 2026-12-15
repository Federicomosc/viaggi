/// <reference types="node" />
// Test della guida delle città: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { dividi, soloFoto } from "./guida.ts";

test("dividi: introduzione, capitoli e titoletti", () => {
  const testo = "Kyoto è una città.\n\n== Da sapere ==\nUn po' di storia.\n\n=== Quando andare ===\nIn primavera.\n== Cosa vedere ==\nTempli.";
  assert.deepEqual(dividi(testo), {
    intro: ["Kyoto è una città."],
    sezioni: [
      { titolo: "Da sapere", blocchi: [{ testo: "Un po' di storia." }, { titolo: "Quando andare" }, { testo: "In primavera." }] },
      { titolo: "Cosa vedere", blocchi: [{ testo: "Templi." }] },
    ],
  });
});

test("dividi: via i capitoli vuoti e quelli che non servono a chi viaggia", () => {
  const testo = "Intro.\n== Note ==\nNota 1.\n== Vuoto ==\n=== Solo un titoletto ===\n== Storia ==\nC'era una volta.";
  assert.deepEqual(dividi(testo).sezioni.map((s) => s.titolo), ["Storia"]);
});

test("soloFoto: niente cartine, loghi, disegni o foto troppo piccole", () => {
  const f = (title: string, width = 1200, height = 800) => ({ title, imageinfo: [{ thumburl: `u/${title}`, width, height }] });
  assert.deepEqual(soloFoto([
    f("File:Kiyomizu.jpg"), f("File:Kyoto map.png"), f("File:Commons-logo.svg"), f("File:3-4 star.svg", 151, 140),
    f("File:Piccola.jpg", 300, 200), f("File:Striscia.jpg", 3000, 500), f("File:Torii.JPG", 900, 1200),
  ]), ["u/File:Kiyomizu.jpg", "u/File:Torii.JPG"]);
});
