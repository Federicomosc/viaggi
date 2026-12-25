// Test di come si leggono le risposte dei servizi della mappa (la parte senza rete e senza database): `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATEGORIE, dislivello, domandaOverpass, leggiMezzi, leggiOsrm, leggiOverpass, leggiPhoton, leggiValhalla, leggiZone, metri, nomi, quadretto, vicini, type Motis, type Posto } from "./percorsi";
import { punto } from "./routes/percorsi";

test("un punto è due numeri sulla Terra, e niente altro", () => {
  assert.deepEqual(punto("35.658, 139.7016"), { lat: 35.658, lng: 139.7016 });
  for (const v of [undefined, "", ",", "35", "35,", "91,10", "10,181", "a,b", "1,2,3", "NaN,1", ["1", "2"], 5]) assert.equal(punto(v), null, String(v));
});

test("il dislivello non conta il tremolio delle quote, e senza quote non c'è", () => {
  assert.deepEqual(dislivello([10, 11, 9, 10, 12, 10]), { salita: 0, discesa: 0 });
  assert.deepEqual(dislivello([10, 13, 14, 13, 10]), { salita: 0, discesa: 0 });
  assert.deepEqual(dislivello([10, 10, 10, 60, 10, 10, 10]), { salita: 0, discesa: 0 });   // un palazzo
  assert.deepEqual(dislivello([10, 10, 10, 20, 30, 30, 30, 30, 20, 20, 20]), { salita: 20, discesa: 10 });
  for (const q of [undefined, [], [5], [5, null, 9], [5, 32768]]) assert.deepEqual(dislivello(q), {});
});

test("la strada di Valhalla, con le indicazioni, e quella di riserva senza", () => {
  const passo = { instruction: "Svolta a destra.", length: 0.0214, time: 15 };
  assert.deepEqual(leggiValhalla({ trip: { summary: { time: 3417, length: 4.4461 }, legs: [{ shape: "abc", elevation: [10, 10, 10, 20, 20, 20], maneuvers: [passo] }] } }),
    { km: 4.45, min: 57, linea: "abc", salita: 10, discesa: 0, passi: [{ testo: "Svolta a destra.", km: 0.021, min: 0.3 }], fonte: "valhalla" });
  const una = (time: number) => ({ trip: { summary: { time, length: 1 }, legs: [{ shape: "x", maneuvers: [] }] } });
  assert.deepEqual(leggiValhalla({ ...una(600), alternates: [una(660), una(720)] }).altre?.map((s) => s.min), [11, 12]);
  assert.deepEqual(leggiOsrm({ routes: [{ distance: 1500, duration: 20, geometry: "xyz" }], waypoints: [{ distance: 3 }, { distance: 40 }] }), { km: 1.5, min: 1, linea: "xyz", passi: [], fonte: "osrm" });
  assert.throws(() => leggiOsrm({ routes: [{ distance: 0, duration: 0, geometry: "" }], waypoints: [{ distance: 900_000 }] }), /Non trovo una strada/);   // in mezzo al mare
});

test("zone dalla più grande", () => {
  assert.deepEqual(leggiZone({ features: [5, 30, 10].map((contour) => ({ properties: { contour }, geometry: { type: "Polygon", coordinates: [contour] } })) }).zone.map((z) => z.min), [30, 10, 5]);
});

test("il nome è quello che si legge, e quello dell'insegna resta accanto", () => {
  assert.deepEqual(nomi({ name: "すき家", "name:en": "Sukiya" }), { nome: "Sukiya", nomeLocale: "すき家" });
  assert.deepEqual(nomi({ name: "Colosseum", "name:it": "Colosseo", "name:en": "Colosseum" }), { nome: "Colosseo", nomeLocale: "Colosseum" });
  assert.deepEqual(nomi({ name: "109 Café" }), { nome: "109 Café", nomeLocale: undefined });
  assert.deepEqual(nomi({ name: "ラーメン", "name:ja-Latn": "Rāmen" }), { nome: "Rāmen", nomeLocale: "ラーメン" });
  assert.deepEqual(nomi({ name: "居酒屋" }), { nome: "居酒屋", nomeLocale: undefined });
});

test("i posti di Overpass: solo campi buoni, etichetta a chi non ha nome", () => {
  const [bar, atm, ...altri] = leggiOverpass({ elements: [
    { type: "way", id: 7, center: { lat: 41.9, lon: 12.5 }, tags: { amenity: "bank", name: "Banca Prova", website: "javascript:alert(1)", phone: "+39 06 1234;+39 06 99", wheelchair: "designated", "addr:street": "Via Finta", "addr:housenumber": "3", "addr:city": "Roma", cuisine: "pizza;ice_cream" } },
    { type: "node", id: 8, lat: 41.9, lon: 12.5, tags: { amenity: "atm", wheelchair: "boh", fee: "no", website: "https://esempio.it/x" } },
    { type: "node", id: 9, tags: { amenity: "atm" } }, { type: "node", id: 10, lat: 1, lon: 1, tags: { amenity: "bench" } },
  ] }, CATEGORIE.servizi);
  assert.equal(altri.length, 0);
  assert.deepEqual(JSON.parse(JSON.stringify(bar)), { id: "W7", nome: "Banca Prova", xy: [41.9, 12.5], tipo: "Banca", cucina: "pizza, ice cream", sedia: "yes", telefono: "+39 06 1234", indirizzo: "Via Finta 3, Roma" });
  assert.deepEqual(JSON.parse(JSON.stringify(atm)), { id: "N8", nome: "Bancomat", xy: [41.9, 12.5], tipo: "Bancomat", sito: "https://esempio.it/x", gratis: true });
  assert.deepEqual(leggiPhoton({ features: [{ geometry: { coordinates: [12.5, 41.9] }, properties: { osm_type: "N", osm_id: 8, osm_key: "amenity", osm_value: "toilets", street: "24", housenumber: "12", city: "Tokyo" } }] })[0], { id: "N8", nome: "Bagni pubblici", xy: [41.9, 12.5], tipo: "Bagni pubblici", indirizzo: undefined });
});

