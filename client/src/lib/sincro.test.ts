/// <reference types="node" />
// Test della sincronizzazione, con un server finto. Si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { daServer, prenotazione, righe } from "./dati.ts";
import { ErroreServer } from "./errore.ts";
import { riporta, Sincro, type Ripresa } from "./sincro.ts";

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

type Corpo = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
function prova(rispondi?: (url: string, metodo: string, corpo: Corpo, codice?: string) => unknown, ripresa?: Ripresa) {
  const chiamate: string[] = [], codici: (string | undefined)[] = [], corpi: Corpo[] = [];
  let attese = 0, ricariche = 0;
  const T = ripresa?.T ?? daServer(tutto(), "io");
  const s = new Sincro(T, async (url, metodo = "GET", corpo, codice) => {
    codici.push(codice);
    chiamate.push(`${metodo} ${url}`);
    corpi.push(corpo as Corpo);
    return rispondi?.(url, metodo, corpo as Corpo, codice) ?? { id: 99 };
  }, { inAttesa: () => { attese++; s.ferma(); }, ricarica: () => { ricariche++; } }, ripresa);
  // ferma(): se no l'orologio del nuovo tentativo tiene aperto il test. `riparti` = la rete è tornata
  const riparti = () => { Object.assign(s, { chiusa: false }); return s.salva(); };
  return { T, s, chiamate, codici, corpi, riparti, rifiuti: () => [...s.bozze.values()].map((b) => b.messaggio), attese: () => attese, ricariche: () => ricariche };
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

test("i segni della mappa su cose create senza rete seguono l'id del server, nella chiave e nel valore", () => {
  const T = daServer(tutto(), "io");
  Object.assign(T.resolved, { "val-mp-f-atmp": "1", "val-mp-s-stmp": "btmp", "val-mp-n-k1": '{"t":"Scarpe comode","l":"itmp"}', "val-mp-f-a30": "1" });
  const segni = Object.fromEntries(righe(T, (_, id) => (id === "tmp" ? "99" : id)).filter((r) => r.corpo.chiave?.startsWith("val-mp-")).map((r) => [r.corpo.chiave, r.corpo.valore]));
  assert.deepEqual(segni, { "val-mp-f-a99": "1", "val-mp-s-s99": "b99", "val-mp-n-k1": '{"t":"Scarpe comode","l":"i99"}', "val-mp-f-a30": "1" });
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
  assert.deepEqual(corpi.at(-1), { biglietto: 99, dalBiglietto: null, eraPrivato: false });
  assert.equal(s.inSospeso, false);
});

test("ripresa: un vecchio collegamento non condivide il documento reso privato nel frattempo", async () => {
  const dati = tutto();
  Object.assign(dati.allegati[0], { booking_id: null });
  const T = daServer(dati, "io"), s = new Sincro(T, async () => {});
  T.books[0].files.push(T.docs.pop());
  Object.assign(dati.allegati[0], { privato: true, nome: "riservato.pdf" });
  const q = prova(undefined, riporta(daServer(dati, "io"), s.ripresa()));
  await q.s.salva();
  assert.deepEqual([q.T.docs[0]?.name, q.T.docs[0]?.priv, q.T.books[0].files, q.chiamate], ["riservato.pdf", true, [], []]);
});

test("il collegamento di un documento privato confermato indica lo stato precedente, un 412 forza la rilettura", async () => {
  const dati = tutto();
  Object.assign(dati.allegati[0], { booking_id: null, privato: true });
  const T = daServer(dati, "io"), s = new Sincro(T, async () => {});
  T.books[0].files.push({ ...T.docs.pop(), priv: false });
  const q = prova(() => { throw new ErroreServer("File spostato", 412); }, riporta(daServer(dati, "io"), s.ripresa()));
  await q.s.salva();
  await q.s.salva();
  assert.deepEqual(q.corpi, [{ biglietto: 20, dalBiglietto: null, eraPrivato: true }]);
  assert.deepEqual([q.ricariche(), q.s.inSospeso], [1, false]);
});

test("ripresa: se il biglietto è sparito non si elimina né si condivide il documento privato", async () => {
  const dati = tutto();
  Object.assign(dati.allegati[0], { booking_id: null, privato: true });
  const T = daServer(dati, "io"), s = new Sincro(T, async () => {});
  T.books[0].files.push({ ...T.docs.pop(), priv: false });
  dati.bookings = [];
  dati.allegati[0].nome = "Originale.pdf";
  const q = prova(undefined, riporta(daServer(dati, "io"), s.ripresa()));
  await q.s.salva();
  assert.deepEqual([q.T.docs[0]?.name, q.T.docs[0]?.priv, q.chiamate], ["Originale.pdf", true, []]);
});

test("ripresa: neanche Annulla ricondivide un file reso privato nel frattempo", async () => {
  const p = prova(), dati = tutto(), b = p.T.books.pop();
  p.T.docs.push(...b.files);
  p.s.trattieni("bookings:20", 60_000, b);
  Object.assign(dati.allegati[0], { booking_id: null, privato: true, nome: "riservato.pdf" });
  const q = prova(undefined, riporta(daServer(dati, "io"), p.s.ripresa()));
  const ripristinato = q.s.annullabili[0].cosa;
  assert.deepEqual(ripristinato.files, []);
  q.T.books.push(ripristinato);
  await q.s.salva();
  assert.deepEqual([q.T.docs[0]?.name, q.T.docs[0]?.priv, q.chiamate], ["riservato.pdf", true, []]);
});

test("uno scollegamento superato rilegge la situazione senza ritentare la condivisione", async () => {
  for (const stato of [404, 412]) {
    const p = prova((_, metodo) => { if (metodo === "PATCH") throw new ErroreServer("File spostato", stato); });
    p.T.docs.push(p.T.books[0].files.pop());
    await p.s.salva();
    await p.s.salva();
    assert.deepEqual([p.corpi[0].dalBiglietto, p.ricariche(), p.s.inSospeso], [20, 1, false]);
    assert.deepEqual(p.chiamate.filter((x) => x.startsWith("PATCH")), ["PATCH /api/allegati/50"]);
  }
});

test("ripresa: si scollega anche da un biglietto nato con id provvisorio", async () => {
  const p = prova(), dati = tutto();
  p.T.books.push({ ...p.T.books[0], id: "tmp", files: [p.T.books[0].files.pop()] });
  await p.s.salva();
  p.T.docs.push(p.T.books[1].files.pop());
  dati.bookings.push({ ...dati.bookings[0], id: 99 });
  dati.allegati[0].booking_id = 99;
  const q = prova(undefined, riporta(daServer(dati, "io"), p.s.ripresa()));
  await q.s.salva();
  assert.deepEqual([q.chiamate, q.corpi[0].dalBiglietto], [["PATCH /api/allegati/50"], 99]);
});

test("ripresa: un file caricato nel frattempo segue il biglietto nei Documenti senza essere cancellato", async () => {
  const p = prova(), dati = tutto();
  p.T.docs.push(...p.T.books.pop().files);
  dati.allegati.push({ ...dati.allegati[0], id: 51, nome: "nuovo.pdf" });
  const q = prova(undefined, riporta(daServer(dati, "io"), p.s.ripresa()));
  await q.s.salva();
  assert.deepEqual(q.T.docs.map((d: Corpo) => d.name), ["volo.pdf", "nuovo.pdf"]);
  assert.deepEqual(q.chiamate, ["PATCH /api/allegati/50", "DELETE /api/bookings/20"]);
  assert.equal(q.s.inSospeso, false);
});

test("ripresa: annullando la cancellazione si ritrovano anche i file arrivati dopo", async () => {
  const p = prova(), dati = tutto(), b = p.T.books.pop();
  p.T.docs.push(...b.files);
  p.s.trattieni("bookings:20", 60_000, b);
  dati.allegati.push({ ...dati.allegati[0], id: 51, nome: "nuovo.pdf" });
  const q = prova(undefined, riporta(daServer(dati, "io"), p.s.ripresa()));
  const ripristinato = q.s.annullabili[0].cosa;
  q.T.books.push(ripristinato);
  q.T.docs = q.T.docs.filter((d: Corpo) => !ripristinato.files.some((f: Corpo) => f.id === d.id));
  await q.s.salva();
  assert.equal(q.T.books[0].files.length, 2);
  assert.deepEqual([q.T.docs, q.chiamate], [[], []]);
});

test("ripresa: una cancellazione esplicita di un file resta valida", async () => {
  const p = prova();
  p.T.books.pop();
  const q = prova(undefined, riporta(daServer(tutto(), "io"), p.s.ripresa()));
  await q.s.salva();
  assert.deepEqual(q.chiamate, ["DELETE /api/bookings/20", "DELETE /api/allegati/50"]);
});

test("Annulla scaduto non riattiva in continuazione salvataggi locali, rifiutati o in conflitto", async () => {
  for (const stato of [0, 400, 409]) {
    const p = prova(() => { throw new ErroreServer("Rifiuto", stato, { title: "Altro" }); });
    const id = stato ? p.T.activities.pop().id : "temporanea";
    p.s.trattieni("activities:" + id, 0, { id });
    await p.s.salva();
    p.s.ferma();
    assert.deepEqual(p.s.ripresa().trattenute, []);
    assert.equal(p.s.bozze.size, Number(stato === 400));
    assert.equal(p.s.conflitti.size, Number(stato === 409));
  }
});

test("una modifica senza risposta seguita da eliminazione non ricrea la riga", async () => {
  const p = prova((_, metodo) => { if (metodo === "PUT") throw new ErroreServer("Offline", 0); });
  p.T.activities[0].name = "Castello di sera";
  await p.s.salva();
  p.T.activities.pop();
  await p.riparti();
  const q = prova(undefined, p.s.ripresa());
  await q.s.salva();
  assert.deepEqual([...p.chiamate, ...q.chiamate], ["PUT /api/activities/30", "DELETE /api/activities/30"]);
});

test("senza rete la modifica resta in attesa; se il server rifiuta, avvisa", async () => {
  let rete = false;
  const a = prova(() => { if (!rete) throw new ErroreServer("offline", 0); });
  a.T.name = "Giappone 2027";
  await a.s.salva();
  assert.equal(a.attese(), 1);
  assert.equal(a.s.inSospeso, true);
  rete = true;
  await a.riparti();
  assert.equal(a.s.inSospeso, false);

  const b = prova(() => { throw new ErroreServer("La tappa deve stare dentro le date", 400); });
  b.T.stops[0].end = "2028-01-01";
  await b.s.salva();
  assert.deepEqual(b.rifiuti(), ["La tappa deve stare dentro le date"]);
});

test("chiusa l'app senza rete, alla riapertura parte solo quello che mancava, con lo stesso codice", async () => {
  const a = prova(() => { throw new ErroreServer("offline", 0); });
  a.T.activities.push({ id: "tmp", name: "Museo", date: "2027-07-17", time: "", until: "", place: "", kind: "visit", via: "", reserve: "" });
  a.T.stops[0].city = "Kyoto";
  await a.s.salva();
  const b = prova(() => ({ id: 31 }), a.s.ripresa());
  assert.equal(b.s.inSospeso, true);
  await b.s.salva();
  assert.deepEqual(b.chiamate, ["POST /api/trips/7/activities", "PUT /api/stops/10"]);
  assert.equal(b.codici[0], "activities:tmp");
  assert.equal(a.codici[0], "activities:tmp");
  assert.equal(b.s.inSospeso, false);
});

test("un no del server non ferma le altre modifiche; un server occupato le tiene in attesa", async () => {
  const { T, s, chiamate, rifiuti } = prova((url) => { if (url.includes("stops")) throw new ErroreServer("Date sbagliate", 400); });
  T.stops[0].end = "2028-01-01";
  T.activities[0].name = "Castello di sera";
  await s.salva();
  assert.deepEqual(chiamate, ["PUT /api/stops/10", "PUT /api/activities/30"]);
  assert.deepEqual(rifiuti(), ["Date sbagliate"]);

  const b = prova(() => { throw new ErroreServer("Riprova", 503); });
  b.T.name = "Altro";
  await b.s.salva();
  assert.deepEqual([b.rifiuti(), b.attese(), b.s.inSospeso], [[], 1, true]);
});

test("l'eco di una modifica tua ha la stessa impronta", () => {
  assert.equal(prova().s.impronta(), prova().s.impronta());
});

const attivita = (id: string, date = "2027-07-17") => ({ id, name: "Museo", date, time: "", until: "", place: "", kind: "visit", via: "", reserve: "" });
const rete = () => { throw new ErroreServer("offline", 0); };

test("un guasto su una riga (500) non ferma le altre, e poi si riprova da solo", async () => {
  let rotto = true;
  const p = prova((url) => { if (rotto && url.includes("stops")) throw new ErroreServer("Errore", 500); });
  p.T.stops[0].city = "Kyoto";
  p.T.activities[0].name = "Castello di sera";
  await p.s.salva();
  assert.deepEqual([p.chiamate, p.s.quante, p.attese(), p.rifiuti()], [["PUT /api/stops/10", "PUT /api/activities/30"], 1, 1, []]);
  rotto = false;
  await p.riparti();
  assert.equal(p.s.inSospeso, false);
});

test("chiusa l'app durante l'Annulla: niente parte prima del tempo, e si può ancora annullare", async () => {
  const a = prova();
  const [b] = a.T.books.splice(0, 1);
  a.s.trattieni("bookings:20", 60, b);
  await a.s.salva();
  a.s.ferma();
  const c = prova(undefined, a.s.ripresa());
  await c.s.salva();
  assert.deepEqual([c.chiamate, c.s.annullabili.map((x) => x.cosa.name)], [[], ["Andata"]]);
  c.s.ferma();
  const d = prova(undefined, c.s.ripresa());   // un secondo riavvio
  await new Promise((ok) => setTimeout(ok, 80));
  await d.s.salva();
  await d.s.salva();
  assert.deepEqual([d.chiamate, d.s.annullabili], [["DELETE /api/bookings/20", "DELETE /api/allegati/50"], []]);
});

test("un conflitto aspetta la scelta, le altre modifiche partono", async () => {
  let volte = 0;
  const p = prova((url) => { if (url.includes("activities") && !volte++) throw new ErroreServer("Conflitto", 409, { time: "12:00:00" }); });
  p.T.activities[0].time = "11:00";
  p.T.stops[0].city = "Kyoto";
  await p.s.salva();
  assert.deepEqual([p.chiamate.length, p.s.conflitti.get("activities:30")?.tipo, p.s.quante, p.s.inMoto, p.ricariche()], [2, "campi", 1, false, 0]);
  await p.s.salva();   // "Decidi dopo": non si rimanda da sola
  assert.equal(p.chiamate.length, 2);
  await p.s.risolvi("activities:30", true);
  assert.deepEqual([p.corpi.at(-1)!.time, p.corpi.at(-1)!.prima.time, p.s.inSospeso], ["11:00", "12:00:00", false]);
});

test("scelta la versione del gruppo, non si manda niente e si ricarica", async () => {
  const p = prova((url) => { if (url.includes("activities")) throw new ErroreServer("Conflitto", 409, { time: "12:00:00" }); });
  p.T.activities[0].time = "11:00";
  await p.s.salva();
  await p.s.risolvi("activities:30", false);
  assert.deepEqual([p.chiamate.length, p.s.inSospeso, p.ricariche()], [1, false, 1]);
});

test("la mia modifica su una cosa eliminata da un altro: non rinasce da sola", async () => {
  const p = prova((url, metodo) => { if (metodo === "PUT") throw new ErroreServer("Attività non trovata", 404); if (url.endsWith("cambiato")) return {}; });
  p.T.activities[0].name = "Castello di sera";
  await p.s.salva();
  assert.equal(p.s.conflitti.get("activities:30")?.tipo, "eliminata");
  assert.equal(p.chiamate.some((c) => c.startsWith("POST")), false);
  await p.s.risolvi("activities:30", true);
  assert.deepEqual([p.chiamate.at(-1), p.corpi.at(-1)!.title, p.s.inSospeso], ["POST /api/trips/7/activities", "Castello di sera", false]);
  assert.notEqual(p.codici.at(-1), "activities:30");   // un codice nuovo: quello vecchio potrebbe ridare la riga tolta
});

test("il viaggio non c'è più: non si prova altro", async () => {
  let fuori = 0;
  const T = daServer(tutto(), "io"), s = new Sincro(T, async () => { throw new ErroreServer("Viaggio non trovato", 404); }, { fuori: () => fuori++ });
  T.activities[0].name = "x";
  T.stops[0].city = "y";
  await s.salva();
  assert.equal(fuori, 1);
});

test("eliminare porta con sé com'era: se un altro l'ha cambiata si chiede", async () => {
  let volte = 0;
  const p = prova((_, metodo) => { if (metodo === "DELETE" && !volte++) throw new ErroreServer("Conflitto", 409, { title: "Castello con Bea" }); });
  p.T.activities = [];
  await p.s.salva();
  assert.deepEqual([p.corpi[0].prima.title, p.s.conflitti.get("activities:30")?.tipo], ["Castello", "elimina"]);
  await p.s.risolvi("activities:30", true);
  assert.deepEqual([p.corpi.at(-1)!.prima.title, p.s.inSospeso], ["Castello con Bea", false]);
});

test("risposta persa e poi modificata: una riga sola, con l'ultima versione", async () => {
  const p = prova(rete);
  p.T.activities.push(attivita("tmp"));
  await p.s.salva();
  const q = prova((_, metodo) => { if (metodo === "POST") throw new ErroreServer("Già arrivata", 409, undefined, { riga: 31 }); }, p.s.ripresa());
  q.T.activities[1].name = "Museo di sera";
  await q.s.salva();
  assert.deepEqual([q.chiamate, q.corpi[1].prima], [["POST /api/trips/7/activities", "PUT /api/activities/31"], { title: "Museo" }]);
  assert.equal(q.s.inSospeso, false);
});

test("risposta persa e poi eliminata: si toglie anche là", async () => {
  const p = prova(rete);
  p.T.activities.push(attivita("tmp"));
  await p.s.salva();
  const q = prova(() => ({ id: 31 }), p.s.ripresa());
  q.T.activities.pop();
  await q.s.salva();
  assert.deepEqual([q.chiamate, q.s.inSospeso], [["POST /api/trips/7/activities", "DELETE /api/activities/31"], false]);
});

test("cambiata una data, vanno insieme anche i campi che ne dipendono", async () => {
  const p = prova();
  p.T.stops[0].end = "2027-07-20";
  p.T.activities[0].place = "Osaka";
  await p.s.salva();
  assert.deepEqual([p.corpi[0].prima, Object.keys(p.corpi[1].prima)], [{ end: "2027-07-19", start: "2027-07-16" }, ["place"]]);
});

test("il viaggio si allarga prima e si accorcia dopo", async () => {
  const p = prova();
  p.T.start = "2027-07-10";
  p.T.end = "2027-07-20";
  p.T.activities[0].date = "2027-07-11";
  await p.s.salva();
  assert.deepEqual(p.chiamate, ["PUT /api/trips/7", "PUT /api/activities/30", "PUT /api/trips/7"]);
  assert.deepEqual([p.corpi[0].start, p.corpi[0].end, p.corpi[2].end], ["2027-07-10", "2027-08-01", "2027-07-20"]);
});

test("una modifica rifiutata resta da parte con quello che avevi scritto, anche riaprendo", async () => {
  const p = prova(() => { throw new ErroreServer("Titolo troppo lungo", 400); });
  p.T.activities[0].name = "Lunghissimo";
  await p.s.salva();
  assert.deepEqual([p.s.quante, p.s.daTenere, p.ricariche()], [0, true, 1]);
  const r = riporta(daServer(tutto(), "io"), p.s.ripresa()), q = prova(undefined, r);
  assert.deepEqual([q.T.activities[0].name, q.s.quante, q.s.bozze.get("activities:30")!.cosa.name], ["Castello", 0, "Lunghissimo"]);
});

test("le modifiche in attesa si riportano sul viaggio cambiato da un altro", async () => {
  const p = prova(rete);
  p.T.activities[0].time = "11:00";
  p.T.activities.push(attivita("tmp"));
  p.T.money[0].who = 1;
  p.T.money[0].paga = undefined;
  p.T.money[0].originale = undefined;
  p.T.money[0].parts = [0, 1];
  p.T.stops = [];
  await p.s.salva();
  const dopo = tutto();
  dopo.activities[0].place = "Nara" as never;
  dopo.members = [{ id: 3, uid: "carla", name: "Carla" }, { id: 2, uid: "bea", name: "Bea" }, { id: 1, uid: "io", name: "Ada" }];
  const q = prova((_, metodo) => { if (metodo === "POST") return { id: 31 }; }, riporta(daServer(dopo, "io"), p.s.ripresa()));
  assert.equal(q.T.people[q.T.money[0].who].uid, "bea");
  assert.deepEqual([q.T.activities[0].time, q.T.stops.length], ["11:00", 0]);
  await q.s.salva();
  const spedita = (u: string) => q.corpi[q.chiamate.indexOf(u)];
  assert.deepEqual(spedita("PUT /api/activities/30").prima, { date: "2027-07-17", time: "", end_time: "" });   // il luogo di Bea resta
  assert.deepEqual(spedita("PUT /api/spese/60").pagatori.map((x: Corpo) => x.uid), ["bea"]);
  assert.ok(q.chiamate.includes("DELETE /api/stops/10") && q.chiamate.includes("POST /api/trips/7/activities"));
  assert.equal(q.s.inSospeso, false);
});

test("risposta persa: una cancellazione fatta da un altro non passa per mia, neanche contro uno 0 o un falso", async () => {
  const p = prova(rete);
  p.T.pack[0].done = true;
  await p.s.salva();
  p.T.pack[0].done = false;          // forse è arrivato «vero», forse «falso»
  p.T.pack[0].name = "Spazzolino nuovo";
  await p.riparti();
  for (const [adesso, chiede] of [[null, true], [0, false]] as const) {   // 0 è il falso del server: quello sì che è mio
    let volte = 0;
    const q = prova((url) => { if (url.includes("checklist") && !volte++) throw new ErroreServer("Conflitto", 409, { done: adesso }); }, p.s.ripresa());
    q.T.pack[0].done = true;
    q.T.pack[0].name = "Spazzolino";
    q.T.pack[0].who = null;
    await q.s.salva();
    assert.equal(q.s.conflitti.size, chiede ? 1 : 0, `adesso ${adesso}`);
  }
});

// Un server con un documento solo, che si comporta come PATCH /allegati/:id. `perdi`: salva, ma la risposta non arriva
function unDocumento(stato: Corpo) {
  const d = { nome: "volo.pdf", privato: false, booking_id: null, ...stato } as Corpo;
  let perdi = false;
  const rispondi = (url: string, metodo: string, c: Corpo) => {
    if (metodo !== "PATCH" || !url.startsWith("/api/allegati/")) return;
    if (c.dalBiglietto !== undefined && (d.booking_id !== c.dalBiglietto || c.eraPrivato !== undefined && d.privato !== c.eraPrivato)) throw new ErroreServer("Cambiato", 412);
    if (c.biglietto !== undefined) Object.assign(d, { booking_id: c.biglietto, privato: false });
    else Object.assign(d, { nome: c.nome, privato: d.booking_id == null ? c.privato : d.privato, booking_id: null });
    if (perdi) { perdi = false; throw new ErroreServer("Offline", 0); }
  };
  return { d, rispondi, perdiLaProssima: () => { perdi = true; } };
}
const conDocumento = (d: Corpo) => {
  const t = tutto();
  t.bookings.push({ ...t.bookings[0], id: 21, code: "X2" });
  Object.assign(t.allegati[0], d);
  return t;
};

test("scollegato ma la risposta si perde, poi rinominato: il nome nuovo arriva, anche riaprendo l'app", async () => {
  for (const riapri of [false, true]) {
    const f = unDocumento({ booking_id: 20 }), p = prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), prova().s.ripresa()));
    p.T.docs.push(p.T.books[0].files.pop());
    f.perdiLaProssima();
    await p.s.salva();
    p.T.docs[0].name = "Andata.pdf";
    const q = riapri ? prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), p.s.ripresa())) : p;
    await q.riparti();
    assert.deepEqual([f.d.nome, f.d.booking_id, f.d.privato, q.s.inSospeso], ["Andata.pdf", null, false, false]);
  }
});

