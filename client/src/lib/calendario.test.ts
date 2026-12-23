/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { calendario } from "./calendario.ts";

test("il volo va all'ora giusta ovunque, l'hotel dura tutto il giorno", () => {
  const f = calendario("Giappone", [
    { uid: "bookings-20", titolo: "Milano – Osaka", inizio: Date.parse("2027-07-16T09:15Z"), fine: Date.parse("2027-07-17T03:10Z"), luogo: "MXP, Milano" },
    { uid: "bookings-21", titolo: "Hotel Namba", dal: "2027-07-17", al: "2027-07-19" },
  ]);
  for (const riga of ["DTSTART:20270716T091500Z", "DTEND:20270717T031000Z", "LOCATION:MXP\\, Milano", "DTSTART;VALUE=DATE:20270717", "DTEND;VALUE=DATE:20270719", "UID:bookings-20@kippu"]) assert.ok(f.includes(riga), riga);
});
