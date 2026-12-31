// =============================================================
//  PERCORSI, ZONE E POSTI PER LA MAPPA
//  I servizi sono di volontari e gratis: una domanda al secondo a ciascuno, e ogni risposta si tiene in mappa_copie.
//    strade e zone         → Valhalla e OSRM della FOSSGIS
//    posti                 → Overpass (private.coffee, poi overpass-api.de), e se non rispondono Photon
//    mezzi pubblici        → Transitous (solo con TRASPORTI_PUBBLICI=si: le sue regole chiedono un'app con codice aperto)
//  La posizione dal vivo di una persona (vivo) non si scrive da nessuna parte: né copie, né log, ed esce arrotondata a una decina di metri.
// =============================================================

import { esegui, tutte } from "./db";
import type { Coordinate } from "./posto";

export const MEZZI = {
  piedi: { valhalla: "pedestrian", osrm: "routed-foot", massimo: 60 },
  bici: { valhalla: "bicycle", osrm: "routed-bike", massimo: 150 },
  auto: { valhalla: "auto", osrm: "routed-car", massimo: 400 },
};
export type Mezzo = keyof typeof MEZZI;

// Un servizio che non ha dato quello che serviva: il messaggio è già quello da mostrare
export class Muto extends Error { constructor(readonly stato: number, messaggio: string) { super(messaggio); } }

const NIENTE_STRADA = "Non trovo una strada tra questi punti";

export const arrotonda = (p: Coordinate, cifre: number): Coordinate => ({ lat: Number(p.lat.toFixed(cifre)), lng: Number(p.lng.toFixed(cifre)) });
const cifre = (n: number, quante = 0) => Number(n.toFixed(quante));
const minuti = (secondi: number) => Math.max(1, Math.round(secondi / 60));
const scritto = (p: Coordinate) => `${p.lat},${p.lng}`;

export function metri(a: Coordinate, b: Coordinate) {
  const r = Math.PI / 180, s = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
  return 12_742_000 * Math.asin(Math.min(1, Math.sqrt(s)));
}

// ---- Le domande ai servizi ----

// Il telefono aspetta dieci secondi: tre di fila, quattro per la prima risposta e quattro per quella di riserva ci stanno appena.
// shortcut: la fila vale per una copia del server; con tante copie accese insieme servirebbe tenerla nel database
const PASSO = 1050, CODA = 3, ATTESA = 4000;
const libero = new Map<string, number>();
async function turno(fila: string, passo = PASSO, pazienza = CODA * PASSO) {
  const ora = Date.now(), quando = Math.max(ora, libero.get(fila) ?? 0);
  if (quando - ora > pazienza) throw new Muto(503, "Troppe richieste insieme: riprova tra qualche secondo");
  libero.set(fila, quando + passo);
  await new Promise((r) => setTimeout(r, quando - ora));
}

// Come ci si presenta ai servizi: un nome generico, che chi pubblica l'app può cambiare (vedi .env.example)
const NOME = process.env.NOME_PER_I_SERVIZI ?? "app-di-viaggio/1.0";
// `fila`: i siti che contano le domande insieme si mettono nella stessa. Si riprova una volta sola, e solo dove non c'è un altro servizio a cui chiedere
type Domanda = { corpo?: object | URLSearchParams; attesa?: number; riprova?: boolean; fila?: string; passo?: number; pazienza?: number };
export async function chiedi<T>(url: string, { corpo, attesa = ATTESA, riprova = false, fila, passo, pazienza }: Domanda = {}): Promise<T> {
  const { host } = new URL(url);
  await turno(fila ?? host, passo, pazienza);
  let guaio: string | number;
  try {
    const form = corpo instanceof URLSearchParams;
    const r = await fetch(url, {
      method: corpo ? "POST" : "GET", body: form ? corpo : corpo && JSON.stringify(corpo), signal: AbortSignal.timeout(attesa),
      headers: { "User-Agent": NOME, "X-Client-Id": NOME, ...(corpo && !form ? { "Content-Type": "application/json" } : {}) },
    });
    if (r.ok) return (await r.json()) as T;
    // Valhalla e OSRM dicono così che tra quei punti non si passa: non è un guasto
    if (r.status === 400 && host.endsWith("openstreetmap.de")) throw new Muto(404, NIENTE_STRADA);
    guaio = r.status;
    // «Basta domande»: a quel servizio non si chiede più niente finché non dice lui
    if (guaio === 429) libero.set(fila ?? host, Date.now() + 1000 * Math.min(3600, Math.max(5, Number(r.headers.get("retry-after")) || 60)));
  } catch (e) {
    if (e instanceof Muto) throw e;
    guaio = (e as Error).name;
  }
  console.warn("Mappa:", host, guaio);   // mai l'indirizzo intero: dentro ci sono le posizioni
  if (riprova && [502, 503, "TypeError"].includes(guaio)) return chiedi(url, { corpo, attesa });
  throw new Muto(503, "Il servizio delle mappe non risponde: riprova tra poco");
}

