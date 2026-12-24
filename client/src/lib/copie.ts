// Le copie per quando non c'è rete: una scatola per persona, `kippu-dati-<uid>`. Il postino (public/sw.js) ci mette i dati dei viaggi;
// i file li mette qui l'app, uno per uno, e una copia vale solo se riletta è intera.
import { chiediFile } from "./api";
import { ErroreServer } from "./errore";
import { ricorda } from "./ricorda";

type File = { id: string; dimensione?: number };
export type StatoFile = "pronto" | "manca" | "spazio" | "tolto" | "rete";
const SCATOLA = "kippu-dati", SENZA = "kippu-senza-copia";   // SENZA: i file di cui hai tolto la copia, da non riscaricare da soli
const nome = (uid: string) => `${SCATOLA}-${uid}`;
const indirizzo = (f: File) => `/api/allegati/${f.id}`;

// ---- Chi può scrivere. Una risposta può arrivare quando sei già uscito, o quando il viaggio non è più tuo: non deve riportare niente.
// Nella scatola c'è /segni: il nome di questa sessione e, per ogni viaggio lasciato, un segno nuovo. Chi scarica se li ricorda prima di chiedere,
// e scrive solo se sono ancora quelli. Chi pulisce li cambia per primo. Le scritture si mettono in fila con le pulizie (Web Locks), anche fra schede e postino.
// Il postino (public/sw.js) fa le stesse cose con gli stessi nomi: se cambi qui, cambia anche là
const SEGNI = "/segni";
type Segni = { sessione: string; ultimo: string; via: Record<string, string> };
export const inOrdine = <T>(come: LockMode, fai: () => Promise<T>): Promise<T> => (navigator.locks ? navigator.locks.request("kippu-copie", { mode: come }, fai) as Promise<T> : fai());
// Leggere non crea mai la scatola: la crea solo apriScatola, entrando
export const leggiCopia = async (uid: string, u: string) => globalThis.caches?.match(u, { cacheName: nome(uid), ignoreVary: true });
// Quello che c'è già sul telefono, senza chiedere niente a nessuno
export async function datiInCopia<T>(uid: string, u: string): Promise<{ dati: T; copia: number } | undefined> {
  const r = await leggiCopia(uid, u).catch(() => undefined), dati = await r?.json().catch(() => null);
  return dati ? { dati, copia: Number(r!.headers.get("x-salvato")) || 1 } : undefined;
}
const scatola = async (uid: string) => ((await globalThis.caches?.has(nome(uid))) ? caches.open(nome(uid)) : undefined);
const segniDi = async (uid: string): Promise<Segni | undefined> => (await leggiCopia(uid, SEGNI))?.json();
const scriviSegni = (c: Cache, s: Segni) => c.put(SEGNI, new Response(JSON.stringify(s)));

export async function generazione(uid: string, viaggio?: string) {
  const s = await segniDi(uid);
  if (!s) return (await scatola(uid)) && "";   // la scatola c'è ma il telefono era troppo pieno per i segni
  return `${s.sessione}|${viaggio ? s.via[viaggio] ?? "" : ""}`;
}
// Scrive solo se nel frattempo non sei uscito e il viaggio è ancora tuo. false = non ha scritto
export const scriviSe = (uid: string, viaggio: string | undefined, prima: string | undefined, fai: (c: Cache) => Promise<unknown>) => inOrdine("shared", async () => {
  const c = await scatola(uid);
  if (!c || prima === undefined || (await generazione(uid, viaggio)) !== prima) return false;
  await fai(c);
  return true;
});

export const apriScatola = async (uid: string) => void (globalThis.caches && await inOrdine("exclusive", async () => {   // caches manca se la pagina non è https
  const c = await caches.open(nome(uid));
  if (!(await c.match(SEGNI))) await scriviSegni(c, { sessione: crypto.randomUUID(), ultimo: "", via: {} }).catch(() => {});   // telefono pieno: niente copie, ma l'app si apre
}));

// Le scatole di tutti: quando esci, o quando entra un altro (tranne `mio`)
export const svuotaCopie = (mio = "") => inOrdine("exclusive", async () => {
  for (const k of (await globalThis.caches?.keys()) ?? []) if (k.startsWith(SCATOLA) && k !== nome(mio)) await caches.delete(k);
});

// Un viaggio lasciato, eliminato o da cui ti hanno tolto: via tutto il suo, dall'elenco anche, e gli altri restano. `altro` = quello che non sta nella scatola (le code)
export const pulisciViaggio = (uid: string, id: string, file: string[], altro: () => Promise<unknown>) => inOrdine("exclusive", async () => {
  const c = await scatola(uid);
  if (c) {
    const s = (await segniDi(uid)) ?? { sessione: crypto.randomUUID(), ultimo: "", via: {} }, u = `/api/trips/${id}`;
    s.via[id] = s.ultimo = crypto.randomUUID();
    await scriviSegni(c, s).catch(() => {});
    const suoi = (await (await c.match(`${u}/tutto`, { ignoreVary: true }))?.json().catch(() => null))?.allegati ?? [];
    for (const k of [`${u}/tutto`, `${u}/copertina`, `${u}/checklist`, ...new Set([...file, ...suoi.map((a: File) => String(a.id))].map((f) => `/api/allegati/${f}`))]) await c.delete(k, { ignoreVary: true });
    await scriviSegni(c, s).catch(() => {});   // se prima non c'era spazio, adesso sì
    const elenco = await c.match("/api/trips", { ignoreVary: true }), righe = await elenco?.clone().json().catch(() => null);
    if (elenco && Array.isArray(righe)) {
      const senza = new Response(JSON.stringify(righe.filter((r) => String(r.id) !== id)), { headers: elenco.headers });
      await c.put("/api/trips", senza).catch(() => c.delete("/api/trips", { ignoreVary: true }));
    }
  }
  await altro();
});

