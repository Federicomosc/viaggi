/// <reference types="node" />
// Test della sincronizzazione, con un server finto. Si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daServer, prenotazione, righe } from "./dati.ts";
import { ErroreServer } from "./errore.ts";
import { Sincro } from "./sincro.ts";

const tutto = () => ({
  trip: { id: 7, name: "Giappone", start: "2027-07-15", end: "2027-08-01", code: null, design: null, budget: null, invito: "abc", sei_creatore: true, foto_v: null },
  members: [{ id: 1, uid: "io", name: "Ada" }, { id: 2, uid: "bea", name: "Bea" }],
  stops: [{ id: 10, city: "Osaka", start: "2027-07-16", end: "2027-07-19", lat: 34.6, lng: 135.5, design: null, motivo: null, visitata: false }],
  bookings: [{
    id: 20, type: "volo", title: "Andata", date: "2027-07-15", depart_time: "22:00", arrive_time: "18:00", end_date: null, code: "X1", origin: "MXP", destination: "KIX",
    origin_city: "Milano", destination_city: "Osaka", place: null, baggage: "23 kg", duration: "13 h", prenotato: true, zona_partenza: null,
  }],
  activities: [{ id: 30, title: "Castello", date: "2027-07-17", time: null, end_time: null, place: null, category: "visita", transfer: null, booked: null, transfer_after: "10 min", lat: null, lng: null }],
  checklist: [{ id: 40, text: "Spazzolino", category: "igiene", member_id: 2, done: 0 }],
  allegati: [{ id: 50, booking_id: 20, nome: "volo.pdf", tipo: "application/pdf", dimensione: 9, creato_da: "io", privato: false }],
  spese: {
    persone: [{ uid: "io", name: "Ada" }, { uid: "via", name: "Uscito" }], cambi: { "2027-01-02": { JPY: 160 } }, rimborsi: [],
    spese: [{
      id: 60, titolo: "Cena", categoria: "cibo", data: "2027-01-02", importo: 3000, valuta: "JPY", divisione: "quote", cambio_del: "2027-01-02", pagata: true,
      pagatori: [{ uid: "io", importo: 2000 }, { uid: "via", importo: 1000 }], quote: [{ uid: "io", valore: 2, importo: 2000 }, { uid: "via", valore: 1, importo: 1000 }],
    }],
  },
  idee: [], segni: [{ tipo: "risolto", chiave: "ride10", valore: "Trasporto" }],
});

function prova(rispondi?: (url: string) => unknown) {
  const chiamate: string[] = [], codici: (string | undefined)[] = [], corpi: Record<string, unknown>[] = [], rifiuti: string[] = [];
  let attese = 0;
  const T = daServer(tutto(), "io");
  const s = new Sincro(T, async (url, metodo = "GET", corpo, codice) => {
    codici.push(codice);
    chiamate.push(`${metodo} ${url}`);
    corpi.push(corpo as Record<string, unknown>);
    return rispondi?.(url) ?? { id: 99 };
  }, (m) => rifiuti.push(m), () => attese++);
  return { T, s, chiamate, codici, corpi, rifiuti, attese: () => attese };
}

test("appena caricato non c'è niente da mandare", () => {
  assert.deepEqual(prova().s.daMandare(), { cambiate: [], tolte: [] });
});

test("quello che la nuova interfaccia non mostra non si perde", () => {
  const T = daServer(tutto(), "io"), r = righe(T, (_, id) => id), di = (t: string) => r.find((x) => x.tabella === t)!.corpo;
  assert.equal(di("bookings").baggage, "23 kg");
  assert.equal(di("bookings").duration, "13 h");
  assert.equal(di("activities").transfer_after, "10 min");
  assert.equal(di("checklist").category, "igiene");
  assert.deepEqual(di("spese").quote, [{ uid: "io", valore: 2 }, { uid: "via", valore: 1 }]);
  assert.equal(T.money[0].rate, 160);
  assert.equal(T.people[2].ex, true);
});

test("arrivo prima della partenza senza giorno: è il giorno dopo", () => {
  assert.equal(prenotazione(tutto().bookings[0]).end, "2027-07-16");
});

test("manda solo la riga cambiata", async () => {
  const { T, s, chiamate } = prova();
  T.stops[0].city = "Kyoto";
  await s.salva();
  assert.deepEqual(chiamate, ["PUT /api/stops/10"]);
  assert.equal(s.inSospeso, false);
});

