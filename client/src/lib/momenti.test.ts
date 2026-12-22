/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { momenti, piuDiversi } from "./momenti.ts";

test("un fotogramma al secondo, mai fuori dal video, al massimo 60", () => {
  assert.equal(momenti(12).length, 12);
  assert.equal(momenti(0.5).length, 4);
  assert.equal(momenti(600).length, 60);
  assert.ok(momenti(600).every((t) => t > 0 && t < 600));
});

test("piuDiversi tiene il primo e i cambi di scena, in ordine", () => {
  const f = [[0, 0], [0, 1], [90, 90], [90, 91], [10, 200]];
  assert.deepEqual(piuDiversi(f, 3), [0, 2, 4]);
  assert.deepEqual(piuDiversi(f, 9), [0, 1, 2, 3, 4]);
});
