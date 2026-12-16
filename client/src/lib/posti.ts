// Cercare posti veri: "ramen" vicino a Shinjuku, o "cosa c'è da mangiare qui intorno".
// I consigli "da scoprire" con la foto vengono invece da Wikipedia (consigli, più giù).
// Le risposte le dà Nominatim (OpenStreetMap): gratis, nomi in inglese quando ci sono.
// Le sue regole: al massimo una domanda al secondo, e niente suggerimenti a ogni lettera
// (per questo si cerca premendo "Cerca"). shortcut: con tanti utenti o per i suggerimenti
// mentre scrivi, passare a un servizio con chiave (es. Geoapify, LocationIQ, Google Places).

// foto: un'immagine di Wikipedia, se il posto ce l'ha (i ristoranti di solito no).
// area: per città e zone, il riquadro che le contiene ([sud, ovest], [nord, est]): la mappa lo inquadra tutto
// fonte "hotpepper": va scritto "Powered by ホットペッパー Webサービス" dove si vede
export type Posto = {
  nome: string; zona: string | null; tipo: string | null; lat: number; lng: number;
  foto?: string | null;
  fonte?: "hotpepper";
  info?: InfoLocale;   // solo Hot Pepper: per la pagina del locale
  costo?: number | null;   // solo Hot Pepper: la spesa media in yen, per ordinare per prezzo
  area?: [[number, number], [number, number]];
};

// Cosa cercare con "Cosa c'è vicino": nome del bottone → la parola che Nominatim capisce
export const VICINO = [
  { nome: "Da vedere", cerca: null },   // null = i consigli di Wikipedia, con le foto
  { nome: "Mangiare", cerca: "restaurant" },
  { nome: "Caffè", cerca: "cafe" },
  { nome: "Musei", cerca: "museum" },
  { nome: "Parchi", cerca: "park" },
  { nome: "Konbini", cerca: "convenience store" },
];

// Il tipo di OpenStreetMap detto in italiano (quelli che non conosco: nessuna etichetta)
const TIPI: Record<string, string> = {
  restaurant: "Ristorante", fast_food: "Cibo veloce", food_court: "Food court", cafe: "Caffè", bar: "Bar", pub: "Pub",
  attraction: "Attrazione", museum: "Museo", viewpoint: "Panorama", monument: "Monumento", place_of_worship: "Tempio",
  shrine: "Santuario", temple: "Tempio", park: "Parco", garden: "Giardino", mall: "Centro commerciale",
  department_store: "Grande magazzino", gift: "Souvenir", clothes: "Abbigliamento", convenience: "Konbini",
  hotel: "Hotel", station: "Stazione", city: "Città", town: "Città", village: "Paese", municipality: "Città",
  suburb: "Quartiere", neighbourhood: "Quartiere", quarter: "Quartiere", city_district: "Quartiere",
  county: "Zona", province: "Provincia", state: "Regione", region: "Regione", country: "Stato", island: "Isola",
};

type Risultato = {
  lat: string;
  lon: string;
  name?: string;
  type?: string;
  category?: string;      // "boundary" o "place" = una città, un quartiere, una regione...
  addresstype?: string;   // che cosa è, detto meglio: "city", "suburb"...
  boundingbox?: [string, string, string, string];   // sud, nord, ovest, est
  // wikipedia: es. "en:Hanazono Shrine", da lì la foto. wikidata ("Q123") e wikimedia_commons ("File:x.jpg"): la foto quando Wikipedia non c'è
  extratags?: { wikipedia?: string; wikidata?: string; wikimedia_commons?: string };
  address?: { suburb?: string; quarter?: string; neighbourhood?: string; city_district?: string; city?: string; town?: string; village?: string; country?: string };
};