test("una riga nuova usa poi l'id del server, anche nei promemoria", async () => {
  const { T, s, chiamate, corpi } = prova();
  T.stops.push({ id: "tmp", city: "Kyoto", start: "2027-07-19", end: "2027-07-22" });
  await s.salva();
  T.resolved.ridetmp = "Trasporto per Kyoto";
  T.stops[1].city = "Nara";
  await s.salva();
  assert.deepEqual(chiamate, ["POST /api/trips/7/stops", "PUT /api/trips/7/segni", "PUT /api/stops/99"]);
  assert.equal(corpi[1].chiave, "ride99");
});

test("un biglietto eliminato aspetta l'Annulla, coi suoi file", async () => {
  const { T, s, chiamate } = prova();
  const [b] = T.books.splice(0, 1);
  s.trattieni("bookings:20", 40);
  await s.salva();
  assert.deepEqual(chiamate, []);
  T.books.push(b);   // Annulla
  await s.salva();
  assert.equal(s.inSospeso, false);
  T.books.pop();
  s.trattieni("bookings:20", 30);
  await s.salva();
  await new Promise((ok) => setTimeout(ok, 80));   // passato il tempo, parte da sola
  assert.deepEqual(chiamate, ["DELETE /api/bookings/20", "DELETE /api/allegati/50"]);
});

test("un documento entra in un biglietto appena creato e poi torna nei Documenti, senza ricaricarlo", async () => {
  const { T, s, chiamate, corpi } = prova();
  T.docs.push(T.books[0].files.pop());
  await s.salva();
  assert.deepEqual([chiamate.at(-1), corpi.at(-1)!.nome], ["PATCH /api/allegati/50", "volo.pdf"]);
  T.books.push({ ...T.books[0], id: "tmp", files: [T.docs.pop()] });
  await s.salva();
  assert.deepEqual(chiamate.slice(1), ["POST /api/trips/7/bookings", "PATCH /api/allegati/50"]);
  assert.deepEqual(corpi.at(-1), { biglietto: 99 });
  assert.equal(s.inSospeso, false);
});

test("senza rete la modifica resta in attesa; se il server rifiuta, avvisa", async () => {
  let rete = false;
  const a = prova(() => { if (!rete) throw new ErroreServer("offline", 0); });
  a.T.name = "Giappone 2027";
  await a.s.salva();
  assert.equal(a.attese(), 1);
  assert.equal(a.s.inSospeso, true);
  rete = true;
  await a.s.salva();
  assert.equal(a.s.inSospeso, false);

  const b = prova(() => { throw new ErroreServer("La tappa deve stare dentro le date", 400); });
  b.T.stops[0].end = "2028-01-01";
  await b.s.salva();
  assert.deepEqual(b.rifiuti, ["La tappa deve stare dentro le date"]);
});

test("chiusa l'app senza rete, alla riapertura parte solo quello che mancava, con lo stesso codice", async () => {
  let rete = false;
  const a = prova(() => { if (!rete) throw new ErroreServer("offline", 0); });
  a.T.activities.push({ id: "tmp", name: "Museo", date: "2027-07-17", time: "", until: "", place: "", kind: "visit", via: "", reserve: "" });
  a.T.stops[0].city = "Kyoto";
  await a.s.salva();
  const r = structuredClone(a.s.ripresa()), chiamate: string[] = [], codici: (string | undefined)[] = [];
  const s = new Sincro(r.T, async (url, metodo, _corpo, codice) => { chiamate.push(`${metodo} ${url}`); codici.push(codice); return { id: 31 }; }, () => {}, () => {}, r);
  assert.equal(s.inSospeso, true);
  await s.salva();
  assert.deepEqual(chiamate, ["POST /api/trips/7/activities", "PUT /api/stops/10"]);
  assert.equal(codici[0], "activities:tmp");
  assert.equal(a.codici[0], "activities:tmp");
  assert.equal(s.inSospeso, false);
  rete = true;
  await a.s.salva();   // spegne il suo orologio: se no il test non finisce mai
});

test("un no del server non ferma le altre modifiche; un server occupato le tiene in attesa", async () => {
  const { T, s, chiamate, rifiuti } = prova((url) => { if (url.includes("stops")) throw new ErroreServer("Date sbagliate", 400); });
  T.stops[0].end = "2028-01-01";
  T.activities[0].name = "Castello di sera";
  await s.salva();
  assert.deepEqual(chiamate, ["PUT /api/stops/10", "PUT /api/activities/30"]);
  assert.deepEqual(rifiuti, ["Date sbagliate"]);

  let occupato = true;
  const b = prova(() => { if (occupato) throw new ErroreServer("Riprova", 503); });
  b.T.name = "Altro";
  await b.s.salva();
  assert.deepEqual([b.rifiuti, b.attese(), b.s.inSospeso], [[], 1, true]);
  occupato = false;
  await b.s.salva();
});

test("l'eco di una modifica tua ha la stessa impronta", () => {
  assert.equal(prova().s.impronta(), prova().s.impronta());
});
