// Una copia per quando non c'è rete è buona solo se: la risposta viene dal server adesso, il postino dice di averla scritta, e riletta è quella.
import { chiediFresco } from "./api";
import { leggiCopia } from "./copie";
import type { ErroreServer } from "./errore";

const SCADE = 8_000;   // quanto si aspetta la conferma di una scrittura
const esiti = new Map<string, (scritta: boolean) => void>();
globalThis.navigator?.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tentativo) esiti.get(e.data.tentativo)?.(!!e.data.salvata); });

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- le risposte del server */
export type Aggiornamento = { stato: "aggiornata" | "non scritta" | "rete" | "senza postino"; dati?: any; fuori?: boolean };
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export async function aggiornaCopia(uid: string, url: string, buona = (copia: any, dati: any) => JSON.stringify(copia) === JSON.stringify(dati)): Promise<Aggiornamento> {
  if (!navigator.serviceWorker?.controller) return { stato: "senza postino" };
  const tentativo = crypto.randomUUID(), scritta = new Promise<boolean>((ok) => { esiti.set(tentativo, ok); });
  try {
    const dati = await chiediFresco(url, tentativo);
    if (!(await Promise.race([scritta, new Promise<boolean>((ok) => setTimeout(() => ok(false), SCADE))]))) return { stato: "non scritta", dati };
    const copia = await (await leggiCopia(uid, url))?.json().catch(() => null);
    return { stato: copia && buona(copia, dati) ? "aggiornata" : "non scritta", dati };
  } catch (e) {
    return { stato: "rete", fuori: (e as ErroreServer).fuori };
  } finally {
    esiti.delete(tentativo);
  }
}
// Il viaggio giusto, e non più vecchio di quello appena letto: un'altra scheda può averne già scritto uno più nuovo
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export const viaggioBuono = (copia: any, dati: any) => copia.trip?.id === dati.trip?.id && String(copia.trip.cambiato) >= String(dati.trip.cambiato);

// ---- I pezzi dell'app. Il sito, a chi chiede un pezzo che non c'è più, risponde con la pagina iniziale e «200»: una pagina al posto del codice non è un pezzo
const APP = "kippu-app";
const buono = (r?: Response | null) => !!r?.ok && !(r.headers.get("content-type") ?? "").startsWith("text/html");
export async function tieniPezzo(c: Cache, u: string) {
  if (buono(await c.match(u, { ignoreVary: true }))) return true;
  const r = await fetch(u, { cache: "no-cache" }).catch(() => undefined);
  if (!buono(r)) return false;
  return c.put(u, r!).then(() => true, () => false);
}
// Quali servono lo dice la pagina in copia, che è quella che si aprirà: lei nomina il codice, e il codice nomina il resto
const PER_LA_MAPPA = /\/(maplibre|atlas)[\w-]*\./, NON_ALL_AVVIO = /\/(calendario|notifiche|aeroporti)-/;
async function pezziDellaPagina(c: Cache) {
  const pagina = await (await c.match("/", { ignoreVary: true }))?.text();
  const trova = (t: string) => [...t.matchAll(/\/assets\/[\w.-]+?\.(?:m?js|css)\b/g)].map((m) => m[0]).filter((u) => !NON_ALL_AVVIO.test(u));
  const primi = trova(pagina ?? ""), tutti = new Set(primi);
  for (const u of primi) if (u.endsWith(".js")) for (const v of trova((await (await c.match(u, { ignoreVary: true }))?.text()) ?? "")) tutti.add(v);
  return { pagina: primi.length > 0, avvio: [...tutti].filter((u) => !PER_LA_MAPPA.test(u)), mappa: [...tutti].filter((u) => PER_LA_MAPPA.test(u)) };
}
export async function scaricaPezzi() {
  const c = await caches.open(APP), r = await fetch("/", { cache: "no-cache" }).catch(() => undefined);
  const pagina = r?.ok ? await r.clone().text() : "";
  if (pagina.includes('id="app"')) await c.put("/", r!).catch(() => {});
  for (let giro = 0; giro < 2; giro++) {   // al primo si scarica il codice, che nomina gli altri
    const { avvio, mappa } = await pezziDellaPagina(c);
    for (const u of [...avvio, ...mappa]) await tieniPezzo(c, u);
  }
}

// ---- Pronto senza rete: una voce per ogni cosa che serve a riaprire l'app su questo viaggio, rilette una per una
export type Voce = { stato: "disponibile" | "vecchia" | "manca" | "ignoto"; quando?: number };
export type Prontezza = Record<"app" | "profilo" | "elenco" | "dettaglio" | "mappa", Voce>;
// `versione`: quella che il server ci ha dato per ultima. `falliti`: gli indirizzi che si è appena provato ad aggiornare, senza riuscirci
export async function prontezza(uid: string, id: string, versione = "", falliti = new Set<string>()): Promise<Prontezza> {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const dato = async (u: string, buona: (d: any) => boolean, recente: (d: any) => boolean = () => true): Promise<Voce> => {
    const r = await leggiCopia(uid, u), d = await r?.json().catch(() => null);
    if (!r || !d || !buona(d)) return { stato: "manca" };
    return { stato: falliti.has(u) || !recente(d) ? "vecchia" : "disponibile", quando: Number(r.headers.get("x-salvato")) || undefined };
  };
  const sicura = (v: Promise<Voce>) => v.catch((): Voce => ({ stato: "ignoto" }));
  const pezzi = globalThis.caches ? (async () => { const c = await caches.open(APP); return { c, ...(await pezziDellaPagina(c)), postino: !!(await navigator.serviceWorker?.getRegistration())?.active }; })() : Promise.reject(new Error("qui le copie non ci sono"));
  const ciSono = async (quali: "avvio" | "mappa"): Promise<Voce> => {
    const p = await pezzi;
    const tutti = p.postino && p.pagina && p[quali].length > 0 && (await Promise.all(p[quali].map(async (u) => buono(await p.c.match(u, { ignoreVary: true }))))).every(Boolean);
    return { stato: tutti ? "disponibile" : "manca" };
  };
  const [app, profilo, elenco, dettaglio, mappa] = await Promise.all([
    ciSono("avvio"), dato("/api/me", (d) => typeof d.email === "string"),
    dato("/api/trips", (d) => Array.isArray(d) && d.some((t) => String(t.id) === id)),
    dato(`/api/trips/${id}/tutto`, (d) => String(d.trip?.id) === id && Array.isArray(d.bookings), (d) => String(d.trip.cambiato) >= versione),
    ciSono("mappa"),
  ].map(sicura));
  return { app, profilo, elenco, dettaglio, mappa };
}
