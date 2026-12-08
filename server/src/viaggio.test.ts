// Test del controllo "sei nel viaggio?": quale viaggio c'entra con un indirizzo.
// Si lanciano con `npm test` (cartella server/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { viaggioDaIndirizzo } from "./viaggio";

test("gli indirizzi /trips/:id portano al viaggio :id, con o senza altro dopo", () => {
  for (const path of ["/trips/7", "/trips/7/activities", "/trips/7/nuovo-link"]) {
    assert.deepEqual(viaggioDaIndirizzo(path), { tabella: "trips", id: 7 }, path);
  }
});

test("gli indirizzi di una riga portano alla sua tabella", () => {
  for (const tabella of ["activities", "bookings", "checklist", "stops", "members"]) {
    assert.deepEqual(viaggioDaIndirizzo(`/${tabella}/5`), { tabella, id: 5 }, tabella);
  }
});

test("con la barra finale vale lo stesso (Express trova comunque la rotta)", () => {
  assert.deepEqual(viaggioDaIndirizzo("/activities/5/"), { tabella: "activities", id: 5 });
  assert.deepEqual(viaggioDaIndirizzo("/trips/7/"), { tabella: "trips", id: 7 });
});

test("maiuscole e minuscole valgono uguali (anche per Express)", () => {
  assert.deepEqual(viaggioDaIndirizzo("/Activities/5"), { tabella: "activities", id: 5 });
  assert.deepEqual(viaggioDaIndirizzo("/TRIPS/7/stops"), { tabella: "trips", id: 7 });
});

test("un id che non è un numero viene controllato lo stesso (e poi rifiutato)", () => {
  const viaggio = viaggioDaIndirizzo("/trips/abc");
  assert.equal(viaggio?.tabella, "trips");
  assert.ok(Number.isNaN(viaggio?.id));

  const attivita = viaggioDaIndirizzo("/activities/abc");
  assert.equal(attivita?.tabella, "activities");
  assert.ok(Number.isNaN(attivita?.id));
});

test("gli indirizzi senza un viaggio passano oltre", () => {
  for (const path of ["/trips", "/me", "/inviti/k3J9xQ7mPa_-", "/sconosciuta/5"]) {
    assert.equal(viaggioDaIndirizzo(path), null, path);
  }
});

test("spese e pagamenti passano dal controllo come le altre righe", () => {
  assert.deepEqual(viaggioDaIndirizzo("/spese/5"), { tabella: "spese", id: 5 });
  assert.deepEqual(viaggioDaIndirizzo("/rimborsi/3"), { tabella: "rimborsi", id: 3 });
  assert.equal(viaggioDaIndirizzo("/spese/5/altro"), null);
});

test("anche gli allegati passano dal controllo", () => {
  assert.deepEqual(viaggioDaIndirizzo("/allegati/3"), { tabella: "allegati", id: 3 });
});