test("dal più vicino, senza doppioni attaccati e senza chi sta fuori", () => {
  const p = (id: string, nome: string, lat: number): Posto => ({ id, nome, xy: [lat, 12], tipo: "Bar" }), centro = { lat: 41, lng: 12 };
  const tutti = [p("lontano", "Bar Uno", 41.003), p("doppio", "bar uno", 41.0004), p("primo", "Bar Uno", 41.0001), p("altro", "Bar Due", 41.0002), p("fuori", "Bar Tre", 41.05)];
  assert.deepEqual(vicini(tutti, centro, 1000, 120).map((x) => x.id), ["primo", "altro", "lontano"]);
  assert.equal(vicini(tutti, centro, 1000, 2).length, 2);
});

test("chi cerca vicino cade nello stesso quadretto, mai più lontano del suo bordo", () => {
  assert.deepEqual(quadretto({ lat: 35.65801, lng: 139.7016 }), quadretto({ lat: 35.65803, lng: 139.70163 }));
  for (let i = 0; i < 500; i++) {
    const c = { lat: -66 + i * 0.26413, lng: -179 + i * 0.7123 };
    assert.ok(metri(c, quadretto(c)) <= 180, JSON.stringify(c));
  }
});

test("la domanda a Overpass chiede il nome solo dove serve", () => {
  assert.equal(domandaOverpass(CATEGORIE.foto, { lat: 1, lng: 2 }, 300), '[out:json][timeout:5];(nwr(around:300,1,2)["tourism"~"^(viewpoint)$"];nwr(around:300,1,2)["man_made"~"^(tower)$"]["tower:type"="observation"];);out tags center 800;');
  assert.match(domandaOverpass(CATEGORIE.vedere, { lat: 1, lng: 2 }, 300), /\["historic"\]\["name"\]/);
});

test("mezzi pubblici: al massimo tre, i migliori, con la linea che si legge", () => {
  const ora = (m: number) => new Date(Date.UTC(2027, 0, 1, 10, m)).toISOString(), fermata = (name: string) => ({ name, tz: "Asia/Tokyo" });
  const viaggio = (parte: number, arriva: number, transfers: number, corsa: object) => ({ startTime: ora(parte), endTime: ora(arriva), duration: (arriva - parte) * 60, transfers, legs: [
    { mode: "WALK", from: fermata("START"), to: fermata("Shibuya"), duration: 120, distance: 150, startTime: ora(parte), endTime: ora(parte + 2) },
    { mode: "REGIONAL_RAIL", from: fermata("Shibuya"), to: fermata("END"), duration: 600, startTime: ora(parte + 2), endTime: ora(arriva), headsign: "Asakusa", intermediateStops: [{}, {}], legGeometry: { points: "abc", precision: 6 }, ...corsa },
  ] });
  const m = { itineraries: [viaggio(0, 39, 3, { routeShortName: "JA" }), viaggio(1, 42, 0, { routeShortName: "6214561", routeLongName: "Ginza Line", agencyName: "Tokyo Metro", routeColor: "ff9500" }), viaggio(2, 30, 0, { cancelled: true }), viaggio(5, 50, 0, { routeShortName: "", displayName: "浅草線", routeType: 1, routeColor: "boh" })] } as Motis;
  const { soluzioni: s, fuso } = leggiMezzi(m, false);
  assert.deepEqual([fuso, s.length, ...s.map((x) => x.arriva)], ["Asia/Tokyo", 3, ora(42), ora(50), ora(39)]);
  assert.deepEqual([s[0].min, s[0].cambi, s[0].piediKm, s[0].piediMin], [41, 0, 0.15, 2]);
  assert.deepEqual(s[0].tratte[1], { tipo: "metro", linea: "Ginza Line", colore: "#ff9500", verso: "Asakusa", fermate: 3, cancellata: undefined, da: "Shibuya", a: "Arrivo", parte: ora(3), arriva: ora(42), linea6: "abc" });
  assert.deepEqual([s[1].tratte[1].linea, s[1].tratte[1].tipo, s[1].tratte[1].colore, s[2].tratte[1].tipo], ["浅草線", "metro", undefined, "treno"]);
  assert.equal(leggiMezzi(m, true).soluzioni[0].parte, ora(5));   // chi vuole arrivare entro un'ora parte il più tardi possibile
  assert.deepEqual(leggiMezzi({ itineraries: [] }, false), { fuso: undefined, soluzioni: [] });
});
