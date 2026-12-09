// Cercare posti veri: "ramen" vicino a Shinjuku, o "cosa c'è da mangiare qui intorno".
// I consigli "da scoprire" con la foto vengono invece da Wikipedia (consigli, più giù).
// Le risposte le dà Nominatim (OpenStreetMap): gratis, nomi in inglese quando ci sono.
// Le sue regole: al massimo una domanda al secondo, e niente suggerimenti a ogni lettera
// (per questo si cerca premendo "Cerca"). shortcut: con tanti utenti o per i suggerimenti
// mentre scrivi, passare a un servizio con chiave (es. Geoapify, LocationIQ, Google Places).

// foto: un'immagine di Wikipedia, se il posto ce l'ha (i ristoranti di solito no)
export type Posto = { nome: string; zona: string | null; tipo: string | null; lat: number; lng: number; foto?: string | null };

// Cosa cercare con "Cosa c'è vicino": nome del bottone → la parola che Nominatim capisce
export const VICINO = [
  { nome: "Mangiare", cerca: "restaurant" },
  { nome: "Caffè", cerca: "cafe" },
  { nome: "Da vedere", cerca: null },   // null = i consigli di Wikipedia, con le foto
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
  hotel: "Hotel", station: "Stazione", city: "Città", town: "Città", suburb: "Quartiere", neighbourhood: "Quartiere", quarter: "Quartiere",
};

type Risultato = {
  lat: string;
  lon: string;
  name?: string;
  type?: string;
  extratags?: { wikipedia?: string };   // es. "en:Hanazono Shrine": da lì la foto
  address?: { suburb?: string; quarter?: string; neighbourhood?: string; city_district?: string; city?: string; town?: string; village?: string; country?: string };
};

// Una risposta di Nominatim → il nostro Posto. Senza nome non serve (una strada qualsiasi)
export function daNominatim(r: Risultato): (Posto & { wiki?: string }) | null {
  if (!r.name) return null;
  const a = r.address ?? {};
  const quartiere = a.suburb ?? a.quarter ?? a.neighbourhood ?? a.city_district;
  const zona = [quartiere, a.city ?? a.town ?? a.village ?? a.country].filter((x) => x && x !== r.name);
  return {
    nome: r.name,
    zona: [...new Set(zona)].join(", ") || null,
    tipo: (r.type && TIPI[r.type]) ?? null,
    lat: Number(r.lat),
    lng: Number(r.lon),
    ...(r.extratags?.wikipedia ? { wiki: r.extratags.wikipedia } : {}),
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
  return posti.map(({ wiki: _, ...p }) => p);
}

// Un riquadro intorno a un punto, di "mezzo lato" gradi (0.01 ≈ 1 km)
const riquadro = (p: { lat: number; lng: number }, mezzo: number) =>
  `${p.lng - mezzo},${p.lat + mezzo},${p.lng + mezzo},${p.lat - mezzo}`;

// I posti che si chiamano così, prima quelli nella zona di "vicino" (se c'è)
export function cercaPosti(testo: string, vicino?: { lat: number; lng: number } | null) {
  const qui = vicino ? `&viewbox=${riquadro(vicino, 0.15)}` : "";
  return nominatim(`limit=6&q=${encodeURIComponent(testo)}${qui}`);
}

// I posti di un tipo nel raggio di circa 1 km
export function postiVicini(dove: { lat: number; lng: number }, cerca: string) {
  return nominatim(`limit=12&bounded=1&viewbox=${riquadro(dove, 0.01)}&q=${encodeURIComponent(cerca)}`);
}

// Le indicazioni per arrivarci: Apple Maps sull'iPhone, Google Maps altrove
export function indicazioni(dove: { lat: number; lng: number }) {
  return /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)
    ? `https://maps.apple.com/?daddr=${dove.lat},${dove.lng}`
    : `https://www.google.com/maps/dir/?api=1&destination=${dove.lat},${dove.lng}`;
}

// Mettendo un posto nel programma: la categoria dell'attività dal tipo di posto
export function categoriaDa(tipo: string | null | undefined): "visita" | "cibo" | "shopping" | "altro" {
  if (!tipo) return "altro";
  if (["Ristorante", "Cibo veloce", "Food court", "Caffè", "Bar", "Pub"].includes(tipo)) return "cibo";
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
