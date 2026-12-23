// Le copie per quando non c'è rete: una scatola per persona, `kippu-dati-<uid>`. Il postino (public/sw.js) ci mette i dati dei viaggi;
// i file li mette qui l'app, uno per uno, e una copia vale solo se riletta è intera.
import { chiediFile } from "./api";
import { ErroreServer } from "./errore";

type File = { id: string; dimensione?: number };
export type StatoFile = "pronto" | "manca" | "spazio" | "tolto" | "rete";
const SCATOLA = "kippu-dati", SENZA = "kippu-senza-copia";   // SENZA: i file di cui hai tolto la copia, da non riscaricare da soli
export const cassetto = (uid: string) => globalThis.caches?.open(`${SCATOLA}-${uid}`);   // caches manca se la pagina non è https
const indirizzo = (f: File) => `/api/allegati/${f.id}`;

// Le scatole di tutti: quando esci, o quando entra un altro (tranne `mio`)
export async function svuotaCopie(mio = "") {
  for (const k of (await globalThis.caches?.keys()) ?? []) if (k.startsWith(SCATOLA) && k !== `${SCATOLA}-${mio}`) await caches.delete(k);
}

// Fino a dicembre 2026 la scatola era una sola, senza nome: quello che c'è dentro passa in quella di chi la usava (main.ts lo controlla).
// La butta il postino nuovo, quando glielo si dice: finché comanda quello vecchio è da lì che l'app si apre senza rete
export async function travasaCopie(uid: string) {
  if (!(await globalThis.caches?.has(SCATOLA))) return;
  const da = await caches.open(SCATOLA), a = (await cassetto(uid))!, quando = (r?: Response) => Number(r?.headers.get("x-salvato") ?? 0);
  for (const k of await da.keys()) {
    const u = new URL(k.url).pathname;
    if (!/^\/api\/(me|trips|trips\/\d+\/(tutto|copertina|checklist)|allegati\/\d+)$/.test(u)) continue;
    const r = await da.match(k, { ignoreVary: true }), gia = await a.match(u, { ignoreVary: true });
    if (r && (!gia || quando(gia) < quando(r))) await a.put(u, r);   // niente spazio: errore, e la scatola vecchia resta
  }
  navigator.serviceWorker?.controller?.postMessage("travasate");
}

// Le copie di viaggi che non sono più tuoi, e dei file tolti o sostituiti, non devono restare. Solo con l'elenco appena arrivato dal server.
// `aperti`: i file dei viaggi che hai davanti; per gli altri fa fede la copia del viaggio
export async function potaCopie(uid: string, viaggi: string[], aperti: Map<string, string[]>) {
  const c = await cassetto(uid);
  if (!c) return;
  const chiavi = (await c.keys()).map((r) => new URL(r.url).pathname), via = (u: string) => c.delete(u, { ignoreVary: true }), vivi = new Set([...aperti.values()].flat());
  for (const u of chiavi) {
    const id = u.match(/^\/api\/trips\/(\d+)\//)?.[1];
    if (id && !viaggi.includes(id)) await via(u);
    else if (id && u.endsWith("/tutto") && !aperti.has(id)) for (const a of (await (await c.match(u, { ignoreVary: true }))?.json())?.allegati ?? []) vivi.add(String(a.id));
  }
  for (const u of chiavi) if (u.startsWith("/api/allegati/") && !vivi.has(u.slice(14))) await via(u);
}

const intero = (b: Blob, f: File) => b.size > 0 && (!f.dimensione || b.size === f.dimensione) && !b.type.startsWith("text/html");

// Si rilegge davvero: il telefono può averla buttata, o averne scritta metà
export async function copiaDi(uid: string, f: File): Promise<{ stato: StatoFile; quando?: number }> {
  const c = await cassetto(uid), r = await c?.match(indirizzo(f), { ignoreVary: true });
  if (!r) return { stato: "manca" };
  if (intero(await r.clone().blob(), f)) return { stato: "pronto", quando: Number(r.headers.get("x-salvato")) };
  await c!.delete(indirizzo(f), { ignoreVary: true });
  return { stato: "manca" };
}

const senza = (): string[] => JSON.parse(localStorage.getItem(SENZA) ?? "[]");
export const nonVoluto = (f: File) => senza().includes(f.id);
export async function togliCopia(uid: string, f: File) {
  localStorage.setItem(SENZA, JSON.stringify([...new Set([...senza(), f.id])]));
  await (await cassetto(uid))?.delete(indirizzo(f), { ignoreVary: true });
}

export async function salvaCopia(uid: string, f: File): Promise<StatoFile> {
  let blob: Blob;
  try {
    blob = await chiediFile(indirizzo(f));
  } catch (e) {
    return (e as ErroreServer).stato === 404 ? "tolto" : "rete";
  }
  if (!intero(blob, f)) return "tolto";
  const c = await cassetto(uid);
  if (!c) return "spazio";
  try {
    await c.put(indirizzo(f), new Response(blob, { headers: { "content-type": blob.type, "x-salvato": String(Date.now()) } }));
  } catch {
    return "spazio";
  }
  localStorage.setItem(SENZA, JSON.stringify(senza().filter((id) => id !== f.id)));
  return (await copiaDi(uid, f)).stato === "pronto" ? "pronto" : "spazio";
}