test("collegato ma la risposta si perde, poi spostato in un altro biglietto: vale lo spostamento, anche riaprendo l'app", async () => {
  for (const riapri of [false, true]) {
    const f = unDocumento({}), p = prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), new Sincro(daServer(conDocumento(f.d), "io"), async () => {}).ripresa()));
    p.T.books[0].files.push(p.T.docs.pop());
    f.perdiLaProssima();
    await p.s.salva();
    p.T.books[1].files.push(p.T.books[0].files.pop());
    const q = riapri ? prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), p.s.ripresa())) : p;
    await q.riparti();
    assert.deepEqual([f.d.booking_id, q.s.inSospeso], [21, false]);
  }
});

test("la risposta persa non è un lasciapassare: se intanto il documento è diventato privato, resta privato", async () => {
  for (const riapri of [false, true]) {
    const f = unDocumento({ booking_id: 20 }), p = prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), prova().s.ripresa()));
    p.T.docs.push(p.T.books[0].files.pop());
    f.perdiLaProssima();
    await p.s.salva();
    Object.assign(f.d, { privato: true, nome: "riservato.pdf" });   // dal computer
    p.T.books[1].files.push(p.T.docs.pop());
    const q = riapri ? prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), p.s.ripresa())) : p;
    await q.riparti();
    assert.deepEqual([f.d.nome, f.d.booking_id, f.d.privato, q.s.inSospeso], ["riservato.pdf", null, true, false]);
  }
});

