// Test delle coordinate mandate dal client: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { coordinate, fotoWikipedia } from "./posto";

test("due numeri sulla Terra passano, anche scritti come testo", () => {
  assert.deepEqual(coordinate(35.69, 139.7), { lat: 35.69, lng: 139.7 });
  assert.deepEqual(coordinate("35.69", "139.7"), { lat: 35.69, lng: 139.7 });
});

test("mancanti, vuoti, non numeri o fuori dalla Terra: null", () => {
  assert.equal(coordinate(null, 139.7), null);
  assert.equal(coordinate("", ""), null);
  assert.equal(coordinate("ciao", 10), null);
  assert.equal(coordinate(91, 10), null);
  assert.equal(coordinate(10, 181), null);
});

test("foto: solo da Wikipedia, in https", () => {
  assert.equal(fotoWikipedia("https://thumb.wikimedia.org/a.jpg"), "https://thumb.wikimedia.org/a.jpg");
  assert.equal(fotoWikipedia("https://upload.wikimedia.org/a.jpg"), "https://upload.wikimedia.org/a.jpg");
  assert.equal(fotoWikipedia("https://thumb.wikimedia.org.spia.com/a.jpg"), null);
  assert.equal(fotoWikipedia("http://upload.wikimedia.org/a.jpg"), null);
  assert.equal(fotoWikipedia(42), null);
});