// Una risposta di Nominatim → il nostro Posto. Senza nome non serve (una strada qualsiasi)
export function daNominatim(r: Risultato): (Posto & { wiki?: string; wd?: string; commons?: string }) | null {
  if (!r.name) return null;
  const a = r.address ?? {};
  const quartiere = a.suburb ?? a.quarter ?? a.neighbourhood ?? a.city_district;
  const b = r.boundingbox;
  const zona = [quartiere, a.city ?? a.town ?? a.village ?? a.country].filter((x) => x && x !== r.name);
  return {
    nome: r.name,
    zona: [...new Set(zona)].join(", ") || null,
    tipo: TIPI[r.addresstype ?? ""] ?? TIPI[r.type ?? ""] ?? null,
    lat: Number(r.lat),
    lng: Number(r.lon),
    ...(b && (r.category === "boundary" || r.category === "place")
      ? { area: [[Number(b[0]), Number(b[2])], [Number(b[1]), Number(b[3])]] as Posto["area"] }
      : {}),
    ...(r.extratags?.wikipedia ? { wiki: r.extratags.wikipedia } : {}),
    ...(r.extratags?.wikidata ? { wd: r.extratags.wikidata } : {}),
    ...(/^File:/i.test(r.extratags?.wikimedia_commons ?? "") ? { commons: r.extratags!.wikimedia_commons } : {}),
  };
}

// Una domanda al secondo, anche se tocchi due bottoni di fila
let ultima = 0;
async function nominatim(parametri: string): Promise<Posto[]> {
  const attesa = Math.max(0, ultima + 1100 - Date.now());
  ultima = Date.now() + attesa;
  await new Promise((r) => setTimeout(r, attesa));
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&extratags=1&accept-language=en&${parametri}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("Ricerca non riuscita");
  const posti = ((await r.json()) as Risultato[]).map(daNominatim).filter((p) => !!p);
  // I posti con una pagina Wikipedia: la foto da lì, una domanda per lingua ("en", "ja"...)
  const perLingua = new Map<string, typeof posti>();
  for (const p of posti) {
    const lingua = p.wiki?.includes(":") ? p.wiki.split(":")[0] : null;
    if (lingua) perLingua.set(lingua, [...(perLingua.get(lingua) ?? []), p]);
  }
  await Promise.all([...perLingua].map(async ([lingua, questi]) => {
    const titoli = questi.map((p) => p.wiki!.slice(lingua.length + 1));
    const pagine = await wikipedia(lingua, `titles=${encodeURIComponent(titoli.join("|"))}`).catch(() => []);
    for (const p of questi) p.foto = pagine.find((g) => g.title === p.wiki!.slice(lingua.length + 1))?.thumbnail?.source ?? null;
  }));
  // Ancora senza foto: quella scelta per il posto su Wikidata (lì ce l'hanno quasi il doppio dei musei e templi),
  // o il file di Commons indicato da OpenStreetMap. Niente "foto scattate qui vicino": per i parchi davano un cartello, una taverna...
  const ids = posti.filter((p) => !p.foto && !p.commons && p.wd).map((p) => p.wd!);
  const daWikidata = ids.length ? await fotoWikidata(ids).catch(() => ({} as Record<string, string>)) : {};
  for (const p of posti) {
    const foto = p.foto ? null : p.commons ? fotoCommons(p.commons) : daWikidata[p.wd ?? ""];
    if (foto && !/\.svg/i.test(foto)) p.foto = foto;   // .svg: stemmi e cartine, non foto
  }
  for (const p of posti) { delete p.wiki; delete p.wd; delete p.commons; }   // servivano solo per la foto
  return posti;
}

// "Q123" → la sua foto, già piccola, per tutti insieme in una domanda.
// (Chiedendo a Wikidata tutti i dati del posto ci metteva 5 secondi, e a volte non rispondeva)
async function fotoWikidata(ids: string[]): Promise<Record<string, string>> {
  const r = await fetch(
    `https://www.wikidata.org/w/api.php?action=query&format=json&origin=*&prop=pageimages&piprop=thumbnail&pithumbsize=400&pilimit=50&titles=${ids.slice(0, 50).join("|")}`,
    { signal: AbortSignal.timeout(8000) },
  );
  const pagine = Object.values(((await r.json()).query?.pages ?? {}) as Record<string, Pagina>);
  return Object.fromEntries(pagine.filter((p) => p.thumbnail).map((p) => [p.title, p.thumbnail!.source]));
}

// Il posto su Google Maps (foto, recensioni, orari), cercato per nome e zona: c'è anche quando noi non abbiamo la foto
export function suGoogleMaps(p: { nome: string; zona?: string | null }) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([p.nome, p.zona].filter(Boolean).join(", "))}`;
}

// Il nome di un file di Commons → l'indirizzo della sua foto larga 400 px (Commons trova da solo dov'è)
export const fotoCommons = (file: string) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/^File:/i, ""))}?width=400`;

