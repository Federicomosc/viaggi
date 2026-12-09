/// <reference types="node" />
// Test delle risposte di Nominatim e Wikipedia trasformate in posti: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDa, daNominatim, daWikipedia } from "./posti.ts";

const r = (name: string | undefined, type: string, address: object) => ({ lat: "35.69", lon: "139.7", name, type, address });

test("nome, quartiere e città, tipo in italiano, coordinate come numeri", () => {
  assert.deepEqual(daNominatim(r("Fuunji", "restaurant", { suburb: "Shinjuku", city: "Tokyo" })), {
    nome: "Fuunji", zona: "Shinjuku, Tokyo", tipo: "Ristorante", lat: 35.69, lng: 139.7,
  });
});

test("senza nome non è un posto; la zona non ripete il nome; tipo sconosciuto = nessuna etichetta", () => {
  assert.equal(daNominatim(r(undefined, "road", {})), null);
  assert.deepEqual(daNominatim(r("Shinjuku", "boh", { suburb: "Shinjuku", city: "Tokyo" })), {
    nome: "Shinjuku", zona: "Tokyo", tipo: null, lat: 35.69, lng: 139.7,
  });
});

test("la categoria dell'attività dal tipo di posto", () => {
  assert.equal(categoriaDa("Ristorante"), "cibo");
  assert.equal(categoriaDa("Museo"), "visita");
  assert.equal(categoriaDa("Konbini"), "shopping");
  assert.equal(categoriaDa(null), "altro");
  assert.equal(categoriaDa("Stazione"), "altro");
});

const w = (title: string, description: string, foto = true) => ({
  title, description, coordinates: [{ lat: 35.69, lon: 139.7 }], ...(foto ? { thumbnail: { source: "https://upload.wikimedia.org/x.jpg" } } : {}),
});

test("Wikipedia: tipo in italiano, zona senza lo stato, la foto", () => {
  assert.deepEqual(daWikipedia(w("Hanazono Shrine", "Shinto shrine in Shinjuku, Tokyo, Japan")), {
    nome: "Hanazono Shrine", zona: "Shinjuku, Tokyo", tipo: "Santuario", lat: 35.69, lng: 139.7, foto: "https://upload.wikimedia.org/x.jpg",
  });
  assert.equal(daWikipedia(w("Shinjuku Golden Gai", "Place in Tokyo, Japan"))?.zona, "Tokyo");
  assert.equal(daWikipedia(w("Nishi-Shinjuku", "Skyscraper district of Tokyo"))?.tipo, "Quartiere");
  assert.equal(daWikipedia(w("Tokyo Mazu Temple", ""))?.tipo, "Tempio");
});

test("Wikipedia: niente stazioni, fatti di cronaca, posti chiusi o senza foto", () => {
  assert.equal(daWikipedia(w("Seibu-Shinjuku Station", "Railway station in Tokyo, Japan")), null);
  assert.equal(daWikipedia(w("Myojo 56 building fire", "Japanese disaster that killed 44 people in 2001")), null);
  assert.equal(daWikipedia(w("Shinjuku Koma Theater", "Former theater in Tokyo")), null);
  assert.equal(daWikipedia(w("Shinjuku Gyoen", "Park in Tokyo", false)), null);
  assert.equal(daWikipedia(w("Shinjuku Mitsui Building", "Skyscraper in Tokyo, Japan")), null);
  assert.equal(daWikipedia(w("Shinjuku Koma Theater", "")), null);   // senza descrizione: solo i tipi sicuri
});
