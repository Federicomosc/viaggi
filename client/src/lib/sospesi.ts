// Le modifiche non ancora arrivate al server, tenute sul telefono (IndexedDB): se chiudi l'app senza rete, alla prossima apertura ripartono.
// Una voce per persona, per viaggio e per scheda: due schede aperte insieme non si cancellano le modifiche a vicenda.
// Quelle di una scheda chiusa le prende la prima che si apre. Se il telefono non lascia scrivere (es. navigazione privata) `tieni` dice false.
import { delMany, get, keys, set } from "idb-keyval";
import type { Ripresa } from "./sincro.ts";

export type Sospeso = Ripresa & { versione: string };
const scheda = crypto.randomUUID(), aperta = (s: string) => `kippu-scheda-${s}`;
void navigator.locks?.request(aperta(scheda), () => new Promise(() => {}));   // il browser lo lascia da solo quando la scheda si chiude
const inizio = (uid: string, id = "") => `kippu-sospeso-${uid}-${id}`;
const mia = (uid: string, id: string) => `${inizio(uid, id)}~${scheda}`;
const tutte = (uid: string) => keys<string>().then((k) => k.filter((x) => typeof x === "string" && x.startsWith(inizio(uid))), () => [] as string[]);

// Una scrittura alla volta: l'ultima versione è sempre quella che resta
let coda: Promise<unknown> = Promise.resolve();
const inFila = <T>(fai: () => Promise<T>) => {
  const p = coda.then(fai);
  coda = p.catch(() => {});
  return p;
};
export const tieni = (uid: string, id: string, s: Sospeso) => inFila(() => set(mia(uid, id), s)).then(() => true, () => false);
export const scorda = (uid: string, id: string) => inFila(() => delMany([mia(uid, id)])).catch(() => {});
export const scordaTutto = async (uid: string) => delMany(await tutte(uid)).catch(() => {});

export async function riprendi(uid: string, id: string): Promise<Sospeso | undefined> {
  const vive = new Set((await navigator.locks?.query().catch(() => null))?.held?.map((l) => l.name));
  for (const k of await tutte(uid)) {
    const [viaggio, di = ""] = k.slice(inizio(uid).length).split("~");
    if (viaggio !== id || di !== scheda && vive.has(aperta(di))) continue;
    const s = await get<Sospeso>(k).catch(() => undefined);
    if (!s) continue;
    if (di !== scheda && (await tieni(uid, id, s))) await delMany([k]).catch(() => {});
    return s;
  }
}
export const viaggiSospesi = async (uid: string) => [...new Set((await tutte(uid)).map((k) => k.slice(inizio(uid).length).split("~")[0]))];
