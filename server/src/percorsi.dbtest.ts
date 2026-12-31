// Le rotte della mappa col database e i servizi finti: la copia si riusa, la posizione dal vivo non resta, e senza tabella si risponde lo stesso
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, tutte } from "./db";
import { creaApp } from "./crea";

const vera = globalThis.fetch;
let server: Server, chiamate: { url: string; corpo: string }[] = [], finta: (url: string) => Response | Promise<Response>;
async function chiama(via: string, corpo?: object) {
  const r = await vera(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/mappa/${via}`, { method: corpo ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- le risposte si leggono come le legge il telefono
  return { stato: r.status, corpo: await r.json() as any };
}
const copie = async () => (await tutte<{ chiave: string }>("SELECT chiave FROM mappa_copie ORDER BY chiave")).map((r) => r.chiave);
const valhalla = () => Response.json({ trip: { summary: { time: 600, length: 1 }, legs: [{ shape: "abc", maneuvers: [] }] } });
const osrm = () => Response.json({ routes: [{ distance: 1000, duration: 600, geometry: "xyz" }], waypoints: [] });

before(async () => {
  server = creaApp((_req, res, next) => { res.locals.utente = { uid: "mappa-ada", email: "x@test.it", foto: null }; next(); }).listen(0, "127.0.0.1");
  if (!server.listening) await once(server, "listening");
  globalThis.fetch = (async (u: unknown, o: { body?: unknown }) => { chiamate.push({ url: String(u), corpo: String(o.body ?? "") }); return finta(String(u)); }) as typeof fetch;
});
beforeEach(async () => { chiamate = []; finta = valhalla; await esegui("DELETE FROM mappa_copie"); });
after(async () => { globalThis.fetch = vera; server.closeAllConnections(); server.close(); await esegui("DELETE FROM mappa_copie"); });

test("la stessa strada si chiede una volta sola, anche se due la vogliono insieme", async () => {
  const via = "strada?da=35.658001,139.7016&a=35.6586,139.7454&mezzo=piedi";
  const due = await Promise.all([chiama(via), chiama(via)]);
  assert.deepEqual(due.map((r) => [r.stato, r.corpo.linea]), [[200, "abc"], [200, "abc"]]);
  assert.deepEqual((await chiama(via)).corpo, due[0].corpo);
  assert.equal(chiamate.length, 1);
  assert.deepEqual(await copie(), ["strada|piedi|35.658,139.7016|35.6586,139.7454"]);
  await esegui("UPDATE mappa_copie SET quando = now() - interval '91 days'");
  await esegui("INSERT INTO mappa_copie (chiave, dati, quando) VALUES ('vecchia', '{}', now() - interval '181 days')");
  await chiama(via);
  assert.equal(chiamate.length, 2);   // scaduta: si richiede, e le vecchissime spariscono
  assert.deepEqual(await copie(), ["strada|piedi|35.658,139.7016|35.6586,139.7454"]);
});

test("la posizione dal vivo non lascia una riga, non finisce nei log ed esce arrotondata", async (t) => {
  const scritti: unknown[] = [];
  for (const m of ["warn", "error", "log"] as const) t.mock.method(console, m, (...a: unknown[]) => { scritti.push(...a); });
  const qui = { da: "35.6581234,139.7016789", a: "35.6586,139.7454", mezzo: "piedi" };
  assert.equal((await chiama("strada", qui)).stato, 200);
  assert.match(chiamate[0].corpo, /"lat":35\.6581,"lon":139\.7017/);
  finta = () => new Response("guasto a 35.6581,139.7017", { status: 500 });
  const r = await chiama("strada", qui);
  assert.deepEqual([r.stato, Object.keys(r.corpo)], [503, ["error"]]);
  finta = () => new Response("35.6581,139.7017 non è JSON");
  assert.equal((await chiama("zona", qui)).stato, 503);
  finta = () => Response.json({ elements: [] });
  assert.equal((await chiama("posti", { categoria: "caffe", lat: 35.6581234, lng: 139.7016789, raggio: 500 })).stato, 200);
  assert.deepEqual(await copie(), []);
  assert.ok(scritti.length);
  assert.doesNotMatch(JSON.stringify(scritti), /35\.65|139\.70/);
});

test("se Valhalla non risponde c'è OSRM, e dopo due giorni si riprova", async () => {
  finta = (u) => (u.includes("valhalla") ? new Response("", { status: 502 }) : osrm());
  const via = "strada?da=41.89,12.49&a=41.9,12.5&mezzo=bici";
  assert.equal((await chiama(via)).corpo.fonte, "osrm");
  assert.match(chiamate[1].url, /routed-bike\/route\/v1\/driving\/12\.49,41\.89;12\.5,41\.9\?/);
  await esegui("UPDATE mappa_copie SET quando = now() - interval '3 days'");
  finta = valhalla;
  assert.equal((await chiama(via)).corpo.fonte, "valhalla");
  finta = () => Response.json({ code: "NoRoute" }, { status: 400 });
  assert.equal((await chiama("strada?da=41.89,12.49&a=41.91,12.5&mezzo=bici")).stato, 404);
});

test("i posti: senza Overpass c'è Photon, e la risposta dice che cosa manca", async () => {
  const persona = { type: "node", id: 1, lat: 41.8902, lon: 12.4922, tags: { amenity: "cafe", name: "Bar Prova", opening_hours: "24/7" } };
  finta = () => Response.json({ elements: [persona] });
  const via = "posti?categoria=caffe&lat=41.8902&lng=12.4922&raggio=500";
  const r = await chiama(via);
  assert.deepEqual([r.corpo.fonte, r.corpo.campi, r.corpo.posti[0].orari], ["overpass", { orari: true, sedia: true }, "24/7"]);
  await chiama(via);
  assert.equal(chiamate.length, 1);
  await esegui("DELETE FROM mappa_copie");
  finta = (u) => (u.includes("overpass") ? Response.json({ elements: [], remark: "runtime error: Query timed out" }) : Response.json({ features: [{ geometry: { coordinates: [12.4922, 41.8902] }, properties: { osm_type: "N", osm_id: 1, osm_key: "amenity", osm_value: "cafe", name: "Bar Prova" } }] }));
  const p = await chiama(via);
  assert.deepEqual([p.corpo.fonte, p.corpo.campi, p.corpo.posti[0].id], ["photon", { orari: false, sedia: false }, "N1"]);
  assert.match(chiamate.at(-1)!.url, /osm_tag=amenity:cafe&osm_tag=amenity:ice_cream$/);
});

test("se la prima copia di Overpass è guasta risponde l'altra, e la volta dopo si comincia da lei", async (t) => {
  t.mock.method(console, "warn", () => {});
  let guasta = "";
  finta = (u) => { const host = new URL(u).host; guasta ||= host; return host === guasta ? new Response("", { status: 504 }) : Response.json({ elements: [{ type: "node", id: 5, lat: 41.75, lon: 12.45, tags: { amenity: "cafe", name: "Bar Due" } }] }); };
  assert.equal((await chiama("posti?categoria=caffe&lat=41.75&lng=12.45&raggio=500")).corpo.fonte, "overpass");
  assert.equal(chiamate.length, 2);
  assert.equal((await chiama("posti?categoria=caffe&lat=41.85&lng=12.55&raggio=500")).corpo.fonte, "overpass");
  assert.equal(chiamate.length, 3);
});

test("domande sbagliate: 400 in italiano, e nessuno viene disturbato", async () => {
  const P = "da=35.658,139.7016&a=35.6586,139.7454";
  for (const via of ["strada?da=91,0&a=1,1&mezzo=piedi", `strada?${P}&mezzo=razzo`, `strada?${P}&mezzo=constructor`, "strada?da=41.9,12.5&a=45.46,9.19&mezzo=piedi", "strada?da=41.9,12.5&a=45.46,9.19&mezzo=auto", "zona?da=ciao&mezzo=auto", "zona?da=1,1",
    "posti?categoria=boh&lat=1&lng=1&raggio=500", "posti?categoria=notte&lat=1&raggio=500", "posti?categoria=notte&lat=1&lng=1&raggio=50", "posti?categoria=notte&lat=1&lng=1&raggio=6000", "posti?categoria=notte&lat=1&lng=1"]) {
    const r = await chiama(via);
    assert.deepEqual([r.stato, typeof r.corpo.error], [400, "string"], via);
  }
  for (const corpo of [{}, { da: ["1,1"], a: "1,1", mezzo: "piedi" }, { da: "1,1", a: null, mezzo: "piedi" }, { da: "1,1", a: "1,2" }])
    assert.equal((await chiama("strada", corpo)).stato, 400, JSON.stringify(corpo));
  assert.equal(chiamate.length, 0);
});

test("i mezzi pubblici sono spenti finché non si accendono, e non lasciano copie nel database", async (t) => {
  const prima = process.env.TRASPORTI_PUBBLICI, via = "mezzi?da=35.658,139.7016&a=35.7148,139.7967&quando=";
  t.after(() => { if (prima === undefined) delete process.env.TRASPORTI_PUBBLICI; else process.env.TRASPORTI_PUBBLICI = prima; });
  delete process.env.TRASPORTI_PUBBLICI;
  assert.deepEqual((await chiama(via + "2027-01-01T10:00:00Z")).corpo, { attivo: false, soluzioni: [] });
  process.env.TRASPORTI_PUBBLICI = "si";
  for (const q of ["domani", "2027-01-01T10:00:00", "2027-13-01T10:00:00Z"]) assert.equal((await chiama(via + q)).stato, 400, q);
  assert.equal(chiamate.length, 0);
  finta = () => Response.json({ itineraries: [] });
  for (let i = 0; i < 2; i++) assert.deepEqual((await chiama(via + "2027-01-01T10:00:00Z")).corpo, { attivo: true, soluzioni: [] });
  assert.equal(chiamate.length, 1);
  await chiama("mezzi", { da: "35.658,139.7016", a: "35.7148,139.7967", quando: "2027-01-01T10:00:00Z" });
  assert.equal(chiamate.length, 2);
  t.mock.method(console, "warn", () => {});
  finta = () => new Response("", { status: 500 });
  assert.equal((await chiama(via + "2027-01-02T10:00:00Z")).stato, 503);
  assert.deepEqual(await copie(), []);
});

test("troppi in fila: si dice di riprovare invece di far aspettare", async () => {
  finta = () => Response.json({ features: [] });
  const stati = await Promise.all(Array.from({ length: 12 }, (_, i) => chiama(`zona?da=41.${10 + i},12.5&mezzo=piedi`)));
  const occupati = stati.filter((r) => r.stato === 503);
  assert.ok(occupati.length >= 8 && occupati.length < 12, `${occupati.length}`);
  assert.match(occupati[0].corpo.error, /riprova/);
});

test("senza la tabella delle copie la mappa risponde lo stesso", async () => {
  await esegui("ALTER TABLE mappa_copie RENAME TO mappa_via");
  try {
    const r = await chiama("strada?da=41.9,12.5&a=41.91,12.5&mezzo=piedi");
    assert.deepEqual([r.stato, r.corpo.linea], [200, "abc"]);
  } finally {
    await esegui("ALTER TABLE mappa_via RENAME TO mappa_copie");
  }
});

test("un servizio che non risponde: si dà la copia vecchia, e «di lì non si passa» non si richiede", async (t) => {
  t.mock.method(console, "warn", () => {});
  const via = "strada?da=41.7,12.49&a=41.71,12.5&mezzo=auto";
  await chiama(via);
  await esegui("UPDATE mappa_copie SET quando = now() - interval '100 days'");
  finta = () => new Response("", { status: 500 });
  assert.deepEqual([(await chiama(via)).corpo.linea, chiamate.length], ["abc", 3]);
  finta = () => Response.json({ code: "NoRoute" }, { status: 400 });
  chiamate = [];
  for (let i = 0; i < 2; i++) assert.equal((await chiama("strada?da=41.7,12.49&a=41.72,12.5&mezzo=auto")).stato, 404);
  assert.equal(chiamate.length, 2);   // Valhalla e OSRM una volta sola
});

test("un servizio che dice basta si lascia in pace finché vuole", async (t) => {
  t.mock.method(console, "warn", () => {});
  finta = (u) => (u.includes("overpass") ? new Response("", { status: 429, headers: { "Retry-After": "120" } }) : Response.json({ features: [] }));
  for (const c of ["natura", "notte"]) assert.equal((await chiama(`posti?categoria=${c}&lat=41.6&lng=12.4&raggio=500`)).corpo.fonte, "photon");
  assert.equal(chiamate.filter((c) => c.url.includes("overpass")).length, 2);   // una volta per ciascuna delle due copie
});

test("una persona sola non può fare domande senza fine", async () => {
  const stati = [];
  for (let i = 0; i < 130; i++) stati.push((await chiama("zona?da=ciao")).stato);
  assert.ok(stati.includes(429));
});
