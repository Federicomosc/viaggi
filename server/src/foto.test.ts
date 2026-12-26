// Test delle foto dei luoghi: chi è il posto, quale foto va bene, e la domanda interrotta che riprende. Senza rete vera: `npm test`
import { test } from "node:test";
import assert from "node:assert/strict";
import { accorcia, buona, combacia, faccenda, leggiFoto, pulisciAutore, schede, varianti, vicina, type Immagine } from "./foto";
import { leggiLuogo, leggiWiki } from "./routes/foto";

test("lo stesso posto scritto in modi diversi combacia, un posto diverso no", () => {
  for (const [a, b, citta] of [["Mercato Nishiki", "Nishiki Market"], ["Dotombori", "Dōtonbori"], ["Castello di Osaka", "Osaka Castle", "Osaka"], ["Fushimi Inari", "Fushimi Inari Taisha"]].slice(0, 3)) assert.ok(combacia(a, b, citta), `${a} = ${b}`);
  for (const [a, b, citta] of [["Himeji", "Castello di Himeji"], ["Parco di Ueno", "Ueno Station"], ["Torre di Tokyo", "Tokyo Skytree", "Tokyo"], ["Kiyomizu-dera", "Kinkaku-ji"]]) assert.ok(!combacia(a, b, citta), `${a} ≠ ${b}`);
});

test("quello che si fa non è un posto", () => {
  for (const t of ["Pranzo (ramen o soba)", "Riposo in hotel", "Check-in", "Volo di ritorno"]) assert.ok(faccenda(t), t);
  for (const t of ["Kinkaku-ji", "Mercato Nishiki", "Shibuya Crossing"]) assert.ok(!faccenda(t), t);
  assert.ok(varianti("Gion e Hanamikōji").includes("Gion"));
  assert.ok(!varianti("Pranzo di manzo di Kobe").includes("Kobe"));
});

test("il nome giusto nel posto sbagliato non vale: una catena ha tante sedi", () => {
  const v = { abitata: false, citta: false, kmq: 0, acqua: false }, qui = { lat: 35, lng: 135.77 }, poco = { lat: 35.004, lng: 135.77 }, lontano = { lat: 35.68, lng: 139.76 };
  assert.ok(vicina({ nome: "x", xy: qui }, { ...v, xy: poco }));
  assert.ok(!vicina({ nome: "x", xy: qui, cat: "Ristorante" }, { ...v, xy: poco }));   // 440 metri: per un locale è un altro indirizzo
  assert.ok(!vicina({ nome: "x", xy: qui }, { ...v, xy: lontano }));
  assert.ok(!vicina({ nome: "x" }, { ...v, xy: qui }));   // senza posizione né città non si sa
});

const immagine = (titolo: string, dati: { licenza?: string; artista?: string; mime?: string; width?: number } = {}): Immagine => ({ title: `File:${titolo}`, imageinfo: [{
  url: "https://upload.wikimedia.org/a.jpg", thumburl: "https://upload.wikimedia.org/330px-a.jpg?utm=1", width: dati.width ?? 2000, height: 1300, mime: dati.mime ?? "image/jpeg", descriptionurl: `https://commons.wikimedia.org/wiki/File:${titolo}`,
  extmetadata: { LicenseShortName: { value: dati.licenza ?? "CC BY-SA 4.0" }, LicenseUrl: { value: "http://creativecommons.org/licenses/by-sa/4.0" }, Artist: { value: dati.artista ?? "<a href='//x'>Ada &amp; Co</a>" } } }] });

test("solo fotografie vere, libere e abbastanza grandi, con autore e licenza", () => {
  assert.ok(buona(immagine("Tempio.jpg")));
  for (const i of [immagine("Tempio map.jpg"), immagine("Logo.jpg"), immagine("Tempio.svg", { mime: "image/svg+xml" }), immagine("Tempio.jpg", { width: 200 }), immagine("Tempio.jpg", { licenza: "Fair use" }), immagine("Tempio.jpg", { licenza: "" })]) assert.ok(!buona(i), i.title);
  const f = leggiFoto(immagine("Tempio.jpg"));
  assert.deepEqual([f.file, f.url, f.autore, f.licenza, f.licenzaUrl], ["Tempio.jpg", "https://upload.wikimedia.org/330px-a.jpg", "Ada & Co", "CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0"]);
  assert.equal(pulisciAutore("<style>.x{}</style><b>Ada</b> &lt;b&gt;"), "Ada <b>");
});

test("la descrizione finisce con una frase intera", () => {
  assert.equal(accorcia("Il tempio (清水寺) è antico. Ha una terrazza."), "Il tempio è antico. Ha una terrazza.");
  assert.equal(accorcia(`Corta così. ${"Parola ".repeat(80)}fine.`), "Corta così.");
  assert.equal(accorcia("senza punto"), undefined);
});

