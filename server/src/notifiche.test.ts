import { test } from "node:test";
import assert from "node:assert/strict";
import { promemoria, quando } from "./notifiche";

const tokyo = { id: 7, name: "Tokyo", giorni: 1, mancano: 0 };

test("il giorno prima: si parte domani", () => {
  assert.equal(promemoria(tokyo)?.titolo, "Domani si parte per Tokyo!");
});

test("tre giorni prima: solo se in valigia manca qualcosa", () => {
  assert.equal(promemoria({ ...tokyo, giorni: 3 }), null);
  assert.equal(promemoria({ ...tokyo, giorni: 3, mancano: 1 })?.corpo, "In valigia manca ancora 1 cosa.");
  assert.equal(promemoria({ ...tokyo, giorni: 3, mancano: 4 })?.link, "/trips/7/valigia");
});

test("gli altri giorni niente", () => {
  assert.equal(promemoria({ ...tokyo, giorni: 2, mancano: 4 }), null);
});

test("quando: il giorno in italiano, con l'ora se c'è", () => {
  assert.equal(quando("2027-07-17", "10:30"), "17 luglio alle 10:30");
  assert.equal(quando("2027-08-02", null), "2 agosto");
});