// ---- Le copie ----

const GIORNO = 86_400_000, MASSIME_COPIE = 5000, inVolo = new Map<string, Promise<unknown>>();
// Le copie che ci sono, con i giorni che hanno. La tabella può mancare o non rispondere: si va avanti senza
export async function leggiCopie<T>(chiavi: string[]): Promise<Map<string, { dati: T; giorni: number }>> {
  const righe = await tutte<{ chiave: string; dati: string; quando: Date }>("SELECT chiave, dati, quando FROM mappa_copie WHERE chiave = ANY(?)", chiavi).catch((e: Error) => { console.warn("Copie della mappa non leggibili (manca la tabella mappa_copie?):", e.message); return []; });
  return new Map(righe.map((r) => [r.chiave, { dati: JSON.parse(r.dati) as T, giorni: (Date.now() - r.quando.getTime()) / GIORNO }]));
}
export const salvaCopia = (chiave: string, dati: unknown): Promise<unknown> =>
  esegui("INSERT INTO mappa_copie (chiave, dati) VALUES (?, ?) ON CONFLICT (chiave) DO UPDATE SET dati = EXCLUDED.dati, quando = now()", chiave, JSON.stringify(dati))
    .then(() => esegui(`DELETE FROM mappa_copie WHERE quando < now() - interval '180 days' OR chiave IN (SELECT chiave FROM mappa_copie ORDER BY quando DESC OFFSET ${MASSIME_COPIE})`)).catch(() => {});

// La copia se è ancora buona, altrimenti la domanda vera; due domande uguali insieme ne fanno una.
// Senza chiave (posizione dal vivo) si chiede e basta
export function conCopia<T>(chiave: string | null, giorni: (dati: T) => number, domanda: () => Promise<T>): Promise<T> {
  if (!chiave) return domanda();
  const gia = inVolo.get(chiave);
  if (gia) return gia as Promise<T>;
  const p = (async () => {
    const copia = (await leggiCopie<T>([chiave])).get(chiave);
    if (copia && copia.giorni < giorni(copia.dati)) return copia.dati;
    let dati: T;
    try {
      dati = await domanda();
    } catch (e) {
      // Il servizio non risponde: una strada di tre mesi fa è meglio di niente
      if (copia && !(e instanceof Muto && e.stato === 404)) return copia.dati;
      throw e;
    }
    await salvaCopia(chiave, dati);
    return dati;
  })().finally(() => inVolo.delete(chiave));
  inVolo.set(chiave, p);
  return p;
}

// ---- Strada ----

export type Strada = { km: number; min: number; linea: string; salita?: number; discesa?: number; passi: { testo: string; km: number; min: number }[]; fonte: "valhalla" | "osrm"; altre?: Strada[] };
type Valhalla = { alternates?: Valhalla[]; trip: { summary: { time: number; length: number }; legs: { shape: string; elevation?: (number | null)[]; maneuvers: { instruction: string; length: number; time: number }[] }[] } };
type Osrm = { routes: { distance: number; duration: number; geometry: string }[]; waypoints: Aggancio[] };
// OSRM parte dalla strada più vicina, anche a mille chilometri: da un punto in mezzo al mare direbbe "sei arrivato"
type Aggancio = { distance: number };
const fuoriStrada = (p: Aggancio) => p.distance > 1000;

// Le quote vedono anche i tetti, una ogni 30 metri: si prende quella di mezzo tra cinque vicine e si conta solo da 5 metri in su,
// altrimenti attraversare Roma sembra una montagna (provato su Tokyo, Roma e la salita di Fushimi Inari)
export function dislivello(quote: (number | null)[] = []) {
  const vere = quote.filter((q): q is number => q !== null && Math.abs(q) < 9000);   // 32768 = quota sconosciuta
  if (vere.length < 2 || vere.length < quote.length) return {};
  const lisce = vere.map((_, i) => { const v = vere.slice(Math.max(0, i - 2), i + 3).sort((x, y) => x - y); return v[v.length >> 1]; });
  let da = lisce[0], salita = 0, discesa = 0;
  for (const q of lisce) {
    if (Math.abs(q - da) < 5) continue;
    if (q > da) salita += q - da; else discesa += da - q;
    da = q;
  }
  return { salita: Math.round(salita), discesa: Math.round(discesa) };
}

