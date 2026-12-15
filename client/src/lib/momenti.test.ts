/// <reference types="node" />
// Test del "prossimo" della Panoramica: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daVenire, momenti } from "./momenti.ts";
import type { Booking } from "./types.ts";

const p = (id: number, type: Booking["type"], date: string, depart_time: string | null, end_date: string | null = null, arrive_time: string | null = null) =>
  ({ id, type, date, depart_time, end_date, arrive_time }) as Booking;

const volo = p(1, "volo", "2027-04-11", "11:05");
const hotel = p(2, "hotel", "2027-04-12", "14:00", "2027-04-16", "10:00");
const treno = p(3, "treno", "2027-04-16", "12:00");
const lista = momenti([hotel, treno, volo]);
const cosa = (m: { b: Booking; fase?: string }) => `${m.b.id}${m.fase ? " " + m.fase : ""}`;

test("un hotel diventa check-in e check-out, tutto in ordine", () => {
  // il 16 si lascia l'hotel alle 10 e si prende il treno alle 12
  assert.deepEqual(lista.map(cosa), ["1", "2 check-in", "2 check-out", "3"]);
});

test("durante il soggiorno il prossimo non è l'hotel, ma il check-out", () => {
  assert.equal(cosa(daVenire(lista, "2027-04-14", "09:00")[0]), "2 check-out");
});

test("oggi conta l'ora: dopo il check-in delle 14 il prossimo è un altro", () => {
  assert.equal(cosa(daVenire(lista, "2027-04-12", "13:00")[0]), "2 check-in");
  assert.equal(cosa(daVenire(lista, "2027-04-12", "15:00")[0]), "2 check-out");
});

test("senza ora vale tutto il giorno", () => {
  const senzaOra = momenti([p(4, "treno", "2027-04-13", null)]);
  assert.equal(daVenire(senzaOra, "2027-04-13", "23:00").length, 1);
});

test("un 'altro' senza ora (eSIM, patente) non passa davanti al volo", () => {
  const giorno = momenti([p(5, "altro", "2027-04-11", null), volo]);
  assert.equal(cosa(daVenire(giorno, "2027-04-01", "09:00")[0]), "1");
});
