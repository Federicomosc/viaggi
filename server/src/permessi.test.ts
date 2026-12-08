// Test di chi può togliere chi da un viaggio: si lanciano con `npm test` (cartella server/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { puoTogliere } from "./permessi";

test("il creatore non può uscire: può solo eliminare il viaggio", () => {
  assert.equal(puoTogliere({ seiCreatore: true, togliTe: true }), "Il creatore può solo eliminare il viaggio");
});

test("chi non ha creato il viaggio non può togliere un altro", () => {
  assert.equal(puoTogliere({ seiCreatore: false, togliTe: false }), "Solo chi ha creato il viaggio può togliere qualcuno");
});

test("chiunque altro può uscire da solo", () => {
  assert.equal(puoTogliere({ seiCreatore: false, togliTe: true }), null);
});

test("il creatore può togliere un altro", () => {
  assert.equal(puoTogliere({ seiCreatore: true, togliTe: false }), null);
});