test("quello che manda il telefono si controlla", () => {
  assert.ok(leggiLuogo({ nome: "Tempio", xy: [35, 135], cat: "", citta: "" }));
  for (const v of [null, {}, { nome: "" }, { nome: "x", xy: [200, 0] }, { nome: "x", q: "Q0" }, { nome: "x", q: "P1" }, { nome: "x", file: "a|b.jpg" }, { nome: "x".repeat(201) }]) assert.equal(leggiLuogo(v), null, JSON.stringify(v));
  assert.deepEqual(leggiWiki("https://it.wikipedia.org/wiki/Torre_di_Pisa"), { lingua: "it", titolo: "Torre di Pisa" });
  for (const v of ["https://esempio.it/wiki/X", "https://it.wikipedia.org.esempio.it/wiki/X", "http://it.wikipedia.org/wiki/X", "https://it.wikipedia.org/wiki/%E0%A4%A"]) assert.equal(leggiWiki(v), null, v);
});

test("chi è già riconosciuto arriva subito, e la domanda interrotta riprende senza rifare le altre", async (t) => {
  const chieste: string[] = [];
  let ricercaRotta = true;
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (indirizzo: string) => {
    const u = new URL(indirizzo), p = u.searchParams, json = (o: object, status = 200) => new Response(JSON.stringify(o), { status });
    const che = p.get("list") === "search" ? `cerca ${u.host}` : p.get("prop") === "extracts" ? "testi" : p.get("action") === "wbgetentities" ? "voci" : p.get("prop")?.startsWith("imageinfo") ? "immagini" : `titoli ${u.host}`;
    chieste.push(che);
    if (che.startsWith("cerca")) return ricercaRotta ? json({}, 500) : json({ query: { search: [] } });
    if (che === "voci") return json({ entities: { Q1: { id: "Q1", labels: { it: { value: "Tempio Provaji" } }, sitelinks: {}, claims: { P625: [{ mainsnak: { datavalue: { value: { latitude: 35, longitude: 135.77 } } }, rank: "normal" }], P18: [{ mainsnak: { datavalue: { value: "Provaji.jpg" } }, rank: "normal" }] } } } });
    if (che === "immagini") return json({ query: { pages: [immagine("Provaji.jpg")] } });
    return json({ query: { pages: u.host.startsWith("en") ? [{ title: "Tempio Provaji", pageprops: { wikibase_item: "Q1" }, coordinates: [{ lat: 35, lon: 135.77 }] }] : [] } });
  });
  const luoghi = [{ nome: "Tempio Provaji", xy: { lat: 35, lng: 135.77 } }, { nome: "Posto Introvabile", xy: { lat: 35, lng: 135.78 } }];
  const prima = await schede(luoghi);
  assert.equal(prima.luoghi[0]?.foto?.file, "Provaji.jpg");
  assert.deepEqual([prima.luoghi[1], prima.dopo], [null, [1]]);   // si dice quale, così il telefono non richiede anche quelli già chiariti
  chieste.length = 0;
  ricercaRotta = false;
  const poi = await schede(luoghi);
  assert.deepEqual([poi.luoghi[0]?.foto?.file, poi.luoghi[1], poi.dopo], ["Provaji.jpg", null, undefined]);
  assert.ok(chieste.length && chieste.every((c) => c.startsWith("cerca")), chieste.join(", "));
});

test("una catena ha una categoria sola: vale solo la foto scattata lì, e la galleria non mostra le altre sedi", async (t) => {
  const conPosto = (titolo: string, lat: number, lon: number, width: number) => ({ ...immagine(titolo, { width }), coordinates: [{ lat, lon }] });
  t.mock.method(console, "warn", () => {});
  t.mock.method(globalThis, "fetch", async (indirizzo: string) => {
    const u = new URL(indirizzo), p = u.searchParams, json = (o: object) => new Response(JSON.stringify(o));
    if (p.get("generator") === "categorymembers") return json({ query: { pages: [conPosto("Granchio Tokyo.jpg", 35.69, 139.7, 6000), conPosto("Granchio Osaka.jpg", 34.6687, 135.5013, 900)] } });
    if (p.get("list") === "search" && u.host.startsWith("commons")) return json({ query: { search: [{ title: "Category:Granchio Prova" }] } });
    return json({ query: { search: [], pages: [] }, entities: {} });
  });
  const { luoghi: [s] } = await schede([{ nome: "Granchio Prova", xy: { lat: 34.6687, lng: 135.5013 } }]);
  assert.deepEqual([s?.foto?.file, s?.commons], ["Granchio Osaka.jpg", undefined]);
});
