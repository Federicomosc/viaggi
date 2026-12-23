import { test } from "node:test";
import assert from "node:assert/strict";
import { dataValida, dateStorte } from "./testo";

test("date e ore: passano solo quelle vere", () => {
  assert.deepEqual(["2027-07-15", "2027-02-31", "15/07/2027", "2027-7-5", "2027-07-15<b>", null].map(dataValida), [true, false, false, false, false, false]);
  assert.equal(dateStorte(["2027-07-15", ""], ["09:30", "9:30", "", null]), null);
  assert.equal(dateStorte(["2027-13-01"]), "Una data non è valida");
  for (const ora of ["24:00", "10:61", "10", "10:00<img>"]) assert.equal(dateStorte([], [ora]), "Un orario non è valido", ora);
});
