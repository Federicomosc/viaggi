// Le modifiche non ancora arrivate al server, tenute sul telefono (IndexedDB): se chiudi l'app senza rete, alla prossima apertura ripartono.
// Una voce per persona, per viaggio e per scheda: due schede aperte insieme non si cancellano le modifiche a vicenda.
// Quelle di una scheda chiusa le prende la prima che si apre. Se il telefono non lascia scrivere (es. navigazione privata) `tieni` dice false.
// `confermato`: il server ha già tutto, ma la copia per quando non c'è rete è ancora quella di prima (main.ts, riconcilia): serve solo a riaprire, non si rimanda niente.
import { delMany, get, keys, set } from "idb-keyval";
import { inOrdine } from "./copie";
import type { Ripresa } from "./sincro.ts";

export type Sospeso = Ripresa & { versione: string; confermato?: boolean; quando?: number };
const scheda = crypto.randomUUID(), aperta = (s: string) => `kippu-scheda-${s}`;
void navigator.locks?.request(aperta(scheda), () => new Promise(() => {}));   // il browser lo lascia da solo quando la scheda si chiude
const inizio = (uid: string, id = "") => `kippu-sospeso-${uid}-${id}`;
const mia = (uid: string, id: string) => `${inizio(uid, id)}~${scheda}`;
const tutte = (uid: string) => keys<string>().then((k) => k.filter((x) => typeof x === "string" && x.startsWith(inizio(uid))), () => [] as string[]);
const di = (uid: string, k: string) => k.slice(inizio(uid).length).split("~") as [string, string?];   // [viaggio, scheda]; senza scheda = il formato di una volta

// ---- Questa scheda può ancora scrivere? Non dopo che da un'altra sei uscito (anche se sei rientrato) o hai lasciato il viaggio. Come per le copie (copie.ts),
// ma qui i segni stanno in localStorage, che c'è sempre: se il telefono butta le copie per far spazio, le modifiche si devono poter scrivere lo stesso
const SESSIONE = "kippu-sessione", via = (id: string) => `kippu-via-${id}`, visti = new Map<string, string | null>();
let sessione: string | null = null;
export function apriSessione() {
  try { if (!localStorage.getItem(SESSIONE)) localStorage.setItem(SESSIONE, crypto.randomUUID()); } catch { /* telefono pieno: si va avanti senza */ }
  sessione = localStorage.getItem(SESSIONE);
}
export const conosci = (id: string) => void visti.set(id, localStorage.getItem(via(id)));
export const segnaVia = (id: string) => { try { localStorage.setItem(via(id), crypto.randomUUID()); } catch { /* le code si cancellano comunque */ } };
export const ancoraMio = (id: string) => localStorage.getItem(SESSIONE) === sessione && localStorage.getItem(via(id)) === (visti.get(id) ?? null);

// Una scrittura alla volta: l'ultima versione è sempre quella che resta
let coda: Promise<unknown> = Promise.resolve();
const inFila = <T>(fai: () => Promise<T>) => {
  const p = coda.then(fai);
  coda = p.catch(() => {});
  return p;
};
export const tieni = (uid: string, id: string, s: Sospeso) =>
  inFila(() => inOrdine("shared", async () => ancoraMio(id) && (await set(mia(uid, id), s), true))).catch(() => false);
export const scorda = (uid: string, id: string) => inFila(() => delMany([mia(uid, id)])).catch(() => {});
export const scordaTutto = async (uid: string) => delMany(await tutte(uid)).catch(() => {});
// Il viaggio non è più tuo: via le sue code, di tutte le schede e di tutti i formati. Solo di questa persona
export const scordaViaggio = async (uid: string, id: string) => delMany((await tutte(uid)).filter((k) => di(uid, k)[0] === id)).catch(() => {});

const vive = async () => new Set((await navigator.locks?.query().catch(() => null))?.held?.map((l) => l.name));
export async function riprendi(uid: string, id: string): Promise<Sospeso | undefined> {
  const accese = await vive(), trovati: { k: string; s: Sospeso }[] = [];
  for (const k of await tutte(uid)) {
    const [viaggio, sua = ""] = di(uid, k);
    if (viaggio !== id || (sua !== scheda && accese.has(aperta(sua)))) continue;
    const s = await get<Sospeso>(k).catch(() => undefined);
    if (s) trovati.push({ k, s });
  }
  // Prima quello che non è ancora partito; se è tutto confermato, il più recente: gli altri non servono più
  const scelto = trovati.find((x) => !x.s.confermato) ?? trovati.sort((a, b) => (b.s.quando ?? 0) - (a.s.quando ?? 0))[0];
  if (!scelto) return;
  if (scelto.k !== mia(uid, id) && !(await tieni(uid, id, scelto.s))) return scelto.s;   // non si riesce a spostarla: resta dov'è
  await delMany(trovati.filter((x) => x.k !== mia(uid, id) && (x === scelto || x.s.confermato)).map((x) => x.k)).catch(() => {});
  return scelto.s;
}
// Quello che è scritto qui da altre schede, aperte, ferme o chiuse; e da questa, per i viaggi che non ha aperto
export async function sospesiAltrove(uid: string, aperto: (id: string) => boolean) {
  const trovati: { id: string; s: Sospeso }[] = [];
  for (const k of await tutte(uid)) {
    const [id] = di(uid, k), s = k === mia(uid, id) && aperto(id) ? undefined : await get<Sospeso>(k).catch(() => undefined);
    if (s && !s.confermato) trovati.push({ id, s });
  }
  return trovati;
}
export const viaggiSospesi = async (uid: string) => [...new Set((await tutte(uid)).map((k) => di(uid, k)[0]))];
