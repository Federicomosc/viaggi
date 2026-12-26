// =============================================================
//  LE FOTO DEI LUOGHI
//  Da un nome scritto da una persona e una posizione alla fotografia giusta: meglio nessuna foto che una sbagliata.
//    chi è il luogo → la voce di Wikipedia col suo nome, poi Wikidata (nome e posizione insieme)
//    la foto        → Wikimedia Commons, solo fotografie libere, con autore e licenza
//  Il nome deve combaciare e la posizione pure: uno solo dei due non basta mai.
//  I nomi li scrivono le persone: nelle copie c'è solo la loro impronta, nei log niente.
// =============================================================

import { createHash } from "node:crypto";
import { chiedi, conCopia, leggiCopie, metri, Muto, salvaCopia } from "./percorsi";
import type { Coordinate } from "./posto";

export type Luogo = { nome: string; xy?: Coordinate; citta?: string; cat?: string; q?: string; file?: string };
export type Foto = { file: string; url: string; w: number; h: number; autore: string; licenza: string; licenzaUrl?: string; pagina: string };
export type Scheda = {
  q?: string; nome?: string; locale?: string; tipo?: string; testo?: string; wiki?: string; sito?: string; commons?: string; foto?: Foto; come: "id" | "luogo";
};

// ---- I nomi ----

// Senza accenti né maiuscole; il giapponese in lettere si scrive in tanti modi: Dōtonbori, Dotombori, Doutonbori
export const piatto = (t: string) => t.normalize("NFD").replace(/([a-z])\p{M}+/giu, "$1").normalize("NFC").toLowerCase()
  .replace(/ou|oo/g, "o").replace(/uu/g, "u").replace(/m(?=[bp])/g, "n");
