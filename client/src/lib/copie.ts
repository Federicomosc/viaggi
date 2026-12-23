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
