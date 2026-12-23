import { test } from "node:test";
import assert from "node:assert/strict";
import { unisci, uguali } from "./unione";

const attuale = { title: "Castello", time: "10:00", place: null, done: 1, budget: "1500.00" };

test("i campi che non ho cambiato restano come li ha lasciati l'altro", () => {
  const { riga, conflitti, cambiati } = unisci(attuale, { title: "Castello di Osaka", time: "09:00", place: "" }, { title: "Castello" });
  assert.deepEqual([riga, conflitti, cambiati], [{ title: "Castello di Osaka", time: "10:00", place: null }, {}, ["title"]]);
});
test("lo stesso campo cambiato in due modi è un conflitto; nello stesso modo no", () => {
  assert.deepEqual(unisci(attuale, { time: "11:00" }, { time: "09:00" }).conflitti, { time: "10:00" });
  assert.deepEqual(unisci(attuale, { time: "10:00" }, { time: "09:00" }).conflitti, {});
});
test("una riga vecchia con un campo vuoto non fa domande", () => {
  assert.deepEqual(unisci(attuale, { place: "Osaka" }, { place: "Tokyo" }).conflitti, {});
});
test("forme diverse dello stesso valore sono uguali", () => {
  assert.ok(uguali("", null) && uguali(1, true) && uguali("1500.00", 1500) && !uguali("007", "7") && !uguali(0, null));
  assert.ok(uguali([{ uid: "b", importo: "2.00" }, { uid: "a", importo: 1 }], [{ uid: "a", importo: 1 }, { uid: "b", importo: 2 }]));
});
