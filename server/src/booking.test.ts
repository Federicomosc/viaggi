// Le regole delle prenotazioni e il link alla prenotazione online: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { linkValido, controllaPrenotazione } from "./routes/booking";

test("linkValido accetta solo http e https", () => {
  assert.equal(linkValido("https://www.booking.com/mytrips.html"), true);
  assert.equal(linkValido("http://smart-ex.jp/en/"), true);
  assert.equal(linkValido("javascript:alert(1)"), false);
  assert.equal(linkValido("www.booking.com"), false);
  assert.equal(linkValido("https://" + "a".repeat(600)), false);
  assert.equal(linkValido(42), false);
});

// Un viaggio dal 2 al 16 aprile
const viaggio = { start: "2027-04-02", end: "2027-04-16" };
const prova = (dati: Record<string, unknown>) => controllaPrenotazione({ type: "treno", title: "Shinkansen", date: "2027-04-05", ...dati }, viaggio);

test("una prenotazione normale va bene; tipo, titolo e data servono", () => {
  assert.equal(prova({}), null);
  assert.equal(prova({ title: "" }), "Tipo, titolo e data sono obbligatori");
  assert.equal(prova({ type: "nave" }), "Tipo di prenotazione non valido");
});

test("la data sta dentro il viaggio; solo il volo può partire il giorno prima", () => {
  assert.equal(prova({ date: "2027-04-16" }), null);   // l'ultimo giorno vale
  assert.equal(prova({ date: "2027-04-17" }), "La data deve essere dentro le date del viaggio");
  assert.equal(prova({ date: "2027-04-01" }), "La data deve essere dentro le date del viaggio");
  assert.equal(prova({ type: "volo", date: "2027-04-01" }), null);   // il volo di andata, il giorno prima
  assert.equal(prova({ type: "volo", date: "2027-03-31" }), "Il volo deve essere tra il giorno prima della partenza e la fine del viaggio");
});

test("il check-out sta tra il check-in e la fine del viaggio", () => {
  const hotel = { type: "hotel", date: "2027-04-02" };
  assert.equal(prova({ ...hotel, end_date: "2027-04-09" }), null);
  assert.equal(prova({ ...hotel, end_date: "2027-04-01" }), "Il check-out deve stare tra il check-in e la fine del viaggio");
  assert.equal(prova({ ...hotel, end_date: "2027-04-20" }), "Il check-out deve stare tra il check-in e la fine del viaggio");
});

test("l'ora d'arrivo vuole quella di partenza, tranne per gli hotel", () => {
  assert.equal(prova({ arrive_time: "10:30" }), "Per l'ora di arrivo serve anche quella di partenza");
  assert.equal(prova({ type: "hotel", date: "2027-04-02", arrive_time: "11:00" }), null);   // solo l'ora del check-out
});

test("link, prenotato e testi troppo lunghi", () => {
  assert.equal(prova({ link: "javascript:alert(1)" }), "Il link deve iniziare con https:// (o http://)");
  assert.equal(prova({ prenotato: "sì" }), "Prenotato deve essere sì o no");
  assert.equal(prova({ title: "a".repeat(200) }), null);
  assert.equal(prova({ title: "a".repeat(201) }), "Il testo è troppo lungo: al massimo 200 caratteri");
  assert.equal(prova({ place: "a".repeat(5000) }), "Il testo è troppo lungo: al massimo 200 caratteri");
});