// Un riquadro intorno a un punto, di "mezzo lato" gradi (0.01 ≈ 1 km)
const riquadro = (p: { lat: number; lng: number }, mezzo: number) =>
  `${p.lng - mezzo},${p.lat + mezzo},${p.lng + mezzo},${p.lat - mezzo}`;

// I posti che si chiamano così: prima la città con quel nome (se no "Kyoto" vista da Osaka dà solo la linea "Kyoto Moriguchi"),
// poi quelli nella zona di "vicino" (se c'è). Un nome dello stesso tipo una volta sola
export async function cercaPosti(testo: string, vicino?: { lat: number; lng: number } | null) {
  const q = `q=${encodeURIComponent(testo)}`;
  const [citta, posti] = await Promise.all([
    nominatim(`limit=2&featureType=settlement&${q}`).catch(() => []),
    nominatim(`limit=6&${q}${vicino ? `&viewbox=${riquadro(vicino, 0.15)}` : ""}`),
  ]);
  const visti = new Set<string>();
  return [...citta.filter((p) => p.tipo === "Città"), ...posti]
    .filter((p) => !visti.has(`${p.nome}|${p.tipo}`) && !!visti.add(`${p.nome}|${p.tipo}`))
    .slice(0, 6);
}

// I posti di un tipo intorno a un punto: di solito circa 1 km (mezzo = 0.01 gradi), di più per una zona intera.
// Ristoranti e caffè in Giappone: prima Hot Pepper (con le foto), se non trova niente OpenStreetMap
export async function postiVicini(dove: { lat: number; lng: number }, cerca: string, mezzo = 0.01) {
  if ((cerca === "restaurant" || cerca === "cafe") && inGiappone(dove)) {
    const posti = await hotPepper(dove, mezzo, cerca === "cafe" ? "G014" : null).catch(() => []);
    if (posti.length) return posti;
  }
  return nominatim(`limit=40&bounded=1&viewbox=${riquadro(dove, mezzo)}&q=${encodeURIComponent(cerca)}`);
}

// ---------- Ristoranti in Giappone: Hot Pepper Gourmet ----------
// Passa dal nostro server (la chiave sta lì). Nomi e tipi arrivano in giapponese:
// il nome lo scriviamo in lettere latine dalla sua lettura, il tipo di cucina lo traduciamo noi.

// shortcut: un rettangolo grande quanto il Giappone (tocca anche un po' di Corea: lì Hot Pepper non trova niente e si passa a OpenStreetMap)
const inGiappone = (p: { lat: number; lng: number }) => p.lat > 24 && p.lat < 46 && p.lng > 122 && p.lng < 146;

// I generi di Hot Pepper (sono sempre questi)
const CUCINE: Record<string, string> = {
  G001: "Izakaya", G002: "Bar e bistrot", G003: "Cucina creativa", G004: "Cucina giapponese", G005: "Cucina occidentale",
  G006: "Italiana e francese", G007: "Cinese", G008: "Yakiniku", G017: "Coreana", G009: "Asiatica", G010: "Cucina dal mondo",
  G011: "Karaoke e feste", G012: "Bar e cocktail", G013: "Ramen", G016: "Okonomiyaki", G014: "Caffè e dolci", G015: "Ristorante",
};

type Locale = {
  name: string; name_kana: string; lat: number; lng: number; genre: string | null; budget: string | null; foto: string | null;
  address?: string | null; open?: string | null; close?: string | null; access?: string | null;
  card?: string | null; non_smoking?: string | null; english?: string | null; url?: string | null;
};

// Le righe della pagina del locale, già in italiano dove si può (null = non lo sappiamo)
export type InfoLocale = {
  fotoGrande: string | null; orari: string | null; chiuso: string | null; arrivare: string | null; indirizzo: string | null;
  carta: string | null; fumo: string | null; menuInglese: string | null; link: string | null;
};

