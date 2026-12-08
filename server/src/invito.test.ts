// Test del codice d'invito: si lanciano con `npm test` (cartella server/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { nuovoCodice } from "./invito";

test("il codice d'invito ha 12 caratteri da link (lettere, numeri, - e _)", () => {
  assert.match(nuovoCodice(), /^[A-Za-z0-9_-]{12}$/);
});

test("due codici non sono mai uguali", () => {
  assert.notEqual(nuovoCodice(), nuovoCodice());
});