export function leggiValhalla({ trip: { summary, legs: [tratto] }, alternates }: Valhalla): Strada {
  return {
    km: cifre(summary.length, 2), min: minuti(summary.time), linea: tratto.shape, ...dislivello(tratto.elevation),
    passi: tratto.maneuvers.map((m) => ({ testo: m.instruction, km: cifre(m.length, 3), min: cifre(m.time / 60, 1) })), fonte: "valhalla",
    ...(alternates?.length && { altre: alternates.map(leggiValhalla) }),
  };
}
export function leggiOsrm({ routes: [r], waypoints }: Osrm): Strada {
  if (waypoints.some(fuoriStrada)) throw new Muto(404, NIENTE_STRADA);
  return { km: cifre(r.distance / 1000, 2), min: minuti(r.duration), linea: r.geometry, passi: [], fonte: "osrm" };
}

const punti = (p: Coordinate[]) => p.map((x) => `${x.lng},${x.lat}`).join(";");
const fossgis = (mezzo: Mezzo, che: string) => `https://routing.openstreetmap.de/${MEZZI[mezzo].osrm}/${che}`;

export async function strada(partenza: Coordinate, arrivo: Coordinate, mezzo: Mezzo, vivo: boolean): Promise<Strada> {
  const da = arrotonda(partenza, vivo ? 4 : 5), a = arrotonda(arrivo, 5);
  // Quella di riserva è senza indicazioni: vale poco, così presto torna quella completa
  // Anche «di lì non si passa» si tiene, per qualche giorno: se no si richiede a ogni apertura
  const s = await conCopia<Strada | { niente: true }>(vivo ? null : `strada|${mezzo}|${scritto(da)}|${scritto(a)}`, (s) => ("niente" in s ? 3 : s.fonte === "osrm" ? 2 : 90), async () => {
    try {
      return leggiValhalla(await chiedi("https://valhalla1.openstreetmap.de/route", {
        corpo: { locations: [da, a].map((p) => ({ lat: p.lat, lon: p.lng })), costing: MEZZI[mezzo].valhalla, language: "it-IT", elevation_interval: 30, alternates: 2 },
      }));
    } catch {
      try {
        return leggiOsrm(await chiedi(fossgis(mezzo, `route/v1/driving/${punti([da, a])}?overview=full&geometries=polyline6`)));
      } catch (e) {
        if (e instanceof Muto && e.stato === 404) return { niente: true };
        throw e;
      }
    }
  });
  if ("niente" in s) throw new Muto(404, NIENTE_STRADA);
  return s;
}

// ---- Fin dove si arriva in 5, 10, 15 e 30 minuti ----

export type Zona = { zone: { min: number; geometria: unknown }[] };
type Isocrone = { features: { properties: { contour: number }; geometry: unknown }[] };
// La più grande per prima: disegnate in quest'ordine, le piccole restano sopra
export const leggiZone = ({ features }: Isocrone): Zona =>
  ({ zone: features.map((f) => ({ min: f.properties.contour, geometria: f.geometry })).sort((x, y) => y.min - x.min) });

export function zona(centro: Coordinate, mezzo: Mezzo, vivo: boolean) {
  const da = arrotonda(centro, vivo ? 4 : 5);
  return conCopia<Zona>(vivo ? null : `zona|${mezzo}|${scritto(da)}`, () => 90, async () =>
    leggiZone(await chiedi("https://valhalla1.openstreetmap.de/isochrone", {
      corpo: { locations: [{ lat: da.lat, lon: da.lng }], costing: MEZZI[mezzo].valhalla, contours: [5, 10, 15, 30].map((time) => ({ time })), polygons: true, denoise: 0.5, generalize: 20 },
      attesa: 6000, riprova: true,
    })));
}

// ---- Posti intorno ----