// Le parole fisse di orari e giorni di chiusura. Prima le più lunghe ("祝前日" prima di "日")
const PAROLE: [RegExp, string][] = [
  [/(\d{1,2}:\d{2})(?=\d{1,2}:\d{2})/g, "$1, "],   // "14:5915:00": due fasce attaccate nei dati
  [/翌(\d)/g, "$1"],   // "17:00～翌2:00": fino alle 2 di notte (il "giorno dopo" si capisce)
  // "なし" da solo = nessun giorno di chiusura
  [/年中無休|無休|^なし$/g, "mai, aperto tutti i giorni"], [/不定休/g, "giorni variabili"], [/定休日/g, ""],
  [/料理L\.?O\.?/g, "ultimo ordine cucina"], [/ドリンクL\.?O\.?/g, "bevande"], [/L\.?O\.?/g, "ultimo ordine"],
  [/祝前日/g, "prefestivi"], [/祝日/g, "festivi"], [/月/g, "lun"], [/火/g, "mar"], [/水/g, "mer"], [/木/g, "gio"],
  [/金/g, "ven"], [/土/g, "sab"], [/日/g, "dom"], [/、/g, ", "], [/：/g, ": "], [/[～〜]/g, "–"], [/（/g, " ("], [/）/g, ")"], [/　/g, " "],
];
const inItaliano = (t: string | null | undefined) => (t ? PAROLE.reduce((s, [da, a]) => s.replace(da, a), t).replace(/\s+/g, " ").trim() || null : null);

const SI_NO: Record<string, string> = { 利用可: "Sì", 利用不可: "No", あり: "Sì", なし: "No", 全面禁煙: "No, vietato ovunque", 一部禁煙: "In parte", 禁煙席なし: "Sì, ovunque" };

async function hotPepper(dove: { lat: number; lng: number }, mezzo: number, genere: string | null): Promise<Posto[]> {
  // Il raggio di Hot Pepper: almeno 2 km, 3 km (il massimo) se la zona che guardi è più grande
  const raggio = mezzo * 111000 * 1.5 > 2000 ? 5 : 4;
  const { carica } = await import("./api");   // qui e non in cima: i test di questo file girano senza login
  const r = await carica(`/api/ristoranti?lat=${dove.lat}&lng=${dove.lng}&raggio=${raggio}${genere ? `&genere=${genere}` : ""}`);
  return Array.isArray(r?.shop) ? r.shop.map(daHotPepper) : [];
}

export function daHotPepper(l: Locale): Posto {
  // Se il nome comincia già in lettere latine ("world tea labo ワールドティーラボ") si tiene quello,
  // se no si legge la sua pronuncia: "がんさんらーめん" → "Gansanramen"
  const latino = l.name.match(/^[A-Za-z0-9][\x20-\x7E]{2,}/)?.[0].trim();
  const nome = latino || romaji(l.name_kana) || l.name;
  return {
    nome,
    tipo: CUCINE[l.genre ?? ""] ?? "Ristorante",
    zona: [prezzo(l.budget), nome === l.name ? null : l.name].filter(Boolean).join(" · ") || null,
    lat: Number(l.lat), lng: Number(l.lng),
    foto: l.foto,
    fonte: "hotpepper",
    costo: costoMedio(l.budget),
    info: {
      // shortcut: la foto da 480 px non è scritta nella documentazione (c'è solo la 238): se un giorno sparisce, tornare a l.foto
      fotoGrande: l.foto?.replace(/_238\.jpg$/, "_480.jpg") ?? null,
      orari: inItaliano(l.open),
      chiuso: inItaliano(l.close),
      arrivare: l.access?.replace(/より?徒歩約?(\d+)分/g, " · $1 min a piedi").trim() || null,
      indirizzo: l.address || null,
      carta: SI_NO[l.card ?? ""] ?? null,
      fumo: SI_NO[l.non_smoking ?? ""] ?? null,
      menuInglese: SI_NO[l.english ?? ""] ?? null,
      link: l.url || null,
    },
  };
}

// "1001～1500円" → "¥1001–1500", "500円～2300円(税込)" → "¥500–2300". Se è scritto in un altro modo, niente
function prezzo(t: string | null) {
  const s = (t ?? "").replace(/[(（].*?[)）]/g, "").replace(/円/g, "").replace(/[～~]/g, "–").trim();
  return /^\d+(–\d+)?$/.test(s) ? `¥${s}` : null;
}

// "1001～1500円" → 1250 (a metà), "2000円" → 2000. Se non ci sono numeri, null
function costoMedio(t: string | null) {
  const n = (t ?? "").match(/\d+/g)?.slice(0, 2).map(Number);
  return n?.length ? Math.round(n.reduce((a, b) => a + b) / n.length) : null;
}

