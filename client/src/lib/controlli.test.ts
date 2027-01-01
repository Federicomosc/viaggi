/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { accavallate, fuoriPosto } from "./controlli.ts";

const osaka = { city: "Osaka", start: "2027-07-16", end: "2027-07-18", xy: [34.69, 135.5] }, kyoto = { city: "Kyoto", start: "2027-07-18", end: "2027-07-20", xy: [35.01, 135.77] }, tokyo = { city: "Tokyo", start: "2027-07-18", end: "2027-07-20", xy: [35.68, 139.76] };
const hotel = (b: string, date: string, end: string, xy?: number[]) => ({ type: "hotel", b, date, end, xy });

test("un hotel lontano dalla tappa di quelle notti si segnala, uno vicino o senza posizione no", () => {
  const a = hotel("Kyoto", "2027-07-18", "2027-07-20");
  assert.deepEqual(fuoriPosto([osaka, kyoto], [a]), []);
  assert.deepEqual(fuoriPosto([osaka, tokyo], [a], [osaka, tokyo, kyoto]), [{ b: a, tappa: tokyo }]);
  assert.deepEqual(fuoriPosto([osaka, tokyo], [a]), []);                                           // Kyoto non si sa dov'è
  assert.deepEqual(fuoriPosto([osaka], [hotel("Kobe", "2027-07-16", "2027-07-18", [34.69, 135.19])]), []);
  assert.deepEqual(fuoriPosto([osaka], [hotel("Tokyo", "2027-07-18", "2027-07-20", [35.68, 139.76])]), []);   // la notte dopo la tappa
});

test("un treno sopra un altro, e una visita mentre si viaggia", () => {
  const treno = (name: string, dep: string, arr: string) => ({ type: "train", name, date: "2027-07-18", end: "2027-07-18", dep, arr, zone: "Asia/Tokyo", toZone: "Asia/Tokyo" });
  const [a, b, c] = [treno("a", "08:00", "10:00"), treno("b", "09:30", "11:00"), treno("c", "11:00", "12:00")];
  const visita = (name: string, time: string, until = "") => ({ name, date: "2027-07-18", time, until, kind: "visit" });
  const [v, w] = [visita("v", "08:30"), visita("w", "12:00", "13:00")];
  assert.deepEqual(accavallate([v, w], [c, b, a], () => "Asia/Tokyo").map(([x, y]) => x.name + y.name), ["ab", "av"]);
});
