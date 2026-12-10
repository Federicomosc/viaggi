// Test delle coordinate mandate dal client: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { coordinate, fotoConsentita } from "./posto";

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
  assert.equal(fotoConsentita("https://thumb.wikimedia.org/a.jpg"), "https://thumb.wikimedia.org/a.jpg");
  assert.equal(fotoConsentita("https://upload.wikimedia.org/a.jpg"), "https://upload.wikimedia.org/a.jpg");
  assert.equal(fotoConsentita("https://thumb.wikimedia.org.spia.com/a.jpg"), null);
  assert.equal(fotoConsentita("http://upload.wikimedia.org/a.jpg"), null);
  assert.equal(fotoConsentita(42), null);
  assert.equal(fotoConsentita("https://imgfp.hotp.jp/IMGH/a.jpg"), "https://imgfp.hotp.jp/IMGH/a.jpg");
});