// La lettura giapponese (hiragana o katakana) in lettere latine, alla buona: "きっさてん" → "Kissaten"
const SILLABE: Record<string, string> = Object.fromEntries(
  ("あa いi うu えe おo かka きki くku けke こko がga ぎgi ぐgu げge ごgo さsa しshi すsu せse そso ざza じji ずzu ぜze ぞzo " +
   "たta ちchi つtsu てte とto だda ぢji づzu でde どdo なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho ばba びbi ぶbu べbe ぼbo " +
   "ぱpa ぴpi ぷpu ぺpe ぽpo まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn ゔvu " +
   "ぁa ぃi ぅu ぇe ぉo ゃya ゅyu ょyo")
    .split(" ").map((x) => [x[0], x.slice(1)])
);

export function romaji(kana: string | null | undefined): string {
  if (!kana) return "";
  // katakana → hiragana: stessa tabella per tutte e due
  const h = kana.replace(/[\u30A1-\u30F6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  let out = "";
  let raddoppia = false;   // dopo "っ": la consonante si raddoppia, "きっさ" → "kissa"
  for (let i = 0; i < h.length; i++) {
    const c = h[i], dopo = h[i + 1] ?? "";
    if (c === "っ") { raddoppia = true; continue; }
    if (c === "ー") continue;                                         // vocale lunga: "らーめん" → "ramen"
    if (c === "\u3000") { out += " "; continue; }
    let s = SILLABE[c];
    if (s === undefined) { out += c; continue; }                      // lettere latine, numeri...
    if (dopo && "ゃゅょ".includes(dopo) && s.length > 1 && s.endsWith("i")) {  // "きゃ" → "kya", "しょ" → "sho"
      s = s.slice(0, -1) + (/^(sh|ch|j)i$/.test(s) ? SILLABE[dopo].slice(1) : SILLABE[dopo]);
      i++;
    } else if (dopo && "ぁぃぅぇぉ".includes(dopo) && s.length > 1) {          // "ふぁ" → "fa", "てぃ" → "ti"
      s = s.slice(0, -1) + SILLABE[dopo];
      i++;
    }
    if (raddoppia) { s = (s.startsWith("ch") ? "t" : s[0]) + s; raddoppia = false; }
    out += s;
  }
  return out.replace(/\s+/g, " ").trim().replace(/(^|\s)([a-z])/g, (_, a, b) => a + b.toUpperCase());
}

// Le indicazioni per arrivarci: Apple Maps sull'iPhone, Google Maps altrove.
// `dove`: le coordinate, o il nome scritto (es. "Hotel Gracery, Shinjuku") che le mappe cercano da sole
export function indicazioni(dove: { lat: number; lng: number } | string) {
  const d = typeof dove === "string" ? encodeURIComponent(dove) : `${dove.lat},${dove.lng}`;
  return /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)
    ? `https://maps.apple.com/?daddr=${d}`
    : `https://www.google.com/maps/dir/?api=1&destination=${d}`;
}

// Mettendo un posto nel programma: la categoria dell'attività dal tipo di posto
export function categoriaDa(tipo: string | null | undefined): "visita" | "cibo" | "shopping" | "altro" {
  if (!tipo) return "altro";
  if (["Ristorante", "Cibo veloce", "Food court", "Caffè", "Bar", "Pub"].includes(tipo) || Object.values(CUCINE).includes(tipo)) return "cibo";
  if (["Attrazione", "Museo", "Panorama", "Monumento", "Tempio", "Parco", "Giardino"].includes(tipo)) return "visita";
  if (["Centro commerciale", "Grande magazzino", "Souvenir", "Abbigliamento", "Konbini"].includes(tipo)) return "shopping";
  return "altro";
}

// ---------- I consigli con la foto: Wikipedia ----------
// I posti con una pagina Wikipedia intorno a un punto: templi, parchi, musei, vie famose...
// Gratis, senza chiave. Solo posti "famosi": ristoranti e caffè qui non ci sono.

type Pagina = { title: string; index?: number; description?: string; thumbnail?: { source: string }; coordinates?: { lat: number; lon: number }[] };

async function wikipedia(lingua: string, parametri: string): Promise<Pagina[]> {
  const r = await fetch(
    `https://${lingua}.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=pageimages|description|coordinates&piprop=thumbnail&pithumbsize=400&colimit=max&pilimit=max&${parametri}`,
    { signal: AbortSignal.timeout(8000) },
  );
  if (!r.ok) throw new Error("Wikipedia non risponde");
  const d = await r.json();
  return Object.values((d.query?.pages ?? {}) as Record<string, Pagina>);
}

// La foto grande di una città (la Home), dalla sua pagina di Wikipedia in inglese:
// quella italiana a volte mette lo stemma (Tokyo). Il nome è in italiano ("Parigi"),
// quindi prima chiedo a Wikipedia italiana come si chiama la pagina inglese.
// Stemmi, bandiere e cartine sono disegni .svg: quelli non li uso. null = nessuna foto
// Ricordate: la stessa città la chiedono la Home, le cartoline delle città e la sua pagina
const fotoGia = new Map<string, Promise<string | null>>();
export function fotoCitta(nome: string): Promise<string | null> {
  if (!fotoGia.has(nome)) fotoGia.set(nome, cercaFotoCitta(nome));
  return fotoGia.get(nome)!;
}

async function cercaFotoCitta(nome: string): Promise<string | null> {
  try {
    const r = await fetch(
      `https://it.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=langlinks&lllang=en&titles=${encodeURIComponent(nome)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    const it = Object.values(((await r.json()).query?.pages ?? {}) as Record<string, { langlinks?: { "*": string }[] }>)[0];
    const inglese = it?.langlinks?.[0]?.["*"] ?? nome;
    const pagine = await wikipedia("en", `titles=${encodeURIComponent(inglese)}&pithumbsize=1000`);
    const foto = pagine[0]?.thumbnail?.source;
    return foto && !/\.svg/i.test(foto) ? foto : null;
  } catch {
    return null;   // Wikipedia non risponde: la copertina resta nera, va bene lo stesso
  }
}

// Dalla descrizione inglese ("Shinto shrine in Shinjuku, Tokyo, Japan") il tipo in italiano.
// Solo i tipi da visitare: stazioni, aziende, palazzi di uffici, fatti di cronaca... non sono consigli.
// L'ordine conta: "Skyscraper district" è un quartiere, non un panorama
const GENERI: [RegExp, string][] = [
  [/district|neighbou?rhood|quarter/i, "Quartiere"],
  [/shrine/i, "Santuario"], [/temple|pagoda/i, "Tempio"], [/museum|gallery/i, "Museo"],
  [/garden/i, "Giardino"], [/\bpark\b/i, "Parco"], [/castle/i, "Castello"], [/palace/i, "Palazzo"],
  [/church|cathedral|basilica/i, "Chiesa"], [/market/i, "Mercato"], [/street|alley|lane|avenue/i, "Via"],
  [/observ|viewpoint/i, "Panorama"], [/bridge/i, "Ponte"], [/square|plaza|piazza/i, "Piazza"],
  [/statue|sculpture|monument|memorial/i, "Monumento"], [/zoo|aquarium/i, "Zoo e acquari"],
  [/theat|venue|entertainment|concert|hall\b/i, "Spettacolo"], [/^place in/i, "Da vedere"],
  [/shopping|department store|mall/i, "Shopping"], [/beach|lake|mountain|waterfall|island/i, "Natura"],
];
const NO = /former|defunct|dissolved|demolished|disaster|killed|closed|station|railway|company|school|university|hospital/i;

// Una pagina di Wikipedia → un consiglio. null se non è un posto da visitare o non ha foto
export function daWikipedia(p: Pagina): Posto | null {
  const d = p.description || p.title;   // senza descrizione, almeno il nome ("Tokyo Mazu Temple")
  const tipo = GENERI.find(([parole]) => parole.test(d))?.[1];
  const dove = p.coordinates?.[0];
  if (!tipo || NO.test(d) || !p.thumbnail || !dove) return null;
  // Senza descrizione il nome può ingannare ("... Theater" chiuso da anni): solo i tipi sicuri
  if (!p.description && !["Santuario", "Tempio", "Museo", "Parco", "Giardino"].includes(tipo)) return null;
  // "... in Shinjuku, Tokyo, Japan" → "Shinjuku, Tokyo" (senza lo stato, quando c'è altro)
  const parti = (d.split(" in ")[1] ?? "").split(", ").filter(Boolean);
  const zona = parti.slice(0, parti.length > 1 ? Math.min(2, parti.length - 1) : 1).join(", ");
  return { nome: p.title, zona: zona || null, tipo, lat: dove.lat, lng: dove.lon, foto: p.thumbnail.source };
}

// Prima le cose da vedere, poi i quartieri, in fondo gli spettacoli (sale, teatri)
const dopo = (p: Posto) => (p.tipo === "Spettacolo" ? 2 : p.tipo === "Quartiere" ? 1 : 0);

// I consigli intorno a un punto, i più vicini prima. Ricordati: dalla Panoramica alla Mappa non si richiede
const giaChiesti = new Map<string, Promise<Posto[]>>();
export function consigli(dove: { lat: number; lng: number }, raggio = 2000): Promise<Posto[]> {
  const chiave = `${dove.lat.toFixed(3)},${dove.lng.toFixed(3)},${raggio}`;
  if (!giaChiesti.has(chiave)) {
    const domanda = wikipedia("en", `generator=geosearch&ggscoord=${dove.lat}|${dove.lng}&ggsradius=${raggio}&ggslimit=40`)
      .then((pagine) => pagine.sort((a, b) => (a.index ?? 0) - (b.index ?? 0)).map(daWikipedia).filter((p) => !!p).sort((a, b) => dopo(a) - dopo(b)).slice(0, 12));
    domanda.catch(() => giaChiesti.delete(chiave));   // andata male: la prossima volta si riprova
    giaChiesti.set(chiave, domanda);
  }
  return giaChiesti.get(chiave)!;
}

// Il disegno (nome di un'icona) per un posto senza foto: cibo, visita, shopping, o il segnaposto
export function disegnoDi(tipo: string | null | undefined): "cibo" | "visita" | "shopping" | "luogo" {
  const c = categoriaDa(tipo);
  return c === "altro" ? "luogo" : c;
}

// ---------- Photon: i suggerimenti mentre scrivi ----------
// Photon (komoot) usa gli stessi dati di OpenStreetMap ma, a differenza di Nominatim, permette una domanda
// a ogni lettera e capisce i nomi a metà ("fushimi ina" → Fushimi Inari-taisha). Nomi in inglese.
// shortcut: il Photon pubblico è gratis per un uso leggero; con tanti utenti, uno nostro o a pagamento
type RisultatoPhoton = {
  geometry: { coordinates: [number, number] };
  properties: {
    name?: string; osm_key?: string; osm_value?: string; type?: string;
    district?: string; locality?: string; city?: string; county?: string; state?: string; country?: string;
    extent?: [number, number, number, number];   // ovest, nord, est, sud
  };
};

// Una risposta di Photon → il nostro Posto (senza nome non serve)
export function daPhoton({ geometry, properties: p }: RisultatoPhoton): Posto | null {
  if (!p.name) return null;
  const zona = [p.district ?? p.locality, p.city ?? p.county ?? p.state, p.city ? null : p.country].filter((x) => x && x !== p.name);
  const luogo = p.osm_key === "place" || p.osm_key === "boundary";
  return {
    nome: p.name,
    zona: [...new Set(zona)].join(", ") || null,
    tipo: TIPI[p.osm_value ?? ""] ?? TIPI[p.type ?? ""] ?? null,
    lng: geometry.coordinates[0],
    lat: geometry.coordinates[1],
    ...(luogo && p.extent ? { area: [[p.extent[3], p.extent[0]], [p.extent[1], p.extent[2]]] as Posto["area"] } : {}),
  };
}

// I posti che iniziano così, prima quelli vicini a "vicino". Con "dentro" (ovest, sud, est, nord) solo quelli lì dentro
export async function photon(testo: string, opzioni: { vicino?: { lat: number; lng: number } | null; dentro?: [number, number, number, number]; quanti?: number; segnale?: AbortSignal } = {}) {
  const { vicino, dentro, quanti = 6, segnale } = opzioni;
  const parametri = new URLSearchParams({ q: testo, lang: "en", limit: String(quanti) });
  if (vicino) { parametri.set("lat", String(vicino.lat)); parametri.set("lon", String(vicino.lng)); }
  if (dentro) parametri.set("bbox", dentro.map((n) => n.toFixed(5)).join(","));
  const r = await fetch(`https://photon.komoot.io/api/?${parametri}`, { signal: segnale ?? AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("Ricerca non riuscita");
  const posti = ((await r.json()).features as RisultatoPhoton[]).map(daPhoton).filter((p) => !!p);
  // Lo stesso posto due volte (es. il castello come edificio e come area): una volta sola
  const visti = new Set<string>();
  return posti.filter((p) => !visti.has(`${p.nome}|${p.zona}`) && !!visti.add(`${p.nome}|${p.zona}`));
}
