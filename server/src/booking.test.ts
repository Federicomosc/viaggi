// Il link alla prenotazione online: solo indirizzi web veri
import { test } from "node:test";
import assert from "node:assert/strict";
import { linkValido } from "./routes/booking";

test("linkValido accetta solo http e https", () => {
  assert.equal(linkValido("https://www.booking.com/mytrips.html"), true);
  assert.equal(linkValido("http://smart-ex.jp/en/"), true);
  assert.equal(linkValido("javascript:alert(1)"), false);
  assert.equal(linkValido("www.booking.com"), false);
  assert.equal(linkValido("https://" + "a".repeat(600)), false);
  assert.equal(linkValido(42), false);
});
