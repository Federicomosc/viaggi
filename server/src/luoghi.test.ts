// Test di cosa si cerca sulla mappa (la parte senza database): `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { ricerche } from "./luoghi";

test("prima nome, zona e città insieme, poi solo la zona con la città", () => {
  assert.deepEqual(ricerche("Hotel Gracery", "Shinjuku", "Tokyo"), ["Hotel Gracery, Shinjuku, Tokyo", "Shinjuku, Tokyo"]);
});

test("senza zona né città resta solo il nome; i vuoti si saltano", () => {
  assert.deepEqual(ricerche("Kyoto", null, null), ["Kyoto"]);
  assert.deepEqual(ricerche(null, " ", "Tokyo"), []);
});

test("lo stesso testo non si cerca due volte", () => {
  assert.deepEqual(ricerche("Shinjuku", null, "Tokyo"), ["Shinjuku, Tokyo"]);
  assert.deepEqual(ricerche(null, "Shinjuku", "Tokyo"), ["Shinjuku, Tokyo"]);
});
