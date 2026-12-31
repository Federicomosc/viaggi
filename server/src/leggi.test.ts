// Quello che risponde Claude va ripulito prima di arrivare al modulo
import { test } from "node:test";
import assert from "node:assert/strict";
import { FOTOGRAMMI, leggiPrenotazioni, linkYouTube, pulisci, pulisciMissioni, pulisciPosti, testoDi, tipoAmmesso, videoValido } from "./leggi";

const volo = {
  type: "volo", title: "ITA Airways AZ784", date: "2027-04-02", end_date: "2027-04-09", code: "XK7P2Q",
  origin: "FCO", destination: "HND", depart_time: "10:30", arrive_time: "07:00", place: "",
  origin_city: "Roma", destination_city: "Tokyo", duration: "13h 30m", baggage: "23 kg",
};

test("pulisci tiene i campi buoni e toglie quelli sbagliati", () => {
  const [v] = pulisci({ prenotazioni: [volo] })!;
  assert.equal(v.title, "ITA Airways AZ784");
  assert.equal(v.end_date, "");   // il check-out vale solo per gli hotel
  const [rotto] = pulisci({ prenotazioni: [{ ...volo, type: "nave", date: "2 aprile", depart_time: "10.30", code: "x".repeat(500) }] })!;
  assert.equal(rotto, undefined);   // senza una data valida non è utile
  const [strano] = pulisci({ prenotazioni: [{ ...volo, type: "nave", depart_time: "10.30", code: "x".repeat(500) }] })!;
  assert.equal(strano.type, "altro");
  assert.equal(strano.depart_time, "");
  assert.equal(strano.code.length, 60);
});

test("pulisci regge risposte senza senso", () => {
  assert.equal(pulisci(null), null);   // illeggibile, diverso da "nessuna prenotazione"
  assert.equal(pulisci({ prenotazioni: "ciao" }), null);
  assert.deepEqual(pulisci({ prenotazioni: [] }), []);
  assert.deepEqual(pulisci({ prenotazioni: [{ ...volo, date: "2027-02-31" }] }), []);
  assert.deepEqual(pulisci({ prenotazioni: [null, 3, { title: "" }] }), []);
  assert.equal(pulisci({ prenotazioni: Array(20).fill(volo) })!.length, 10);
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
  assert.equal(testoDi(null), null);
  assert.equal(testoDi({ status: "completed", steps: "no" as never }), null);
  assert.equal(testoDi({ status: "completed", steps: [null, { type: "model_output", content: null }] as never }), null);
});

test("videoValido accetta solo JPEG, WAV, link di YouTube e una descrizione, entro i limiti", () => {
  const v = (x: unknown) => videoValido(Buffer.from(JSON.stringify(x)));
  assert.deepEqual(v({ foto: ["/9j/AAAA"], descrizione: " ciao " }), { foto: ["/9j/AAAA"], descrizione: "ciao", voce: "", link: "" });
  assert.deepEqual(v({ descrizione: "Fuunji, Shinjuku" }), { foto: [], descrizione: "Fuunji, Shinjuku", voce: "", link: "" });
  assert.equal(v({ voce: "UklGRAAA" })?.voce, "UklGRAAA");
  assert.equal(v({ voce: "https://example.org/a.wav" }), null);
  assert.equal(v({ link: "https://vm.tiktok.com/ZMabc/" }), null);
  assert.equal(v({ foto: [], descrizione: "" }), null);
  assert.equal(v({ foto: ["https://example.org/a.jpg"] }), null);
  assert.equal(v({ foto: Array(FOTOGRAMMI + 1).fill("/9j/AAAA") }), null);
  assert.equal(v(null), null);
  assert.equal(videoValido(Buffer.from("non è JSON")), null);
});

test("linkYouTube riconosce i video in ogni forma, e solo quelli", () => {
  const pulito = "https://www.youtube.com/watch?v=brxCh6oQOrY";
  for (const l of ["https://youtube.com/shorts/brxCh6oQOrY?si=x", "https://youtu.be/brxCh6oQOrY?t=3", "Guarda: https://m.youtube.com/watch?app=desktop&v=brxCh6oQOrY ciao", pulito]) assert.equal(linkYouTube(l), pulito);
  for (const l of ["", "brxCh6oQOrY", "https://www.instagram.com/reel/brxCh6oQOrY/", "https://youtube.com.example.org/watch?v=brxCh6oQOrY", "https://www.youtube.com/@canale", "https://youtu.be/../x"]) assert.equal(linkYouTube(l), "");
});

test("pulisciPosti toglie vuoti e doppioni, e regge risposte senza senso", () => {
  const p = (nome: unknown) => ({ nome, zona: "Shinjuku", citta: "Tokyo" });
  assert.deepEqual(pulisciPosti({ posti: [p("Fuunji"), p("fuunji"), p(""), p(3), null] }), [p("Fuunji")]);
  assert.equal(pulisciPosti({ posti: "ciao" }), null);
  assert.deepEqual(pulisciPosti({ posti: [] }), []);
  assert.equal(pulisciPosti(null), null);
  assert.equal(pulisciPosti({ posti: Array.from({ length: 40 }, (_, i) => p("Posto " + i)) })!.length, 15);
});

test("a Gemini si chiede di non conservare la mail", async () => {
  const vera = globalThis.fetch;
  let corpo: { store?: boolean; input?: unknown } = {};
  globalThis.fetch = (async (_u: unknown, o: { body: string }) => { corpo = JSON.parse(o.body); return new Response("{}"); }) as typeof fetch;
  try {
    await leggiPrenotazioni("text/plain", Buffer.from("Volo finto"), { start: "2027-07-01", end: "2027-07-20" });
  } finally {
    globalThis.fetch = vera;
  }
  assert.equal(corpo.store, false);
  assert.match(JSON.stringify(corpo.input), /Volo finto/);
});

test("pulisciMissioni tiene quelle giocabili e scarta doppioni, tipi inventati e testi enormi", () => {
  const buona = { diff: 2, tipo: "lingua", testo: "Ordina un pastel", nota: "Con un sorriso.", frase: "Um pastel", lettura: "Um pashtél", significato: "Un pastel", lingua: "pt-PT" };
  assert.equal(pulisciMissioni({}, "x"), null);
  const [una, due, ...altre] = pulisciMissioni({ missioni: [buona, buona, null, { ...buona, testo: "Altra", diff: 9 }, { ...buona, testo: "Altra", tipo: "crimine" }, { ...buona, testo: "a".repeat(500), lingua: "<b>", significato: "" }] }, "x")!;
  assert.deepEqual(una, { id: "x-1", citta: "", diff: 2, tipo: "lingua", testo: "Ordina un pastel", nota: "Con un sorriso.", ia: true, frase: ["Um pastel", "Um pashtél", "Un pastel"], lingua: "pt-PT" });
  assert.deepEqual([due.id, due.testo.length, due.frase, altre.length], ["x-2", 90, undefined, 0]);
});