// Chiave di OpenStreetMap, valori ammessi (vuoto = tutti), e se servono solo quelli con un nome
type Filtro = [chiave: string, valori: string, conNome?: "nome", altro?: [string, string]];
export const CATEGORIE: Record<string, Filtro[]> = {
  vedere: [["tourism", "attraction|artwork", "nome"], ["historic", "", "nome"]],
  mangiare: [["amenity", "restaurant|fast_food|food_court", "nome"]],
  caffe: [["amenity", "cafe|ice_cream", "nome"]],
  cultura: [["tourism", "museum|gallery", "nome"], ["amenity", "place_of_worship|theatre|arts_centre", "nome"]],
  natura: [["leisure", "park|garden|nature_reserve", "nome"], ["natural", "peak|waterfall|beach|hot_spring|geyser", "nome"]],
  shopping: [["shop", "mall|department_store|clothes|gift|books|electronics|variety_store", "nome"], ["amenity", "marketplace", "nome"]],
  trasporti: [["railway", "station|halt|tram_stop|subway_entrance"], ["highway", "bus_stop"]],
  servizi: [["amenity", "pharmacy|atm|bank|toilets|hospital|police|post_office"]],
  alimentari: [["shop", "convenience|supermarket|greengrocer|bakery"]],
  esperienze: [["tourism", "theme_park|zoo|aquarium", "nome"], ["amenity", "public_bath|cinema", "nome"], ["leisure", "water_park|amusement_arcade", "nome"]],
  foto: [["tourism", "viewpoint"], ["man_made", "tower", undefined, ["tower:type", "observation"]]],
  notte: [["amenity", "bar|pub|nightclub|biergarten|karaoke_box", "nome"]],
};
const TIPI: Record<string, string> = {
  attraction: "Attrazione", artwork: "Opera d’arte", restaurant: "Ristorante", fast_food: "Fast food", food_court: "Area ristoro", cafe: "Caffè", ice_cream: "Gelateria",
  museum: "Museo", gallery: "Galleria d’arte", place_of_worship: "Luogo di culto", theatre: "Teatro", arts_centre: "Centro culturale", park: "Parco", garden: "Giardino", nature_reserve: "Riserva naturale",
  peak: "Cima", waterfall: "Cascata", beach: "Spiaggia", hot_spring: "Sorgente termale", geyser: "Geyser", mall: "Centro commerciale", department_store: "Grandi magazzini", clothes: "Abbigliamento",
  gift: "Souvenir", books: "Libreria", electronics: "Elettronica", variety_store: "Tutto a poco prezzo", marketplace: "Mercato", station: "Stazione", halt: "Fermata del treno", tram_stop: "Fermata del tram",
  subway_entrance: "Entrata della metro", bus_stop: "Fermata del bus", pharmacy: "Farmacia", atm: "Bancomat", bank: "Banca", toilets: "Bagni pubblici", hospital: "Ospedale", police: "Polizia", post_office: "Ufficio postale",
  convenience: "Minimarket", supermarket: "Supermercato", greengrocer: "Frutta e verdura", bakery: "Panetteria", theme_park: "Parco divertimenti", zoo: "Zoo", aquarium: "Acquario", public_bath: "Bagno pubblico (terme)",
  cinema: "Cinema", water_park: "Parco acquatico", amusement_arcade: "Sala giochi", viewpoint: "Punto panoramico", tower: "Torre panoramica", bar: "Bar", pub: "Pub", nightclub: "Discoteca", biergarten: "Birreria all’aperto", karaoke_box: "Karaoke",
};

export type Posto = {
  id: string; nome: string; nomeLocale?: string; xy: [number, number]; tipo: string; cucina?: string; orari?: string;
  sedia?: "yes" | "limited" | "no"; sito?: string; telefono?: string; indirizzo?: string; gratis?: boolean; q?: string; file?: string;
};
export type Posti = { posti: Posto[]; fonte: "overpass" | "photon"; campi: { orari: boolean; sedia: boolean } };
type Etichette = Record<string, string | undefined>;
export type Overpass = { elements: { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Etichette }[]; remark?: string };
export type Photon = { features: { geometry: { coordinates: [number, number] }; properties: { osm_type: string; osm_id: number; osm_key: string; osm_value: string; name?: string; street?: string; housenumber?: string; city?: string } }[] };

