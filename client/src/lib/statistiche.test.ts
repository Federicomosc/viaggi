/// <reference types="node" />
// Test dei numeri della pagina Account: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { statistiche, testoStatistiche } from "./statistiche.ts";
import type { Trip } from "./types.ts";

const viaggio = (start: string, end: string): Trip => ({ id: 1, name: "x", start, end, code: null, invito: "", creato_da: "" });

test("conta solo i viaggi finiti e somma i loro giorni", () => {
  const trips = [viaggio("2026-05-01", "2026-05-03"), viaggio("2026-08-10", "2026-08-14"), viaggio("2027-05-14", "2027-05-20")];
  assert.deepEqual(statistiche(trips, "2026-12-07"), { viaggi: 2, giorni: 8 });
});

test("un viaggio che finisce oggi è ancora in corso: non conta", () => {
  assert.deepEqual(statistiche([viaggio("2026-12-01", "2026-12-07")], "2026-12-07"), { viaggi: 0, giorni: 0 });
});

test("il testo dei numeri, al singolare e al plurale", () => {
  assert.equal(testoStatistiche({ viaggi: 0, giorni: 0 }), "Nessun viaggio ancora");
  assert.equal(testoStatistiche({ viaggi: 1, giorni: 1 }), "1 viaggio · 1 giorno in giro");
  assert.equal(testoStatistiche({ viaggi: 4, giorni: 23 }), "4 viaggi · 23 giorni in giro");
});
