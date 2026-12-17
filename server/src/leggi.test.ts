// Quello che risponde Claude va ripulito prima di arrivare al modulo
import { test } from "node:test";
import assert from "node:assert/strict";
import { pulisci, testoDi, tipoAmmesso } from "./leggi";

const volo = {
  type: "volo", title: "ITA Airways AZ784", date: "2027-04-02", end_date: "2027-04-09", code: "XK7P2Q",
  origin: "FCO", destination: "HND", depart_time: "10:30", arrive_time: "07:00", place: "",
  origin_city: "Roma", destination_city: "Tokyo", duration: "13h 30m", baggage: "23 kg",
};

test("pulisci tiene i campi buoni e toglie quelli sbagliati", () => {
  const [v] = pulisci({ prenotazioni: [volo] });
  assert.equal(v.title, "ITA Airways AZ784");
  assert.equal(v.end_date, "");   // il check-out vale solo per gli hotel
  const [rotto] = pulisci({ prenotazioni: [{ ...volo, type: "nave", date: "2 aprile", depart_time: "10.30", code: "x".repeat(500) }] });
  assert.equal(rotto, undefined);   // senza una data valida non è utile
  const [strano] = pulisci({ prenotazioni: [{ ...volo, type: "nave", depart_time: "10.30", code: "x".repeat(500) }] });
  assert.equal(strano.type, "altro");
  assert.equal(strano.depart_time, "");
  assert.equal(strano.code.length, 60);
});

test("pulisci regge risposte senza senso", () => {
  assert.deepEqual(pulisci(null), []);
  assert.deepEqual(pulisci({ prenotazioni: "ciao" }), []);
  assert.deepEqual(pulisci({ prenotazioni: [null, 3, { title: "" }] }), []);
  assert.equal(pulisci({ prenotazioni: Array(20).fill(volo) }).length, 10);
});

test("tipoAmmesso: testo, PDF e foto", () => {
  assert.ok(tipoAmmesso("text/plain") && tipoAmmesso("application/pdf") && tipoAmmesso("image/jpeg"));
  assert.ok(!tipoAmmesso("image/heic") && !tipoAmmesso("application/zip") && !tipoAmmesso(""));
});

test("testoDi prende il testo dei passi model_output, solo se completato", () => {
  const steps = [
    { type: "thought", content: [{ type: "text", text: "penso" }] },
    { type: "model_output", content: [{ type: "text", text: '{"prenotazioni":' }, { type: "text", text: "[]}" }] },
  ];
  assert.equal(testoDi({ status: "completed", steps }), '{"prenotazioni":[]}');
  assert.equal(testoDi({ status: "incomplete", steps }), null);
  assert.equal(testoDi({ status: "completed", steps: [] }), null);
  assert.equal(testoDi({}), null);
});
