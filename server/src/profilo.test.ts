// Test del profilo: si lanciano con `npm test` (cartella server/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { nomeDaGoogle, controllaProfilo } from "./profilo";

test("nome e cognome dal nome Google", () => {
  assert.deepEqual(nomeDaGoogle("Federico Mosca", "f@x.it"), { nome: "Federico", cognome: "Mosca" });
});

test("con tre parole il primo è il nome, il resto il cognome", () => {
  assert.deepEqual(nomeDaGoogle("Anna Maria Rossi", "a@x.it"), { nome: "Anna", cognome: "Maria Rossi" });
});

test("senza nome Google usa la parte dell'email prima della @", () => {
  assert.deepEqual(nomeDaGoogle(undefined, "mario.rossi@gmail.com"), { nome: "mario.rossi", cognome: "" });
});

const valido = { nome: "Federico", cognome: "Mosca", parto_da: "Milano · MXP", accento: "blu", tema: "scuro", sfondo: "onde" };

test("un profilo valido passa", () => {
  assert.equal(controllaProfilo(valido), null);
});

test("il nome è obbligatorio", () => {
  assert.equal(controllaProfilo({ ...valido, nome: "  " }), "Scrivi il tuo nome");
});

test("nome, cognome e città al massimo 40 caratteri", () => {
  const errore = "Nome, cognome e città: al massimo 40 caratteri";
  assert.equal(controllaProfilo({ ...valido, nome: "x".repeat(41) }), errore);
  assert.equal(controllaProfilo({ ...valido, cognome: "x".repeat(41) }), errore);
  assert.equal(controllaProfilo({ ...valido, parto_da: "x".repeat(41) }), errore);
});

test("accento, tema e sfondo solo tra quelli ammessi", () => {
  assert.equal(controllaProfilo({ ...valido, accento: "giallo" }), "Colore non valido");
  assert.equal(controllaProfilo({ ...valido, tema: "seppia" }), "Tema non valido");
  assert.equal(controllaProfilo({ ...valido, sfondo: "stelle" }), "Sfondo non valido");
});
