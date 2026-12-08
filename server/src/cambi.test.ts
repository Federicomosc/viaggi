// Test dei cambi (la parte senza database): `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { indirizziCambi, leggiCambi } from "./cambi";

test("l'indirizzo del giorno, o 'latest' per un giorno futuro", () => {
  assert.match(indirizziCambi("2027-04-12", "2027-05-01")[0], /@2027-04-12\//);
  assert.match(indirizziCambi("2027-04-12", "2027-05-01")[1], /\/\/2027-04-12\.currency-api/);
  assert.ok(indirizziCambi("2027-04-12", "2027-04-01").every((u) => u.includes("latest")));
});

test("dalla risposta del servizio tiene solo le nostre valute", () => {
  assert.deepEqual(leggiCambi({ date: "2027-04-12", eur: { jpy: 184.2, usd: 1.17, btc: 0.00001 } }), {
    giorno: "2027-04-12",
    cambi: { EUR: 1, JPY: 184.2, USD: 1.17 },
  });
  assert.equal(leggiCambi({}), null);
});
