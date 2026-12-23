import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { completa, confermata, creazioni, finita, incerte, segna } from "./creazione.ts";

const M = new Map<string, string>(), nega = new Set<string>();   // quello che il telefono non lascia fare
const vieta = (cosa: string) => { if (nega.has(cosa)) throw new DOMException("no", "QuotaExceededError"); };
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => { vieta("leggi"); return M.get(k) ?? null; },
  setItem: (k: string, v: string) => { vieta("scrivi"); M.set(k, v); },
  removeItem: (k: string) => { vieta("togli"); M.delete(k); },
} });
beforeEach(() => { M.clear(); nega.clear(); });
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

test("la memoria dice di no: chi scrive lo sa, e la pagina aperta ricorda lo stesso, ognuno il suo", () => {
  nega.add("scrivi");
  assert.equal(segna("dora", "c1", roma, "auto"), false);
  confermata("dora", "c1", "7");
  assert.deepEqual([creazioni("dora")[0].id, creazioni("elio"), M.size], ["7", [], 0]);
  nega.clear();
  assert.equal(segna("dora", "c2", roma, "auto"), true);   // liberato lo spazio si scrive anche quello rimasto indietro
  assert.deepEqual(JSON.parse(M.get("kippu-creazioni-dora")!).map((c: { codice: string; id?: string }) => [c.codice, c.id]), [["c1", "7"], ["c2", undefined]]);
  finita("dora", "c1");
  nega.add("togli");
  finita("dora", "c2");
  assert.deepEqual([creazioni("dora"), M.size], [[], 1]);   // aperto: non si propone più, anche se il record è ancora lì
});

test("memoria negata, record a metà, vecchio o di un orologio sbagliato: si tiene solo quello che si può usare", () => {
  nega.add("leggi");
  assert.deepEqual(creazioni("fede"), []);
  nega.clear();
  const buona = { codice: "ok", vuole: roma, design: "auto", mandati: [roma], quando: Date.now() };
  for (const scritto of ['[{"codice":"c', "{}", "null", '"ciao"']) {
    M.set("kippu-creazioni-fede", scritto);
    assert.deepEqual(creazioni("fede"), [], scritto);
  }
  const fra = (giorni: number) => ({ ...buona, codice: "x" + giorni, quando: Date.now() + giorni * 86_400_000 });
  M.set("kippu-creazioni-fede", JSON.stringify([null, 3, { codice: "a" }, { ...buona, mandati: undefined }, fra(-31), fra(31), buona]));
  assert.deepEqual(creazioni("fede").map((c) => c.codice), ["ok"]);
});
