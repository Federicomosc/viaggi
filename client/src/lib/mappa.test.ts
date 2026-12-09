/// <reference types="node" />
// Test di cosa mostra la mappa: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { staccaDoppi, vista, type Punto } from "./mappa.ts";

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