const latino = (t?: string) => !!t && /^[\p{Script=Latin}\P{L}]+$/u.test(t);
// Quello che si riesce a leggere davanti, quello scritto sull'insegna accanto
export function nomi(t: Etichette): { nome?: string; nomeLocale?: string } {
  const nome = [t["name:it"], t["name:en"], t.name, t.int_name, ...Object.keys(t).filter((k) => /^name:.*(Latn|_rm)$/.test(k)).map((k) => t[k]), t["brand:en"]].find(latino) ?? t.name;
  return { nome, nomeLocale: t.name === nome ? undefined : t.name };
}
const soloWeb = (v?: string) => (v && v.length <= 500 && /^https?:\/\//i.test(v) && URL.canParse(v) ? v : undefined);
// In Giappone al posto della via arriva il numero dell'isolato: da solo non dice niente
const via = (strada?: string, numero?: string, citta?: string) => (/\p{L}/u.test(strada ?? "") ? [[strada, numero].filter(Boolean).join(" "), citta].filter(Boolean).join(", ") : undefined);
const tipoDi = (chiave: string, valore?: string) => (valore && Object.hasOwn(TIPI, valore) ? TIPI[valore] : chiave === "historic" ? "Luogo storico" : "Luogo");

export function leggiOverpass(d: Overpass, filtri: Filtro[]): Posto[] {
  return d.elements.flatMap((e) => {
    const t = e.tags ?? {}, dove = e.center ?? e;
    const f = filtri.find(([k, valori]) => t[k] && (!valori || valori.split("|").includes(t[k])));
    if (!f || dove.lat === undefined || dove.lon === undefined) return [];
    const tipo = tipoDi(f[0], t[f[0]]), { nome = tipo, nomeLocale } = nomi(t), sedia = t.wheelchair === "designated" ? "yes" : t.wheelchair;
    return [{
      id: e.type[0].toUpperCase() + e.id, nome, nomeLocale, xy: [dove.lat, dove.lon] as [number, number], tipo,
      cucina: t.cuisine?.replaceAll("_", " ").replace(/\s*;\s*/g, ", "), orari: t.opening_hours, sedia: sedia === "yes" || sedia === "limited" || sedia === "no" ? sedia : undefined,
      sito: soloWeb(t.website ?? t["contact:website"]), telefono: (t.phone ?? t["contact:phone"])?.split(";")[0].match(/^\+?[\d ()./-]{3,30}$/)?.[0].trim(),
      indirizzo: t["addr:full"] ?? via(t["addr:street"], t["addr:housenumber"], t["addr:city"]), gratis: t.fee === "no" ? true : t.fee ? false : undefined,
      // Chi è su Wikidata e la sua foto su Commons: per trovare la fotografia giusta (foto.ts)
      q: t.wikidata?.match(/^Q\d{1,12}$/)?.[0], file: t.wikimedia_commons?.match(/^File:([^|#<>[\]{}]{1,240})$/)?.[1],
    }];
  });
}
export const leggiPhoton = (d: Photon): Posto[] => d.features.map(({ properties: p, geometry: { coordinates: [lng, lat] } }) => {
  const tipo = tipoDi(p.osm_key, p.osm_value);
  return { id: p.osm_type + p.osm_id, nome: p.name ?? tipo, xy: [lat, lng], tipo, indirizzo: via(p.street, p.housenumber, p.city) };
});

// Dal più vicino, senza lo stesso nome due volte entro 60 metri (il punto e l'edificio dello stesso museo, le due fermate di una via)
export function vicini(posti: Posto[], centro: Coordinate, raggio: number, massimo: number): Posto[] {
  const a = (p: Posto) => ({ lat: p.xy[0], lng: p.xy[1] }), tenuti = new Map<string, Posto[]>(), esito: Posto[] = [];
  for (const { p } of posti.map((p) => ({ p, d: metri(centro, a(p)) })).filter((x) => x.d <= raggio).sort((x, y) => x.d - y.d)) {
    const nome = p.nome.toLowerCase(), uguali = tenuti.get(nome) ?? [];
    if (uguali.some((u) => metri(a(u), a(p)) <= 60)) continue;
    tenuti.set(nome, [...uguali, p]);
    if (esito.push(p) === massimo) break;
  }
  return esito;
}

// Il centro di un quadretto di 250 metri: chi cerca lì vicino trova la stessa copia
export function quadretto({ lat, lng }: Coordinate): Coordinate {
  const passo = 250 / 111_320, y = Math.round(lat / passo) * passo, x = passo / Math.max(0.01, Math.cos((y * Math.PI) / 180));
  return arrotonda({ lat: y, lng: Math.round(lng / x) * x }, 5);
}
const BORDO = 180;   // dal centro del quadretto al suo angolo

export function domandaOverpass(filtri: Filtro[], { lat, lng }: Coordinate, raggio: number) {
  const righe = filtri.map(([k, valori, nome, altro]) =>
    `nwr(around:${raggio},${lat},${lng})["${k}"${valori && `~"^(${valori})$"`}]${nome ? '["name"]' : ""}${altro ? `["${altro[0]}"="${altro[1]}"]` : ""};`);
  // Overpass taglia per numero, non per distanza: con pochi, in centro a Tokyo mancherebbero proprio i più vicini
  return `[out:json][timeout:5];(${righe.join("")});out tags center 800;`;
}

// Due copie dello stesso archivio: si comincia da quella che ha risposto l'ultima volta, così una guasta non fa aspettare ogni ricerca
const OVERPASS = ["https://overpass.private.coffee/api/interpreter", "https://overpass-api.de/api/interpreter"];
async function daOverpass(data: string): Promise<Overpass> {
  for (const url of [...OVERPASS]) {
    try {
      const r = await chiedi<Overpass>(url, { corpo: new URLSearchParams({ data }), attesa: 3000 });
      if (r.remark?.includes("error")) continue;   // si è fermato a metà: risponde 200 anche così
      if (url !== OVERPASS[0]) OVERPASS.reverse();
      return r;
    } catch { /* si prova l'altra */ }
  }
  throw new Muto(503, "Overpass non risponde");
}

export async function posti(categoria: string, centro: Coordinate, quanto: number, vivo: boolean): Promise<Posti> {
  const filtri = CATEGORIE[categoria], raggio = Math.max(categoria === "foto" ? 3000 : 100, Math.round(quanto / 100) * 100), q = quadretto(centro), largo = raggio + BORDO;
  const d = await conCopia<Pick<Posti, "posti" | "fonte">>(vivo ? null : `posti|${categoria}|${raggio}|${scritto(q)}`, (x) => (x.fonte === "photon" ? 1 / 24 : 30), async () => {
    try {
      return { posti: vicini(leggiOverpass(await daOverpass(domandaOverpass(filtri, q, largo)), filtri), q, largo, 250), fonte: "overpass" };
    } catch {
      // Photon non sa filtrare sul tipo di torre: lì resta senza
      const tag = filtri.filter((f) => !f[3]).flatMap(([k, valori]) => (valori ? valori.split("|").map((v) => `&osm_tag=${k}:${v}`) : `&osm_tag=${k}`)).join("");
      const r = await chiedi<Photon>(`https://photon.komoot.io/reverse?lat=${q.lat}&lon=${q.lng}&radius=${largo / 1000}&limit=50&lang=en${tag}`);
      return { posti: vicini(leggiPhoton(r), q, largo, 250), fonte: "photon" };
    }
  });
  const ricca = d.fonte === "overpass";
  return { posti: vicini(d.posti, centro, raggio, 120), fonte: d.fonte, campi: { orari: ricca, sedia: ricca } };
}

// ---- Mezzi pubblici ----

export type Tratta = {
  tipo: "piedi" | "metro" | "treno" | "bus" | "tram" | "traghetto" | "altro"; linea?: string; colore?: string; verso?: string; da: string; a: string;
  parte: string; arriva: string; fermate?: number; linea6?: string; cancellata?: true;
};
export type Soluzione = { parte: string; arriva: string; min: number; cambi: number; piediKm?: number; piediMin: number; tratte: Tratta[] };
export type Mezzi = { attivo: boolean; fuso?: string; soluzioni: Soluzione[] };
type Fermata = { name: string; tz?: string };
type Leg = {
  mode: string; from: Fermata; to: Fermata; duration: number; startTime: string; endTime: string; distance?: number; cancelled?: boolean; headsign?: string; routeType?: number; agencyName?: string;
  routeShortName?: string; routeLongName?: string; displayName?: string; routeColor?: string; intermediateStops?: unknown[]; legGeometry?: { points: string; precision: number };
};
export type Motis = { itineraries: { startTime: string; endTime: string; duration: number; transfers: number; legs: Leg[] }[] };

const TIPO: Record<string, Tratta["tipo"]> = { WALK: "piedi", SUBWAY: "metro", METRO: "metro", TRAM: "tram", BUS: "bus", COACH: "bus", FERRY: "traghetto" };
function tipoTratta(l: Leg): Tratta["tipo"] {
  if (l.mode === "WALK") return "piedi";
  // Tante metropolitane arrivano come treni regionali: le tradisce il codice del tipo di linea o il nome
  if (l.routeType === 1 || l.routeType === 401 || l.routeType === 402 || (/RAIL|SUBURBAN/.test(l.mode) && /\bmetro\b|subway|地下鉄|メトロ/i.test(`${l.agencyName} ${l.routeLongName}`))) return "metro";
  return TIPO[l.mode] ?? (/RAIL|SUBURBAN/.test(l.mode) ? "treno" : "altro");
}
// Il nome corto può mancare o essere un numero di servizio che a bordo non c'è scritto da nessuna parte
const nomeLinea = (l: Leg) => [l.routeShortName, l.routeLongName, l.displayName].map((n) => n?.trim()).find((n) => n && !/^\d{5,}$/.test(n));
const luogo = (f: Fermata) => (f.name === "START" ? "Partenza" : f.name === "END" ? "Arrivo" : f.name);

export function leggiMezzi({ itineraries }: Motis, arrivo: boolean): Omit<Mezzi, "attivo"> {
  const soluzioni = itineraries.map((i) => {
    const piedi = i.legs.filter((l) => l.mode === "WALK"), tratte = i.legs.filter((l) => l.mode !== "WALK" || l.duration > 0).map((l): Tratta => {
      const tipo = tipoTratta(l), corsa = tipo !== "piedi";
      return {
        tipo, ...(corsa && { linea: nomeLinea(l), colore: /^[\da-f]{6}$/i.test(l.routeColor ?? "") ? `#${l.routeColor}` : undefined, verso: l.headsign || undefined, fermate: (l.intermediateStops?.length ?? 0) + 1, cancellata: l.cancelled || undefined }),
        da: luogo(l.from), a: luogo(l.to), parte: l.startTime, arriva: l.endTime, linea6: l.legGeometry?.precision === 6 ? l.legGeometry.points : undefined,
      };
    });
    const strada = piedi.reduce((s, l) => s + (l.distance ?? 0), 0);
    return { parte: i.startTime, arriva: i.endTime, min: minuti(i.duration), cambi: i.transfers, piediKm: strada ? cifre(strada / 1000, 2) : undefined, piediMin: Math.round(piedi.reduce((s, l) => s + l.duration, 0) / 60), tratte };
  });
  // Ne arrivano anche quindici, in ordine di partenza. Prima chi arriva presto (o parte tardi, se conta l'arrivo): un cambio in più vale cinque minuti, una corsa cancellata va in fondo
  const peso = (s: Soluzione) => (arrivo ? -Date.parse(s.parte) : Date.parse(s.arriva)) + s.cambi * 300_000 + (s.tratte.some((t) => t.cancellata) ? 1e12 : 0);
  return { fuso: itineraries[0]?.legs[0]?.from.tz, soluzioni: soluzioni.sort((x, y) => peso(x) - peso(y)).slice(0, 3) };
}

const recenti = new Map<string, { fino: number; dati: Promise<Mezzi> }>();   // ritardi e cancellazioni cambiano: dieci minuti, e solo in memoria
export function mezzi(partenza: Coordinate, dove: Coordinate, quando: Date, arrivo: boolean, vivo: boolean): Promise<Mezzi> {
  const da = arrotonda(partenza, vivo ? 4 : 5), a = arrotonda(dove, 5), ora = new Date(Math.floor(quando.getTime() / 60_000) * 60_000).toISOString();
  const domanda = async (): Promise<Mezzi> => ({ attivo: true, ...leggiMezzi(await chiedi(
    `https://api.transitous.org/api/v6/plan?fromPlace=${scritto(da)}&toPlace=${scritto(a)}&time=${ora}&numItineraries=3${arrivo ? "&arriveBy=true" : ""}`, { riprova: true }), arrivo) });
  if (vivo) return domanda();
  const chiave = `${scritto(da)}|${scritto(a)}|${ora}|${arrivo}`, gia = recenti.get(chiave);
  if (gia && gia.fino > Date.now()) return gia.dati;
  for (const [k, v] of recenti) if (v.fino <= Date.now()) recenti.delete(k);
  const dati = domanda();
  recenti.set(chiave, { fino: Date.now() + 600_000, dati });
  dati.catch(() => recenti.delete(chiave));
  return dati;
}
