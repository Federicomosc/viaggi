/// <reference types="node" />
// Test di cosa mostra la mappa: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { centroDelGiorno, giornoVicino, gruppiVicini, staccaDoppi, tappe, vista, type Punto } from "./mappa.ts";

const p = (tipo: Punto["tipo"], titolo: string, data: string, fine: string | null = null, ora: string | null = null) =>
  ({ tipo, id: 0, titolo, sotto: null, data, fine, ora, preciso: true, lat: 35, lng: 139 }) as Punto;

const punti = [
  p("citta", "Tokyo", "2027-04-12", "2027-04-16"),
  p("citta", "Kyoto", "2027-04-16", "2027-04-19"),
  p("citta", "Tokyo", "2027-04-19", "2027-04-20"),
  p("hotel", "Gracery", "2027-04-12", "2027-04-16"),
  p("attivita", "Cena", "2027-04-13", null, "20:00"),
  p("attivita", "Senza ora", "2027-04-13"),
  p("attivita", "Museo", "2027-04-13", null, "10:00"),
];

test("tutto il viaggio: Tokyo una volta sola con le due date, il percorso con il ritorno", () => {
  const { segni, linea } = vista(punti, null);
  assert.deepEqual(segni.filter((s) => s.tipo === "citta").map((s) => [s.titolo, s.altreDate]), [
    ["Tokyo", [["2027-04-19", "2027-04-20"]]],
    ["Kyoto", undefined],
  ]);
  assert.equal(linea.length, 3);
});

test("un giorno: l'hotel della notte, poi le attività per ora, numerate; senza ora in fondo", () => {
  const { segni } = vista(punti, "2027-04-13");
  assert.deepEqual(segni.map((s) => `${s.numero ?? "-"} ${s.titolo}`), ["- Gracery", "1 Museo", "2 Cena", "3 Senza ora"]);
});

test("il giorno del check-out c'è ancora l'hotel che lasci", () => {
  assert.equal(vista(punti, "2027-04-16").segni[0]?.titolo, "Gracery");
  assert.equal(vista(punti, "2027-04-17").segni.length, 0);
});

test("i posti nello stesso punto si allargano, il primo resta dov'è", () => {
  const [a, b, c] = staccaDoppi([{ lat: 35, lng: 139 }, { lat: 35, lng: 139 }, { lat: 35, lng: 139 }]);
  assert.deepEqual(a, { lat: 35, lng: 139 });
  assert.notDeepEqual(b, a);
  assert.notDeepEqual(c, b);
});

test("le idee: da sole nella vista Idee, insieme al resto in Tutto, mai in un giorno", () => {
  const idea = { ...p("idea", "Fuunji", ""), id: 9 };
  assert.deepEqual(vista([...punti, idea], "idee").segni.map((s) => s.titolo), ["Fuunji"]);
  assert.ok(vista([...punti, idea], null).segni.some((s) => s.tipo === "idea"));
  assert.ok(!vista([...punti, idea], "2027-04-13").segni.some((s) => s.tipo === "idea"));
});

test("un posto va nel giorno in cui sei già più vicino", () => {
  const qui = (titolo: string, data: string, lat: number, lng: number, tipo: Punto["tipo"] = "attivita") =>
    ({ ...p(tipo, titolo, data, tipo === "citta" ? "2027-04-15" : null, "10:00"), lat, lng }) as Punto;
  const lista = [
    qui("Tokyo", "2027-04-12", 35.68, 139.76, "citta"),
    qui("Shinjuku", "2027-04-12", 35.69, 139.70),
    qui("Asakusa", "2027-04-13", 35.71, 139.79),
  ];
  const giorni = ["2027-04-12", "2027-04-13", "2027-04-14"];
  assert.equal(giornoVicino(lista, giorni, { lat: 35.712, lng: 139.796 }), "2027-04-13");   // vicino ad Asakusa
  assert.equal(giornoVicino(lista, giorni, { lat: 35.69, lng: 139.701 }), "2027-04-12");    // vicino a Shinjuku
  assert.equal(giornoVicino([], giorni, { lat: 35, lng: 139 }), null);
});

test("i consigli di un giorno: in mezzo alle attività, se no l'hotel, se no la città", () => {
  const conAttivita = punti.map((x) => (x.titolo === "Museo" ? { ...x, lat: 36, lng: 140 } : x));
  const centro = centroDelGiorno(conAttivita, "2027-04-13")!;   // tre attività: due a 35, una a 36
  assert.equal(centro.lat.toFixed(3), "35.333");
  assert.equal(centro.nome, "le attività del giorno");
  assert.equal(centroDelGiorno(punti, "2027-04-12")?.nome, "Gracery");
  assert.equal(centroDelGiorno(punti, "2027-04-17")?.nome, "Kyoto");
  assert.equal(centroDelGiorno(punti, "2027-05-01"), null);
});

test("gruppi sullo schermo: vicini insieme, il primo fissa il centro, lontani da soli", () => {
  const punti = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 40, y: 0 }, { x: 200, y: 0 }];
  // il terzo è a 20 dal secondo ma a 40 dal primo (il centro): resta fuori
  assert.deepEqual(gruppiVicini(punti, 34), [[0, 1], [2], [3]]);
});

test("le tappe: città in ordine, notti, hotel, giorni, idee alla città più vicina", () => {
  const dove = (q: Punto, lat: number, lng: number) => ({ ...q, lat, lng });
  const punti = [
    dove(p("citta", "Kyoto", "2027-07-19", "2027-07-23"), 35.0, 135.8),
    dove(p("citta", "Osaka", "2027-07-17", "2027-07-19"), 34.7, 135.5),
    dove(p("hotel", "Hotel Kyoto", "2027-07-19", "2027-07-23"), 35.0, 135.8),
    dove(p("idea", "Fushimi Inari", ""), 34.97, 135.77),
    dove(p("idea", "Dotonbori", ""), 34.67, 135.5),
  ];
  const giorni = ["2027-07-17", "2027-07-18", "2027-07-19", "2027-07-20", "2027-07-21", "2027-07-22", "2027-07-23"];
  const t = tappe(punti, giorni);
  assert.deepEqual(t.map((x) => x.citta.titolo), ["Osaka", "Kyoto"]);
  assert.deepEqual(t.map((x) => x.notti), [2, 4]);
  assert.deepEqual(t.map((x) => x.hotel?.titolo ?? null), [null, "Hotel Kyoto"]);   // l'hotel di Kyoto inizia il 19: non è di Osaka
  assert.deepEqual(t[0].giorni, ["2027-07-17", "2027-07-18", "2027-07-19"]);
  assert.deepEqual(t.map((x) => x.idee.map((i) => i.titolo)), [["Dotonbori"], ["Fushimi Inari"]]);
});