// Fino a dicembre 2026 la scatola era una sola, senza nome: quello che c'è dentro passa in quella di chi la usava (main.ts lo controlla).
// La butta il postino nuovo, quando glielo si dice: finché comanda quello vecchio è da lì che l'app si apre senza rete
export async function travasaCopie(uid: string) {
  if (!(await globalThis.caches?.has(SCATOLA))) return;
  const da = await caches.open(SCATOLA), a = (await scatola(uid))!, quando = (r?: Response) => Number(r?.headers.get("x-salvato") ?? 0);
  for (const k of await da.keys()) {
    const u = new URL(k.url).pathname;
    if (!/^\/api\/(me|trips|trips\/\d+\/(tutto|copertina|checklist)|allegati\/\d+)$/.test(u)) continue;
    const r = await da.match(k, { ignoreVary: true }), gia = await a.match(u, { ignoreVary: true });
    if (r && (!gia || quando(gia) < quando(r))) await a.put(u, r);   // niente spazio: errore, e la scatola vecchia resta
  }
  navigator.serviceWorker?.controller?.postMessage("travasate");
}

// Di quali viaggi c'è qualcosa in copia
export const viaggiInCopia = async (uid: string) => [...new Set(((await (await scatola(uid))?.keys()) ?? []).flatMap((r) => new URL(r.url).pathname.match(/^\/api\/trips\/(\d+)\//)?.[1] ?? []))];

// Le copie dei file tolti o sostituiti non devono restare. `aperti`: i file dei viaggi che hai davanti; per gli altri fa fede la copia del viaggio
export async function potaCopie(uid: string, aperti: Map<string, string[]>) {
  const c = await scatola(uid);
  if (!c) return;
  const chiavi = (await c.keys()).map((r) => new URL(r.url).pathname), vivi = new Set([...aperti.values()].flat());
  for (const u of chiavi) {
    const id = u.match(/^\/api\/trips\/(\d+)\/tutto$/)?.[1];
    if (id && !aperti.has(id)) for (const a of (await (await c.match(u, { ignoreVary: true }))?.json())?.allegati ?? []) vivi.add(String(a.id));
  }
  for (const u of chiavi) if (u.startsWith("/api/allegati/") && !vivi.has(u.slice(14))) await c.delete(u, { ignoreVary: true });
}

const intero = (b: Blob, f: File) => b.size > 0 && (!f.dimensione || b.size === f.dimensione) && !b.type.startsWith("text/html");

// Si rilegge davvero: il telefono può averla buttata, o averne scritta metà
export async function copiaDi(uid: string, f: File): Promise<{ stato: StatoFile; quando?: number }> {
  const r = await leggiCopia(uid, indirizzo(f));
  if (!r) return { stato: "manca" };
  if (intero(await r.clone().blob(), f)) return { stato: "pronto", quando: Number(r.headers.get("x-salvato")) };
  await (await scatola(uid))?.delete(indirizzo(f), { ignoreVary: true });
  return { stato: "manca" };
}

const senza = (): string[] => JSON.parse(localStorage.getItem(SENZA) ?? "[]");
export const nonVoluto = (f: File) => senza().includes(f.id);
export const scordaNonVoluti = (file: string[]) => { if (senza().some((id) => file.includes(id))) ricorda(SENZA, JSON.stringify(senza().filter((id) => !file.includes(id)))); };
export async function togliCopia(uid: string, f: File) {
  ricorda(SENZA, JSON.stringify([...new Set([...senza(), f.id])]));
  await (await scatola(uid))?.delete(indirizzo(f), { ignoreVary: true });
}

export async function salvaCopia(uid: string, f: File, viaggio: string): Promise<StatoFile> {
  const prima = await generazione(uid, viaggio);
  if (!globalThis.caches) return "spazio";
  let blob: Blob;
  try {
    blob = await chiediFile(indirizzo(f));
  } catch (e) {
    return (e as ErroreServer).stato === 404 ? "tolto" : "rete";
  }
  if (!intero(blob, f)) return "tolto";
  try {
    if (!(await scriviSe(uid, viaggio, prima, (c) => c.put(indirizzo(f), new Response(blob, { headers: { "content-type": blob.type, "x-salvato": String(Date.now()) } }))))) return "rete";
  } catch {
    return "spazio";
  }
  if (nonVoluto(f)) ricorda(SENZA, JSON.stringify(senza().filter((id) => id !== f.id)));
  return (await copiaDi(uid, f)).stato === "pronto" ? "pronto" : "spazio";
}
