import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { completa, confermata, creazioni, finita, incerte, segna } from "./creazione.ts";

const M = new Map<string, string>();
Object.assign(globalThis, { localStorage: { getItem: (k: string) => M.get(k) ?? null, setItem: (k: string, v: string) => void M.set(k, v), removeItem: (k: string) => void M.delete(k) } });
beforeEach(() => M.clear());
const roma = { name: "Roma", start: "2027-01-01", end: "2027-01-05" };

test("incerta, creata, aperta: una per persona e per codice, e alla fine non resta niente", () => {
  segna("ada", "c1", roma, "auto");
  segna("ada", "c2", roma, "auto");   // stesso nome e stesse date: un'altra operazione
  segna("bea", "c3", roma, "auto");
  assert.deepEqual([incerte("ada").map((c) => c.codice), incerte("bea").length], [["c1", "c2"], 1]);
  confermata("ada", "c1", "9");
  assert.deepEqual([incerte("ada").map((c) => c.codice), creazioni("ada")[0].id], [["c2"], "9"]);
  finita("ada", "c1");
  finita("ada", "c2");
  assert.deepEqual([...M.keys()], ["kippu-creazioni-bea"]);
  assert.deepEqual(creazioni("bea", Date.now() + 31 * 86_400_000), []);   // scaduta
});

test("il nome corretto dopo l'invio si applica, quello cambiato da un altro resta", () => {
  segna("ada", "c", roma, "fuji");
  segna("ada", "c", { ...roma, name: "Roma!" }, "fuji");
  segna("ada", "c", { ...roma, name: "Roma bella" }, "fuji");
  const [c] = creazioni("ada");
  for (const [adesso, dopo] of [["Roma", "Roma bella"], ["Roma!", "Roma bella"], ["Roma di Bea", "Roma di Bea"]]) {
    const T = { id: "1", ...roma, name: adesso, design: "auto" };
    completa(T, c);
    assert.deepEqual([T.name, T.design], [dopo, "fuji"]);
  }
});
