/// <reference types="node" />
import { test } from "node:test";
import assert from "node:assert/strict";
import { momenti, piuDiversi, wav } from "./momenti.ts";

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

test("wav: intestazione giusta, e i campioni troppo forti non girano al contrario", () => {
  const v = new DataView(wav(new Float32Array([0, 1, -1, 2]), 8000));
  assert.deepEqual([v.byteLength, v.getUint32(4, true), v.getUint32(24, true), v.getUint32(40, true)], [52, 44, 8000, 8]);
  assert.deepEqual([0, 1, 2, 3].map((i) => v.getInt16(44 + i * 2, true)), [0, 32767, -32767, 32767]);
});