const parole = (t: string) => piatto(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Che cos'è, detto in tutte le lingue che capitano: "Mercato Nishiki" e "Nishiki Market" sono la stessa cosa, "Himeji" e "Castello di Himeji" no
const GENERI: Record<string, string> = {
  Market: "mercato market mercado marche markt", Park: "parco park parque parc", Garden: "giardino giardini garden gardens jardin jardins jardines", Castle: "castello castle castillo chateau schloss burg",
  Shrine: "santuario shrine", Temple: "tempio temple templo", Museum: "museo museum musee museu", Tower: "torre tower tour turm", Bridge: "ponte bridge pont puente brucke", Lake: "lago lake lac",
  Mountain: "monte mount mt montagna mountain mont", Beach: "spiaggia beach plage playa praia", Station: "stazione station gare bahnhof estacion", Airport: "aeroporto airport aeropuerto", Falls: "cascata cascate falls waterfall waterfalls",
  Cathedral: "cattedrale duomo cathedral catedral cathedrale dom", Church: "chiesa church iglesia eglise igreja kirche", Palace: "palazzo palace palais palacio", Square: "piazza square plaza place platz praca", Pagoda: "pagoda",
  Street: "via strada street calle rue avenue", River: "fiume lungofiume river", Crossing: "incrocio crossing scramble", Island: "isola island", Gate: "porta gate", Quarter: "quartiere district quarter", Forest: "bosco foresta forest grove",
  Stadium: "stadio stadium", Arena: "arena", Theatre: "teatro theatre theater", Library: "biblioteca library", Cemetery: "cimitero cemetery", Aquarium: "acquario aquarium", Zoo: "zoo", Village: "villaggio village", Hill: "collina hill",
  Hotel: "hotel albergo ryokan hostel ostello inn", Restaurant: "ristorante restaurant trattoria", Cafe: "caffe cafe", Port: "porto port harbour harbor", Chinatown: "chinatown",
};
const genere = new Map(Object.entries(GENERI).flatMap(([g, tutte]) => tutte.split(" ").map((p) => [piatto(p), g] as const)));
const TRADUZIONI = new Map(Object.entries({
  internazionale: "international", nazionale: "national", grande: "great", esterno: "outer", vecchio: "old", vecchia: "old", nuovo: "new", bambu: "bamboo", centrale: "central", reale: "royal", imperiale: "imperial",
}).map(([k, v]) => [piatto(k), v]));
const VUOTE = new Set("il lo la i gli le l un uno una di d del dello della dei degli delle da al allo alla ai a in the of and de du des el los las les im am der die das".split(" "));
// In Giappone il nome lo dice già da solo (-ji, -dera, -taisha): qui il genere si può scrivere o no
const DI_TROPPO = new Set(["Shrine", "Temple", "Quarter", "Street"]);

type Parti = { generi: Set<string>; resto: string[] };
function parti(t: string): Parti {
  const generi = new Set<string>(), resto: string[] = [];
  for (const p of parole(t)) {
    const g = genere.get(p);
    if (g) generi.add(g); else if (!VUOTE.has(p)) resto.push(TRADUZIONI.get(p) ?? p);
  }
  return { generi, resto };
}
const stesseParole = (a: string[], b: string[]) => a.join("") === b.join("") || [...a].sort().join("") === [...b].sort().join("");
// Lo stesso nome, parola per parola: la città può esserci o no, il genere deve essere quello
export function combacia(a: string, b: string, citta = ""): boolean {
  const x = parti(a), y = parti(b), dove = new Set(parti(citta).resto), senza = (p: Parti) => p.resto.filter((t) => !dove.has(t));
  const diversi = [...x.generi].filter((g) => !y.generi.has(g)).concat([...y.generi].filter((g) => !x.generi.has(g)));
  if (stesseParole(x.resto, y.resto) && (x.resto.length || x.generi.size) && !diversi.length) return true;
  const xs = senza(x), ys = senza(y);
  if (!stesseParole(xs, ys)) return false;
  return xs.length ? diversi.every((g) => DI_TROPPO.has(g)) : x.generi.size > 0 && !diversi.length;
}

// Scritti da una persona, non nomi di posti: "Pranzo (ramen o soba)", "Riposo in hotel"
const FACCENDE = new Set(("pranzo cena colazione brunch merenda aperitivo spuntino riposo relax pausa tempo libero check checkin checkout out immigrazione dogana controlli sicurezza valigie valigia bagagli bagaglio arrivo partenza ritorno rientro " +
  "trasferimento spostamento viaggio volo treno bus auto taxi metro navetta ritiro riconsegna noleggio passeggiata giro shopping spesa acquisti souvenir notte sera mattina pomeriggio giorno giornata alba tramonto extra piu prima dopo ultimo ultima primo " +
  "con per e o se tra fra fino vista vicino hotel albergo ristorante caffe bar locale locali ramen soba sushi udon pizza mare bagno onsen piscina bici macchina benzina parcheggio pedaggi assicurazione esim biglietti lunch dinner breakfast rest free time").split(" ").map(piatto));
export const faccenda = (nome: string, citta = "") => { const dove = new Set(parole(citta)); return parole(nome).filter((p) => !dove.has(p)).every((p) => FACCENDE.has(p) || VUOTE.has(p) || /^\d+$/.test(p)) && !combacia(nome, citta); };

const maiuscola = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
// Tutti i modi in cui la voce può chiamarsi, dal più preciso. Non si toglie mai il pezzo che dice che cos'è: "Pranzo di manzo di Kobe" non diventa Kobe
export function varianti(nome: string, citta = ""): string[] {
  const pulito = (t: string) => t.replace(/\s+(di notte|al tramonto|all['’]alba|di sera|by night)$/i, "").replace(/\s+/g, " ").trim();
  const senza = pulito(nome.replace(/\s*[([（].*?[)\]）]/g, " ")), pezzi = [pulito(nome), senza];
  for (const lato of [senza, ...senza.split(/\s*[:–—]\s+/)]) pezzi.push(lato, ...lato.split(/\s+(?:e|ed|o|and|&|\/)\s+|\s*[/+]\s*/i).map((p) => p.replace(/^(il|lo|la|i|gli|le|l['’])\s*(?=\p{Lu})/u, "")));
  // Tra parentesi c'è di solito una spiegazione; solo se dice che cos'è ("IG Arena") è un posto
  for (const [, dentro] of nome.matchAll(/[([（](.*?)[)\]）]/g)) if (parti(dentro).generi.size && parti(dentro).resto.length) pezzi.push(pulito(dentro));
  const inglesi = (p: string) => {
    const { generi, resto } = parti(p), [g] = generi, m = p.match(/^(.+?)\s+(?:di|del|dello|della|dei|degli|delle|d['’])\s*(.+)$/i);
    const dilla = (t: string) => t.split(/\s+/).map((w) => TRADUZIONI.get(piatto(w)) ?? w).filter((w) => !genere.has(piatto(w)) && !VUOTE.has(piatto(w))).map(maiuscola).join(" ");
    if (!resto.length && !g) return [];
    const davanti = m ? dilla(m[1]) : "", nomeSuo = m ? dilla(m[2]) : dilla(p), coda = g ? ` ${g}` : "";
    if (!nomeSuo || (!g && !davanti)) return [];
    const forme = [`${nomeSuo} ${davanti ? davanti + " " : ""}`.trim() + coda];
    if (davanti) forme.push(g && citta ? `${citta} ${davanti} ${nomeSuo}${coda}` : `${davanti}${coda} of ${nomeSuo}`);
    return forme;
  };
  const unici = [...new Set(pezzi.filter((p) => p.length > 1 && !faccenda(p, citta)))];
  return [...new Set(unici.flatMap((p) => [p, ...inglesi(p)]))].filter((v) => !/[|#<>[\]{}]/.test(v) && v.length <= 120).slice(0, 8);
}

// ---- Le domande ----

// Wikimedia chiede una domanda alla volta, contate tutte insieme tra i suoi siti: 200 al minuto a chi si presenta con un contatto, 10 agli altri
// (https://www.mediawiki.org/wiki/Wikimedia_APIs/Rate_limits). Per questo si raggruppa tutto il possibile
let coda: Promise<unknown> = Promise.resolve();
type Fine = number;   // l'ora entro cui rispondere
function wiki<T>(host: string, domanda: Record<string, string | number>, fine: Fine): Promise<T> {
  const url = `https://${host}/w/api.php?${new URLSearchParams({ format: "json", formatversion: "2", ...domanda } as Record<string, string>)}`;
  const p = coda.then(async () => {
    const ora = Date.now();
    if (ora > fine - 300) throw new Muto(503, "Tempo finito");
    const dati = await chiedi<T & { error?: { code: string } }>(url, { attesa: Math.min(5000, fine - ora), fila: "wikimedia", passo: 100, pazienza: fine - ora - 300 });
    // I guasti di MediaWiki arrivano con un 200: non vogliono dire "non c'è"
    if (dati.error) { console.warn("Foto:", host, dati.error.code); if (/too-busy/.test(dati.error.code)) occupata.set(host, ora + 45_000); throw new Muto(503, "Le fotografie non arrivano: riprova tra poco"); }
    return dati;
  });
  coda = p.catch(() => {});
  return p;
}
const WIKIDATA = "www.wikidata.org", COMMONS = "commons.wikimedia.org";
const aGruppi = <T>(l: T[], n: number) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

// ---- Chi è: le schede di Wikidata ----

type Nome = { value: string };
type Affermazione = { rank: string; mainsnak: { datavalue?: { value: unknown } }; };
export type Entita = {
  id: string; missing?: unknown; labels?: Record<string, Nome>; descriptions?: Record<string, Nome>; aliases?: Record<string, Nome[]>;
  claims?: Record<string, Affermazione[]>; sitelinks?: Record<string, { title: string }>;
};
export type Voce = {
  q: string; nomi: string[]; nome?: string; locale?: string; tipo?: string; xy?: Coordinate; abitata: boolean; citta: boolean; kmq: number; catena: boolean; ospita: boolean; acqua: boolean;
  foto: string[]; commons?: string; sito?: string; it?: string; en?: string;
};
// La lingua del posto, dal paese: serve solo per il nome scritto sull'insegna
const LINGUE: Record<string, string> = {
  Q17: "ja", Q884: "ko", Q148: "zh", Q865: "zh", Q8646: "zh", Q14773: "zh", Q869: "th", Q881: "vi", Q142: "fr", Q29: "es", Q96: "es", Q414: "es", Q419: "es", Q45: "pt", Q155: "pt", Q183: "de", Q40: "de", Q55: "nl", Q31: "nl",
  Q41: "el", Q229: "el", Q43: "tr", Q159: "ru", Q212: "uk", Q36: "pl", Q213: "cs", Q28: "hu", Q218: "ro", Q219: "bg", Q224: "hr", Q403: "sr", Q215: "sl", Q189: "is", Q20: "no", Q34: "sv", Q35: "da", Q33: "fi", Q79: "ar", Q1028: "ar", Q810: "ar", Q878: "ar", Q801: "he", Q794: "fa", Q668: "hi", Q252: "id",
};
const CHIESTE = [...new Set(["it", "en", "mul", ...Object.values(LINGUE)])].join("|");
// Aziende e catene: la loro foto è di un'altra sede
const CATENE = new Set(["Q507619", "Q18534542", "Q1631129", "Q4830453", "Q6881511", "Q783794", "Q891723", "Q431289", "Q167270", "Q22687", "Q18043413", "Q786820", "Q43229"]);
const ABITATE = new Set(["Q515", "Q3957", "Q532", "Q1549591", "Q494721", "Q1059478", "Q1145012", "Q123705", "Q484170", "Q747074", "Q5119", "Q486972", "Q15284", "Q2983893", "Q1749269", "Q5327704", "Q200250", "Q6256", "Q50337", "Q7930989"]);
const numero = (v: unknown) => Number((v as { amount?: string })?.amount);

export function leggiEntita(e: Entita): Voce {
  // Prima i valori preferiti; quelli ritirati (vecchie sedi, siti chiusi) mai
  const valori = (p: string) => (e.claims?.[p] ?? []).filter((c) => c.rank !== "deprecated").sort((a, b) => Number(b.rank === "preferred") - Number(a.rank === "preferred")).map((c) => c.mainsnak.datavalue?.value).filter((v) => v !== undefined);
  const id = (p: string) => valori(p).map((v) => (v as { id: string }).id), l = e.labels ?? {}, dove = valori("P625")[0] as { latitude: number; longitude: number } | undefined;
  const area = valori("P2046")[0] as { amount: string; unit: string } | undefined, kmq = area ? numero(area) * (area.unit.endsWith("Q712226") ? 1 : area.unit.endsWith("Q35852") ? 0.01 : area.unit.endsWith("Q25343") ? 1e-6 : 0) : 0;
  const it = e.sitelinks?.itwiki?.title, en = e.sitelinks?.enwiki?.title, nome = l.it?.value ?? it ?? l.mul?.value ?? l.en?.value ?? en;
  const lingua = LINGUE[id("P17")[0]], locale = lingua && (l[lingua]?.value ?? (valori("P1705")[0] as { text: string } | undefined)?.text);
  const abitanti = Math.max(0, ...valori("P1082").map(numero).filter(Number.isFinite)), tipi = id("P31"), dice = `${e.descriptions?.en?.value ?? ""} ${e.descriptions?.it?.value ?? ""}`;
  // "Shimoda, Shizuoka" e "Museo Ghibli (Mitaka)" si chiamano anche solo Shimoda e Museo Ghibli
  const titoli = [it, en].flatMap((t) => (t ? [t, t.replace(/\s*\(.*\)$/, ""), t.split(",")[0]] : []));
  const sito = valori("P856").find((v) => typeof v === "string" && v.length <= 500 && /^https?:\/\//i.test(v) && URL.canParse(v)) as string | undefined;
  const commons = (valori("P373")[0] as string | undefined) ?? e.sitelinks?.commonswiki?.title.match(/^Category:(.+)/)?.[1];
  return {
    q: e.id, nomi: [...new Set([...Object.values(l).map((x) => x.value), ...Object.values(e.aliases ?? {}).flat().map((x) => x.value), ...titoli])],
    nome, locale: locale && nome && piatto(locale) !== piatto(nome) ? locale : undefined, tipo: e.descriptions?.it?.value,
    xy: dove && { lat: dove.latitude, lng: dove.longitude }, abitata: abitanti > 0 || tipi.some((t) => ABITATE.has(t)), citta: abitanti > 100_000, kmq: Number.isFinite(kmq) ? kmq : 0,
    catena: tipi.some((t) => CATENE.has(t)), ospita: /\b(hotel|albergo|ryokan|hostel|ostello|inn|resort|lodging|restaurant|ristorante|caff?[eè]|coffee|bar|pub|izakaya|bakery|temple|tempio)\b/i.test(dice), acqua: /\b(river|fiume|canal|canale)\b/i.test(dice),
    foto: valori("P18") as string[], commons, sito, it, en,
  };
}

const eLocale = (l: Luogo) => /hotel|albergo|alloggio|ostello|ristorant|trattoria|osteria|fast food|caff|gelater|\bbar\b|\bpub\b|birreria|panetteria|discoteca|karaoke|minimarket|supermercato|farmacia/i.test(l.cat ?? "");
const eCitta = (l: Luogo) => /citt|tappa/i.test(l.cat ?? "");
// Quanto può stare lontano il punto di Wikidata da quello della persona, in metri
export function vicina(l: Luogo, v: Pick<Voce, "xy" | "abitata" | "citta" | "kmq" | "acqua">, centro?: Coordinate): boolean {
  if (!v.xy) return false;
  if (l.xy) return metri(l.xy, v.xy) <= (eLocale(l) ? 300 : v.acqua ? 30_000 : v.citta || eCitta(l) ? 15_000 : Math.min(15_000, Math.max(v.abitata ? 3000 : 2000, Math.sqrt(v.kmq) * 1200)));
  if (centro) return !eLocale(l) && metri(centro, v.xy) <= 30_000;
  return eCitta(l);   // una città da sola: il titolo della sua voce basta
}

// Quello che Wikimedia ha già detto, per un'ora: una domanda interrotta a metà riprende da dove era, non da capo.
// shortcut: sta nella memoria di una copia del server; se ne girano tante insieme ognuna ha la sua
const saputo = new Map<string, { v: unknown; fino: number }>();
function ricordato<T>(k: string): T | undefined { const r = saputo.get(k); return r && r.fino > Date.now() ? (r.v as T) : undefined; }
function ricorda<T>(k: string, v: T): T {
  saputo.delete(k);
  saputo.set(k, { v, fino: Date.now() + 3_600_000 });
  if (saputo.size > 4000) saputo.delete(saputo.keys().next().value!);
  return v;
}
// Solo le voci che mancano: `prendi` risponde per tutte quelle chieste, anche con null
async function mancanti<T>(che: string, voci: string[], prendi: (g: string[]) => Promise<Map<string, T>>): Promise<Map<string, T>> {
  const esito = new Map<string, T>(), nuove = [...new Set(voci)].filter((k) => { const v = ricordato<{ v: T | null }>(`${che}|${k}`); if (v?.v) esito.set(k, v.v); return !v; });
  for (const g of aGruppi(nuove, 50)) {
    const prese = await prendi(g);
    for (const k of g) { const v = prese.get(k) ?? null; ricorda(`${che}|${k}`, { v }); if (v) esito.set(k, v); }
  }
  return esito;
}
const occupata = new Map<string, number>();   // la ricerca di un sito ha detto «sono occupata»: per un po' non si insiste, le domande sono poche
const cercati = async (sito: string, dati: Record<string, string | number>, fine: Fine): Promise<string[]> => {
  const k = `cerca|${sito}|${JSON.stringify(dati)}`, gia = ricordato<string[]>(k);
  if (!gia && (occupata.get(sito) ?? 0) > Date.now()) throw new Muto(503, "La ricerca è occupata");
  return gia ?? ricorda(k, ((await wiki<Trovate>(sito, { action: "query", list: "search", srprop: "", ...dati }, fine)).query?.search ?? []).map((x) => x.title));
};

type Pagina = { title: string; missing?: boolean; coordinates?: { lat: number; lon: number }[]; pageprops?: { wikibase_item?: string; disambiguation?: string; page_image_free?: string }; extract?: string };
type Rinvio = { from: string; to: string; tofragment?: string };
type Pagine = { query?: { normalized?: Rinvio[]; redirects?: Rinvio[]; pages?: Pagina[] } };
// Le voci con questi titoli: titolo chiesto → scheda, e se ci si è arrivati per un rinvio
type Titolo = { q: string; rinvio: boolean; xy?: Coordinate; foto?: string };
const perTitolo = (lingua: "it" | "en", titoli: string[], fine: Fine) => mancanti<Titolo>(lingua, titoli, async (g) => {
  const { query: r } = await wiki<Pagine>(`${lingua}.wikipedia.org`, { action: "query", redirects: 1, titles: g.join("|"), prop: "pageprops|coordinates", colimit: "max", ppprop: "wikibase_item|disambiguation|page_image_free" }, fine);
  const esito = new Map<string, Titolo>();
  for (const t of g) {
    const n = r?.normalized?.find((x) => x.from === t)?.to ?? t, salto = r?.redirects?.find((x) => x.from === n), p = r?.pages?.find((x) => x.title === (salto?.to ?? n));
    // Un rinvio a un paragrafo parla d'altro: "Omoide Yokochō" dentro la voce di Shinjuku non è una foto di Omoide Yokochō
    if (!p?.pageprops?.wikibase_item || p.pageprops.disambiguation !== undefined || salto?.tofragment) continue;
    const c = p.coordinates?.[0];
    esito.set(t, { q: p.pageprops.wikibase_item, rinvio: !!salto, xy: c && { lat: c.lat, lng: c.lon }, foto: p.pageprops.page_image_free });
  }
  return esito;
});
const entita = (ids: string[], fine: Fine) => mancanti<Voce>("voce", ids, async (g) => {
  const { entities } = await wiki<{ entities?: Record<string, Entita> }>(WIKIDATA, { action: "wbgetentities", ids: g.join("|"), props: "labels|aliases|descriptions|claims|sitelinks", languages: CHIESTE, sitefilter: "itwiki|enwiki|commonswiki" }, fine);
  // La chiave è quella chiesta anche quando la scheda è stata unita a un'altra
  return new Map(Object.entries(entities ?? {}).flatMap(([q, e]) => ("missing" in e ? [] : [[q, leggiEntita(e)] as const])));
});

// ---- Le fotografie ----

type Testi = Record<string, { value: string } | undefined>;
export type Immagine = { title: string; missing?: boolean; coordinates?: { lat: number; lon: number }[]; imageinfo?: { url: string; width: number; height: number; mime: string; thumburl?: string; thumbwidth?: number; thumbheight?: number; descriptionurl: string; extmetadata?: Testi }[] };
const INFO = { prop: "imageinfo|coordinates", colimit: "max", iiprop: "url|size|mime|extmetadata", iiurlwidth: 330, iiextmetadatalanguage: "it", iiextmetadatafilter: "Artist|Attribution|LicenseShortName|LicenseUrl|License|Categories|Assessments" };

const NOMINATE: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
// L'autore arriva come un pezzo di pagina web: si tiene solo quello che si legge
export const pulisciAutore = (t = "") => t.replace(/<(style|script)\b.*?<\/\1>/gis, "").replace(/<[^>]*>/g, " ")
  .replace(/&#(x?)([\da-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c > 31 && c < 0x110000 ? String.fromCodePoint(c) : " "; }).replace(/&(\w+);/g, (t, n) => NOMINATE[n] ?? t)
  .replace(/\s+/g, " ").replace(/ ([,.;:)])/g, "$1").trim().slice(0, 120);

const NON_FOTO = /\b(logos?|maps?|mappa|cartina|karte|plan|floorplan|locator|flags?|bandiera|stemma|emblem|coat of arms|seal|symbol|icon|collages?|montages?|diagram|chart|poster|flyer|tickets?|stamps?|screenshot|scan|signs?|signboard|plaques?|targa|manhole|menu|toilets?|timetable|map of|qr code|drawing|ukiyo|hiroshige|hokusai|painting|postcard|engraving|illustration)\b|地図|路線図|看板|案内図/i;
const NON_FOTO_CAT = /\b(maps? (of|in|showing)|collages?|montages?|logos?|coats? of arms|diagrams|floor plans|(information|sign) ?boards?|signs in|signs at|plaques|posters|drawings|paintings|postcards|ukiyo-e|engravings|screenshots|satellite pictures|aerial photographs? .*(gsi|ministry of land)|manhole covers|seals of|flags of|tickets|menus)\b/i;
const valore = (i: Immagine, k: string) => i.imageinfo?.[0].extmetadata?.[k]?.value ?? "";
// Una fotografia vera, libera e abbastanza grande
export function buona(i: Immagine): boolean {
  const f = i.imageinfo?.[0];
  return !!f && /^image\/(jpeg|png|webp)$/.test(f.mime) && Math.min(f.width, f.height) >= 300 && f.width >= 400 && f.width / f.height <= 4 && !NON_FOTO.test(i.title.replaceAll("_", " ")) &&
    !valore(i, "Categories").split("|").some((c) => NON_FOTO_CAT.test(c)) && !!valore(i, "LicenseShortName") && !/fair use|non-free|copyrighted|all rights/i.test(valore(i, "LicenseShortName"));
}
// Tra più foto dello stesso posto: prima quelle premiate, orizzontali e grandi; le vecchie e i dettagli in fondo
export function punteggio(i: Immagine): number {
  const f = i.imageinfo![0], c = `${i.title}|${valore(i, "Categories")}`, forma = f.width / f.height;
  return (forma >= 1.2 && forma <= 2.2 ? 4 : forma >= 1 ? 2 : 0) + (/quality|featured|valued/.test(valore(i, "Assessments")) ? 3 : 0) + (f.width >= 1600 ? 1 : 0) + (/image\/jpeg/.test(f.mime) ? 1 : 0) -
    (/black and white|in 1[89]\d\d|\b1[89]\d\d\b.*photographs|interior|people|food|dishes|closed|construction|night|train|bus(es)?\b/i.test(c) ? 2 : 0);
}
export function leggiFoto(i: Immagine): Foto {
  const f = i.imageinfo![0], licenza = pulisciAutore(valore(i, "LicenseShortName")), indirizzo = valore(i, "LicenseUrl").replace(/^\/\//, "https://").replace(/^http:/, "https:");
  const libera = /^(cc0|pd\b|public domain|dominio pubblico|pubblico dominio)|cc-zero/i.test(licenza) || /^(cc0|pd)/i.test(valore(i, "License"));
  return {
    // L'indirizzo pulito: in coda Commons ci mette un segno per contare chi chiama
    file: i.title.replace(/^[^:]+:/, ""), url: (f.thumburl ?? f.url).split("?")[0], w: f.width, h: f.height,   // dell'originale: il telefono sa così quale misura chiedere
    autore: pulisciAutore(valore(i, "Attribution")) || pulisciAutore(valore(i, "Artist")) || "Autore non indicato",
    licenza: libera ? (/cc0|zero/i.test(licenza + valore(i, "License")) ? "CC0" : "Pubblico dominio") : licenza, licenzaUrl: /^https:\/\//.test(indirizzo) && URL.canParse(indirizzo) ? indirizzo : undefined, pagina: f.descriptionurl,
  };
}

type Immagini = { query?: { normalized?: Rinvio[]; redirects?: Rinvio[]; pages?: Immagine[] } };
const immagini = (file: string[], fine: Fine) => mancanti<Immagine>("file", file, async (g) => {
  const { query: r } = await wiki<Immagini>(COMMONS, { action: "query", redirects: 1, titles: g.map((f) => `File:${f}`).join("|"), ...INFO }, fine), esito = new Map<string, Immagine>();
  for (const f of g) {
    let t = `File:${f}`;
    for (const salti of [r?.normalized, r?.redirects]) t = salti?.find((x) => x.from === t)?.to ?? t;
    const i = r?.pages?.find((x) => x.title === t);
    if (i) esito.set(f, i);
  }
  return esito;
});
const dentroCategoria = async (c: string, fine: Fine) => ricordato<Immagine[]>(`dentro|${c}`) ??
  ricorda(`dentro|${c}`, (await wiki<Immagini>(COMMONS, { action: "query", generator: "categorymembers", gcmtitle: `Category:${c}`, gcmtype: "file", gcmlimit: 50, ...INFO }, fine)).query?.pages ?? []);
const inFila = (l: Immagine[]) => l.filter(buona).sort((a, b) => punteggio(b) - punteggio(a));

// ---- Dal luogo alla sua scheda ----

// Frasi intere, senza le parentesi con gli ideogrammi e la pronuncia
export function accorcia(t = "", massimo = 300): string | undefined {
  let pulito = t;
  for (let prima = ""; prima !== pulito;) { prima = pulito; pulito = pulito.replace(/\s*\([^()]*\)/g, (p) => (/[^\p{Script=Latin}\P{L}]|giappones|cinese|corean|lett\.|pronuncia|ascolta|AFI|in inglese/iu.test(p) ? "" : p.replace("(", "\u0001").replace(")", "\u0002"))); }
  pulito = pulito.replaceAll("\u0001", "(").replaceAll("\u0002", ")").replace(/\s+/g, " ").replace(/ ([,.;:])/g, "$1").trim();
  let esito = "";
  // Un punto dopo un'iniziale o un'abbreviazione non finisce la frase
  for (const frase of pulito.split(/(?<=\p{L}{3,}[)"»]?[.!?])\s+(?=\p{Lu})/u)) { if ((esito + " " + frase).trim().length > massimo) break; esito = `${esito} ${frase}`.trim(); }
  return /[.!?]$/.test(esito) ? esito : undefined;
}

const citato = (v: string) => `"${v.replace(/["\\]/g, " ")}"`;
// Le ricerche insieme, finché ci stanno: Wikimedia taglia a 300 caratteri
function domande(nomi: string[][], massimo = 260): string[] {
  const esito: string[] = [];
  for (const n of [...new Set(nomi.flat().map(citato))]) {
    const ultima = esito.at(-1);
    if (ultima && ultima.length + n.length + 4 <= massimo) esito[esito.length - 1] = `${ultima} OR ${n}`; else esito.push(n);
  }
  return esito;
}
type Trovate = { query?: { search?: { title: string }[] } };

type Caso = { l: Luogo; nomi: string[]; centro?: Coordinate; voce?: Voce; come: "id" | "luogo"; file: string[]; foto?: Immagine; sospeso?: boolean; pronto?: boolean };
const dove = (c: Caso) => c.l.xy ?? c.centro;

// null = non c'è; undefined = non si è fatto in tempo a saperlo
async function risolvi(luoghi: Luogo[], fine: Fine): Promise<(Scheda | null | undefined)[]> {
  const casi: Caso[] = luoghi.map((l) => ({ l, nomi: faccenda(l.nome, l.citta) && !eCitta(l) ? [] : varianti(l.nome, l.citta), come: l.q || l.file ? "id" : "luogo", file: l.file ? [l.file] : [] }));
  // Un pezzo che non risponde ferma solo i luoghi che ne avevano bisogno
  const prova = async (chi: Caso[], fai: () => Promise<void>) => { if (chi.length) await fai().catch((e) => { if (!(e instanceof Muto)) throw e; for (const c of chi) c.sospeso = true; }); };
  const cerca = () => casi.filter((c) => !c.voce && !c.sospeso && c.nomi.length);

  await prova(casi.filter((c) => c.l.q), async () => {
    const schede = await entita(casi.flatMap((c) => c.l.q ?? []), fine);
    // Nelle etichette di OpenStreetMap al posto del negozio c'è a volte la sua catena
    for (const c of casi) { const v = c.l.q ? schede.get(c.l.q) : undefined; if (v && !v.catena && (!c.l.xy || !v.xy || metri(c.l.xy, v.xy) <= 15_000)) c.voce = v; }
  });

  // Le voci di Wikipedia col suo nome; per chi non ha una posizione anche quella della città, che la voce deve stare lì vicino
  for (const lingua of ["en", "it"] as const) await prova(cerca(), async () => {
    const chi = cerca(), citta = new Map(chi.filter((c) => !c.l.xy && !c.centro && c.l.citta && !eCitta(c.l)).map((c) => [c, varianti(c.l.citta!).slice(0, 3)]));
    const titoli = [...new Set([...[...citta.values()].flat(), ...Array.from({ length: 8 }, (_, i) => chi.flatMap((c) => c.nomi[i] ?? [])).flat()])].slice(0, 50);
    const voci = await perTitolo(lingua, titoli, fine);
    for (const [c, nomi] of citta) c.centro = nomi.map((n) => voci.get(n)?.xy).find(Boolean);
    const candidati = chi.map((c) => c.nomi.flatMap((n) => { const v = voci.get(n); return v && (!v.xy || !dove(c) || metri(dove(c)!, v.xy) <= 30_000) ? [{ n, ...v }] : []; }));
    const schede = await entita(candidati.flat().map((v) => v.q), fine);
    chi.forEach((c, i) => {
      for (const { n, q, rinvio, xy, foto } of candidati[i]) {
        const v = schede.get(q);
        if (!v) continue;
        v.xy ??= xy;
        if (!giusta(c, v, n, rinvio)) continue;
        c.voce = v;
        if (foto) c.file.push(foto);
        break;
      }
    });
  });

  const testi = new Map<string, string>();
  const completa = async () => {
    // Le immagini scelte da chi ha scritto le voci; se non vanno bene, le foto della categoria del posto
    const pronti = casi.filter((c) => (c.voce || c.file.length) && !c.sospeso && !c.pronto), senzaFoto = pronti.filter((c) => !c.foto);
    await prova(senzaFoto, async () => {
      for (const c of senzaFoto) c.file.push(...(c.voce?.foto ?? []));
      const info = await immagini(senzaFoto.flatMap((c) => c.file.slice(0, 4)), fine);
      for (const c of senzaFoto) {
        const l = c.file.slice(0, 4).flatMap((f) => info.get(f) ?? []);
        // Quella indicata per nome vale anche se il titolo sembra una mappa: l'ha scelta una persona
        c.foto = (c.l.file && info.get(c.l.file)?.imageinfo ? info.get(c.l.file) : undefined) ?? l.find(buona);
        if (!c.foto && c.voce?.commons) await prova([c], async () => { [c.foto] = inFila(await dentroCategoria(c.voce!.commons!, fine)); });
      }
    });
    const conTesto = pronti.filter((c) => c.voce?.it && !c.sospeso);
    await prova(conTesto, async () => {
      for (const [t, x] of await mancanti("testo", conTesto.map((c) => c.voce!.it!), async (g) => {
        const { query: r } = await wiki<Pagine>("it.wikipedia.org", { action: "query", titles: g.join("|"), prop: "extracts", exintro: 1, explaintext: 1, exlimit: "max" }, fine);
        return new Map((r?.pages ?? []).flatMap((p) => (p.extract ? [[p.title, p.extract] as const] : [])));
      })) testi.set(t, x);
    });
    for (const c of pronti) c.pronto = true;
  };

  // Chi è già stato riconosciuto è pronto subito, senza aspettare i più difficili
  await completa();

  // Gli altri: nome e posizione insieme su Wikidata, in una domanda sola per zona
  for (let resto = cerca().filter(dove); resto.length;) {
    const centro = dove(resto[0])!, qui = resto.filter((c) => metri(centro, dove(c)!) <= 15_000);
    resto = resto.filter((c) => !qui.includes(c));
    await prova(qui, async () => {
      const ids: string[] = [];
      for (const d of domande(qui.map((c) => c.nomi.slice(0, 5)))) ids.push(...await cercati(WIKIDATA, { srlimit: 30, srsearch: `nearcoord:${qui.some((c) => !c.l.xy) ? 45 : 20}km,${centro.lat.toFixed(3)},${centro.lng.toFixed(3)} ${d}` }, fine));
      const schede = [...(await entita(ids.filter((q) => /^Q\d+$/.test(q)), fine)).values()];
      for (const c of qui) c.voce = c.nomi.flatMap((n, i) => schede.filter((v) => giusta(c, v, n, false)).map((v) => ({ v, voto: i * 10 + (v.foto.length ? 0 : 3) + metri(dove(c)!, v.xy!) / 1000 }))).sort((a, b) => a.voto - b.voto)[0]?.v;
    });
  }

  // Chi non ha una voce può avere una categoria di foto su Commons: il nome deve combaciare, e almeno una foto dev'essere stata scattata lì
  const senza = casi.filter((c) => !c.voce && !c.sospeso && c.nomi.length && dove(c) && !eLocale(c.l));
  await prova(senza, async () => {
    const categorie: string[] = [];
    for (const d of domande(senza.map((c) => c.nomi.slice(0, 3)))) categorie.push(...(await cercati(COMMONS, { srnamespace: 14, srlimit: 50, srsearch: d }, fine)).map((t) => t.replace(/^Category:/, "")));
    for (const c of senza) {
      const sue = categorie.filter((k) => c.nomi.some((n) => [k, k.split(",")[0], k.replace(/\s*\(.*\)$/, "")].some((t) => combacia(n, t, c.l.citta)))).slice(0, 2);
      await prova([c], async () => {
        for (const k of sue) {
          const foto = await dentroCategoria(k, fine);
          const quanto = (f: Immagine) => (f.coordinates?.[0] ? metri(dove(c)!, { lat: f.coordinates[0].lat, lng: f.coordinates[0].lon }) : undefined);
          // Solo le foto scattate lì: una catena ha una categoria sola per tutte le sue sedi. Prima quelle col nome del posto: le altre possono essere un dettaglio (un coltello al mercato)
          const parole = piatto(k).split(" ").filter((p) => p.length > 3), sua = (f: Immagine) => Number(parole.some((p) => piatto(f.title).includes(p)));
          const altrove = foto.some((f) => (quanto(f) ?? 0) > 30_000), qui = foto.filter((f) => (quanto(f) ?? Infinity) <= (c.l.xy ? 1000 : 30_000));
          // Se la categoria è di un posto solo, vale anche una foto senza posizione che porta il suo nome
          if (qui.length && !altrove) qui.push(...foto.filter((f) => quanto(f) === undefined && sua(f)));
          [c.foto] = inFila(qui).sort((a, b) => sua(b) - sua(a));
          if (c.foto) { c.voce = { q: "", nomi: [], abitata: false, citta: false, kmq: 0, catena: false, ospita: false, acqua: false, foto: [], commons: altrove ? undefined : k }; break; }
        }
      });
    }
  });

  await completa();

  return casi.map((c) => {
    if (c.sospeso) return undefined;
    const v = c.voce;
    if (!v && !c.foto) return null;
    const lingua = v?.it ? "it" : "en", titolo = v?.it ?? v?.en;
    return {
      q: v?.q || undefined, nome: v?.nome, locale: v?.locale, tipo: v?.tipo && maiuscola(v.tipo), testo: v?.it ? accorcia(testi.get(v.it)) : undefined,
      wiki: titolo && `https://${lingua}.wikipedia.org/wiki/${encodeURIComponent(titolo.replaceAll(" ", "_"))}`, sito: v?.sito, commons: v?.commons, foto: c.foto && leggiFoto(c.foto), come: c.come,
    };
  });
}

// La voce è proprio quel posto? Il nome (o un rinvio di Wikipedia, che è un altro nome) e la posizione
function giusta(c: Caso, v: Voce, nome: string, rinvio: boolean): boolean {
  if (v.catena || !vicina(c.l, v, c.centro) || (eLocale(c.l) && !v.ospita)) return false;
  if (c.l.cat === "pasto" && v.ospita && !(c.l.xy && metri(c.l.xy, v.xy!) <= 300)) return false;   // se è proprio un locale, dev'essere quello
  return v.nomi.some((n) => combacia(nome, n, c.l.citta)) || (rinvio && !v.abitata && !eLocale(c.l));
}

// ---- Le tre domande del telefono ----

const TEMPO = 7500, TROVATA = 60, NON_CE = 7;
// La versione cambia quando cambiano le regole: le risposte di prima non valgono più
const chiave = (che: string, dati: unknown) => `foto|${che}|${createHash("sha256").update(JSON.stringify([4, dati])).digest("hex")}`;
const intorno = (p?: Coordinate) => p && [p.lat.toFixed(3), p.lng.toFixed(3)];
const chiaveLuogo = (l: Luogo) => chiave("luogo", [piatto(l.nome).trim(), intorno(l.xy), piatto(l.citta ?? ""), eLocale(l), eCitta(l), l.q, l.file]);

export async function schede(luoghi: Luogo[]): Promise<{ luoghi: (Scheda | null)[]; dopo?: number[] }> {
  const chiavi = luoghi.map(chiaveLuogo), copie = await leggiCopie<Scheda | null>([...new Set(chiavi)]), esito = new Map<string, Scheda | null | undefined>();
  for (const [k, c] of copie) if (c.giorni < (c.dati ? TROVATA : NON_CE)) esito.set(k, c.dati);
  const mancano = [...new Set(chiavi)].filter((k) => !esito.has(k));
  // Quelli già pronti partono subito: chi li aspetta non deve aspettare anche gli sconosciuti, che il telefono richiede da soli
  if (mancano.length && !esito.size) {
    const nuove = await risolvi(mancano.map((k) => luoghi[chiavi.indexOf(k)]), Date.now() + TEMPO);
    await Promise.all(mancano.map((k, i) => {
      // Il servizio non risponde: la copia vecchia è meglio di niente
      esito.set(k, nuove[i] === undefined ? copie.get(k)?.dati : nuove[i]);
      return nuove[i] === undefined ? undefined : salvaCopia(k, nuove[i]);
    }));
  }
  // `dopo`: i posti di cui non si sa ancora niente, da richiedere. Gli altri senza scheda non ce l'hanno, e non si richiedono
  const dopo = chiavi.flatMap((k, i) => (esito.get(k) === undefined ? [i] : []));
  return { luoghi: chiavi.map((k) => esito.get(k) ?? null), ...(dopo.length && { dopo }) };
}

const tante = (l: Immagine[], quante: number) => {
  const viste = new Set<string>();
  return inFila(l).filter((i) => !viste.has(i.title) && viste.add(i.title)).slice(0, quante).map(leggiFoto);
};
const durata = (d: { foto: Foto[] }) => (d.foto.length ? TROVATA : NON_CE);

export type DaGalleria = { q?: string; commons?: string; wiki?: { lingua: string; titolo: string }; file?: string };
export function galleria(d: DaGalleria): Promise<{ foto: Foto[] }> {
  return conCopia(chiave("galleria", d), durata, async () => {
    const fine = Date.now() + TEMPO, v = d.q ? (await entita([d.q], fine)).get(d.q) : undefined, sue = [...new Set([d.file, ...(v?.foto ?? [])].flatMap((f) => f ?? []))].slice(0, 5);
    const prime = sue.length ? [...(await immagini(sue, fine)).values()].filter((i) => buona(i)) : [];
    const categoria = d.commons ?? v?.commons, altre = categoria ? await dentroCategoria(categoria, fine) : [];
    const [lingua, titolo] = d.wiki ? [d.wiki.lingua, d.wiki.titolo] : v?.it ? ["it", v.it] : ["en", v?.en];
    if (altre.filter(buona).length < 12 && titolo) altre.push(...((await wiki<Immagini>(`${lingua}.wikipedia.org`, { action: "query", generator: "images", titles: titolo, gimlimit: 50, redirects: 1, ...INFO }, fine)).query?.pages ?? []).filter((i) => i.imageinfo?.[0].descriptionurl.startsWith("https://commons.")));
    const prima = prime.map(leggiFoto), gia = new Set(prima.map((f) => f.file));
    return { foto: [...prima, ...tante(altre, 12 + gia.size).filter((f) => !gia.has(f.file))].slice(0, 12) };
  });
}

export function cercaFoto(testo: string, xy?: Coordinate): Promise<{ foto: Foto[] }> {
  return conCopia(chiave("cerca", [piatto(testo).trim(), intorno(xy)]), durata, async () => {
    const fine = Date.now() + TEMPO, trovate: Immagine[] = [];
    const cerca = async (q: string) => { trovate.push(...((await wiki<Immagini>(COMMONS, { action: "query", generator: "search", gsrnamespace: 6, gsrlimit: 40, gsrsearch: `filetype:bitmap ${q}`, ...INFO }, fine)).query?.pages ?? [])); };
    const parole = testo.replace(/[^\p{L}\p{N}' -]/gu, " ").replace(/\s-/g, " ").trim();
    try {
      if (xy) await cerca(`nearcoord:3km,${xy.lat.toFixed(3)},${xy.lng.toFixed(3)} ${parole}`);
      if (trovate.filter(buona).length < 18) await cerca(parole);
    } catch (e) {
      if (trovate.length) return { foto: tante(trovate, 18) };
      if (!(e instanceof Muto) || Date.now() > fine - 1000) throw e;
      // La ricerca tra i file ogni tanto è troppo occupata: quella tra le categorie risponde
      for (const c of await cercati(COMMONS, { srnamespace: 14, srlimit: 3, srsearch: parole }, fine)) trovate.push(...await dentroCategoria(c.replace(/^Category:/, ""), fine));
    }
    return { foto: tante(trovate, 18) };
  });
}