test("senza rete: tolto dal biglietto e reso privato, sul server diventa privato davvero", async () => {
  const f = unDocumento({ booking_id: 20 }), p = prova(f.rispondi);
  p.T.docs.push({ ...p.T.books[0].files.pop(), priv: true });
  await p.s.salva();
  assert.deepEqual([f.d.booking_id, f.d.privato, p.s.inSospeso], [null, true, false]);
});

test("collegato un documento privato, risposta persa, poi tolto: torna privato anche sul server", async () => {
  for (const arrivato of [true, false]) for (const riapri of [false, true]) {
    const f = unDocumento({ privato: true }), T = daServer(conDocumento(f.d), "io"), p = prova(undefined, new Sincro(T, async () => {}).ripresa());
    let giu = true;
    const rispondi = (...a: Parameters<typeof f.rispondi>) => { if (giu && !arrivato) throw new ErroreServer("Offline", 0); return f.rispondi(...a); };
    const s = prova(rispondi, p.s.ripresa()), doc = s.T.docs.pop();
    s.T.books[0].files.push({ ...doc, priv: false });
    if (arrivato) f.perdiLaProssima();
    await s.s.salva();
    assert.equal(f.d.privato, !arrivato);
    s.T.books[0].files.pop();
    s.T.docs.push(doc);
    giu = false;
    const q = riapri ? prova(rispondi, riporta(daServer(conDocumento(f.d), "io"), s.s.ripresa())) : s;
    await q.riparti();
    assert.deepEqual([arrivato, riapri, f.d.booking_id, f.d.privato, q.s.inSospeso], [arrivato, riapri, null, true, false]);
  }
});

test("tolto dal biglietto e reso privato: se si perde una delle due risposte resta privato, anche riaprendo l'app", async () => {
  for (const persa of [1, 2]) for (const riapri of [false, true]) {
    const f = unDocumento({ booking_id: 20 });
    let n = 0;
    const p = prova((url, metodo, c) => { if (metodo === "PATCH" && ++n === persa) f.perdiLaProssima(); return f.rispondi(url, metodo, c); });
    p.T.docs.push({ ...p.T.books[0].files.pop(), priv: true });
    await p.s.salva();
    const q = riapri ? prova(f.rispondi, riporta(daServer(conDocumento(f.d), "io"), p.s.ripresa())) : p;
    await q.riparti();
    assert.deepEqual([persa, riapri, f.d.booking_id, f.d.privato, q.T.docs[0].priv, q.s.inSospeso], [persa, riapri, null, true, true, false]);
  }
});
