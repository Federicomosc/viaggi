/// <reference types="node" />
// Test delle risposte di Nominatim e Wikipedia trasformate in posti: si lanciano con `npm test` (cartella client/)
import { test } from "node:test";
import assert from "node:assert/strict";
import { categoriaDa, daHotPepper, nomeLocale, daNominatim, daPhoton, daWikipedia, fotoCommons, romaji, suGoogleMaps } from "./posti.ts";

const r = (name: string | undefined, type: string, address: object) => ({ lat: "35.69", lon: "139.7", name, type, address });

test("nome, quartiere e città, tipo in italiano, coordinate come numeri", () => {
  assert.deepEqual(daNominatim(r("Fuunji", "restaurant", { suburb: "Shinjuku", city: "Tokyo" })), {
    nome: "Fuunji", zona: "Shinjuku, Tokyo", tipo: "Ristorante", lat: 35.69, lng: 139.7,
  });
});

test("una città ha il suo riquadro (sud-ovest, nord-est), un ristorante no", () => {
  const kyoto = { ...r("Kyoto", "administrative", { country: "Japan" }), category: "boundary", addresstype: "city",
    boundingbox: ["34.87", "35.32", "135.55", "135.87"] as [string, string, string, string] };
  assert.deepEqual(daNominatim(kyoto)?.area, [[34.87, 135.55], [35.32, 135.87]]);
  assert.equal(daNominatim(kyoto)?.tipo, "Città");
  const ramen = { ...r("Fuunji", "restaurant", {}), category: "amenity", boundingbox: ["35.6", "35.7", "139.6", "139.7"] as [string, string, string, string] };
  assert.equal(daNominatim(ramen)?.area, undefined);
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

test("romaji: la lettura giapponese in lettere latine", () => {
  assert.equal(romaji("がんさんらーめん"), "Gansanramen");
  assert.equal(romaji("かこといま　なかのしまとしょかん"), "Kakotoima Nakanoshimatoshokan");
  assert.equal(romaji("ワールドティーラボ"), "Warudotirabo");
  assert.equal(romaji("きっさてん"), "Kissaten");
  assert.equal(romaji("まっちゃ"), "Matcha");
  assert.equal(romaji("じゅうじゅう"), "Juujuu");
  assert.equal(romaji(""), "");
});

test("Hot Pepper: nome leggibile, cucina in italiano, prezzo e nome giapponese sotto", () => {
  const p = daHotPepper({ name: "がんさんラーメン", name_kana: "がんさんらーめん", lat: 34.6, lng: 135.5, genre: "G013", budget: "1001～1500円", foto: "https://imgfp.hotp.jp/a.jpg" });
  const { info, ...resto } = p;
  assert.deepEqual(resto, { nome: "Gansanramen", tipo: "Ramen", zona: "¥1001–1500 · がんさんラーメン", lat: 34.6, lng: 135.5, foto: "https://imgfp.hotp.jp/a.jpg", fonte: "hotpepper", costo: 1251 });
  assert.equal(info?.orari, null);   // Hot Pepper non l'ha detto: nessuna riga
  // Il nome comincia già in lettere latine: si tiene quello
  const q = daHotPepper({ name: "world tea labo ワールドティーラボ", name_kana: "ワールドティーラボ", lat: 1, lng: 2, genre: "G014", budget: "500円～2300円(税込)", foto: null });
  assert.equal(q.nome, "world tea labo");
  assert.equal(q.zona, "¥500–2300");   // il nome è già quello dell'insegna
  assert.equal(q.tipo, "Caffè e dolci");
  assert.equal(q.costo, 1400);   // a metà tra 500 e 2300
  assert.equal(categoriaDa(q.tipo), "cibo");
});

test("Hot Pepper: orari, chiusura e come arrivare in italiano per la pagina del locale", () => {
  const { info } = daHotPepper({
    name: "x", name_kana: "えっくす", lat: 1, lng: 2, genre: "G013", budget: null, foto: "https://imgfp.hotp.jp/P1_238.jpg",
    open: "月～金、祝前日: 11:00～23:00 （料理L.O. 22:30）", close: "日、祝日", access: "JR大阪駅より徒歩約5分",
    card: "利用可", non_smoking: "全面禁煙", english: "なし", address: "大阪府大阪市北区1-2", url: "https://www.hotpepper.jp/strJ1/",
  });
  assert.equal(info?.fotoGrande, "https://imgfp.hotp.jp/P1_480.jpg");
  assert.equal(info?.orari, "lun–ven, prefestivi: 11:00–23:00 (ultimo ordine cucina 22:30)");
  assert.equal(info?.chiuso, "dom, festivi");
  assert.equal(info?.arrivare, "JR大阪駅 · 5 min a piedi");
  assert.equal(info?.carta, "Sì");
  assert.equal(info?.fumo, "No, vietato ovunque");
  assert.equal(info?.menuInglese, "No");
  assert.equal(daHotPepper({ name: "x", name_kana: "", lat: 1, lng: 2, genre: null, budget: null, foto: null, close: "不定休" }).info?.chiuso, "giorni variabili");
  assert.equal(daHotPepper({ name: "x", name_kana: "", lat: 1, lng: 2, genre: null, budget: null, foto: null, close: "なし" }).info?.chiuso, "mai, aperto tutti i giorni");
  assert.equal(daHotPepper({ name: "x", name_kana: "", lat: 1, lng: 2, genre: null, budget: null, foto: null, open: "月～日: 09:00～14:5915:00～19:00" }).info?.orari, "lun–dom: 09:00–14:59, 15:00–19:00");
  assert.equal(daHotPepper({ name: "x", name_kana: "", lat: 1, lng: 2, genre: null, budget: null, foto: null, open: "月～日: 17:00～翌2:00" }).info?.orari, "lun–dom: 17:00–2:00");
});

test("la foto senza Wikipedia: Wikidata e il file di Commons; una categoria di Commons non è una foto", () => {
  const museo = { ...r("Fire Museum", "museum", {}), extratags: { wikidata: "Q11", wikimedia_commons: "File:Fire Museum.jpg" } };
  assert.equal(daNominatim(museo)?.wd, "Q11");
  assert.equal(daNominatim(museo)?.commons, "File:Fire Museum.jpg");
  const cartella = { ...r("Parco", "park", {}), extratags: { wikimedia_commons: "Category:Parks" } };
  assert.equal(daNominatim(cartella)?.commons, undefined);
  assert.equal(fotoCommons("File:Fire Museum.jpg"), "https://commons.wikimedia.org/wiki/Special:FilePath/Fire%20Museum.jpg?width=400");
});

test("Google Maps: cerca il posto per nome e zona", () => {
  assert.equal(suGoogleMaps({ nome: "Toyama Park", zona: "Shinjuku, Tokyo" }), "https://www.google.com/maps/search/?api=1&query=Toyama%20Park%2C%20Shinjuku%2C%20Tokyo");
  assert.equal(suGoogleMaps({ nome: "西戸山公園", zona: null }), "https://www.google.com/maps/search/?api=1&query=%E8%A5%BF%E6%88%B8%E5%B1%B1%E5%85%AC%E5%9C%92");
});

test("Photon: nome, zona senza doppioni, coordinate, area solo per le città", () => {
  const f = (properties: object) => ({ geometry: { coordinates: [135.5, 34.7] as [number, number] }, properties });
  assert.deepEqual(daPhoton(f({ name: "Ichiran", osm_key: "amenity", osm_value: "restaurant", district: "Namba", city: "Osaka", country: "Japan" })), {
    nome: "Ichiran", zona: "Namba, Osaka", tipo: "Ristorante", lng: 135.5, lat: 34.7,
  });
  // extent di Photon: ovest, nord, est, sud → la nostra area [[sud, ovest], [nord, est]]
  assert.deepEqual(daPhoton(f({ name: "Kyoto", osm_key: "place", osm_value: "city", country: "Japan", extent: [135.5, 35.3, 135.9, 34.9] }))?.area, [[34.9, 135.5], [35.3, 135.9]]);
  assert.equal(daPhoton(f({ osm_key: "amenity" })), null);
});

test("nomeLocale: il nome vero, corto, senza filiale, zona e pubblicità (nomi veri di Hot Pepper)", () => {
  const n = (name: string, kana: string) => nomeLocale(name, kana);
  // pronuncia sicura: in lettere latine, sotto il nome giapponese corto
  assert.deepEqual(n("大正五年創業 創作串カツ 串揚げ ぎふや別邸 大阪新世界店", "たいしょうごねんそうぎょう　そうさくくしかつ　くしあげ　ぎふやべってい　おおさかしんせかいてん"),
    { nome: "Gifuyabettei", insegna: "ぎふや別邸" });
  assert.deepEqual(n("かつら亭 心斎橋店", "かつらてい　しんさいばしてん"), { nome: "Katsuratei", insegna: "かつら亭" });
  assert.deepEqual(n("ちびすけ 道頓堀 難波店", "もつなべたこやきたべほうだいこうぼう　ちびすけ　どうとんぼり　なんばてん"), { nome: "Chibisuke", insegna: "ちびすけ" });
  // lettere latine nel nome: si tiene quello
  assert.deepEqual(n("イタリアンダイニング J BAR ジェーバー", "いたりあんだいにんぐじぇーばー"), { nome: "J BAR", insegna: null });
  assert.deepEqual(n("Trattoria ALBERO トラットリア アルベロ", "とらっとりあ　あるべろ"), { nome: "Trattoria ALBERO", insegna: null });
  // pronuncia con la pubblicità dentro ("しゃぶしゃぶ" in più) o con l'indirizzo: resta il giapponese corto
  assert.deepEqual(n("温野菜 千日前店", "しゃぶしゃぶおんやさい　せんにちまえてん"), { nome: "温野菜", insegna: null });
  assert.deepEqual(n("居酒屋それゆけ!鶏ヤロー!京都河原町店", "きょうとふきょうとしなかぎょうくひがしきやまち"), { nome: "居酒屋それゆけ!鶏ヤロー!", insegna: null });
  assert.deepEqual(n("吟 難波 千日前店", "たいしゅうやきにくたべほうだい　ぎん　なんば　せんにちまえてん"), { nome: "吟", insegna: null });
});
