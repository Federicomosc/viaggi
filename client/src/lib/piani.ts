// =============================================================
//  DUE O TRE PIANI PER LO STESSO VIAGGIO ("Con Nagoya", "Con più mare"...).
//  x.piano dice in quali piani sta una cosa ("a", "bc"); senza, sta in tutti. Appena la cambi in un piano, gli altri tengono la loro versione.
//  Le prenotazioni già fatte invece si modificano insieme: il volo è uno solo. x.comune = chi salva ha scelto "In tutti i piani".
//  T.stops, T.books e T.activities hanno solo il piano che guardi; il resto aspetta in T.nascoste.
//  T.archivio = i piani messi da parte ("b"): restano nel viaggio con tutte le loro cose, ma non si guardano finché non si riprendono.
//  I test stanno in piani.test.ts.
// =============================================================
import { righe, type Viaggio } from "./dati.ts";

/* eslint-disable @typescript-eslint/no-explicit-any -- le righe di kippu.js, che è JavaScript */
export type Piano = string;   // una lettera, da "a" a "f": al massimo tre aperti insieme, gli altri in archivio
export type Nomi = Record<Piano, string>;
const COLLEZIONI = { stops: "stops", books: "bookings", activities: "activities" } as const;
const NOMI = Object.keys(COLLEZIONI) as (keyof typeof COLLEZIONI)[];
const vuote = () => ({ stops: [], books: [], activities: [] }) as Record<string, any[]>;
const tutti = (T: Viaggio) => Object.keys(T.piani).sort().join("");
export const aperti = (T: Viaggio): Piano[] => Object.keys(T.piani ?? {}).sort().filter((p) => !T.archivio?.includes(p));
const dove = (T: Viaggio, x: any): string => x.piano ?? tutti(T);
const senza = (piani: string, p: Piano) => piani.replace(p, "");
function segna(T: Viaggio, x: any, piani: string) {
  x.piano = [...piani].sort().join("");
  if (x.piano === tutti(T)) delete x.piano;
  return x;
}

type Foto = Map<string, { c: string; o: any; corpo: string }>;
const foto = new WeakMap<Viaggio, Foto>();   // le cose in comune com'erano all'ultimo salvataggio

function corpi(T: Viaggio) {
  // il timbro "visitata" vale per tutto il viaggio: non divide i piani
  return new Map(righe(T, (_, id) => id).map((r) => [`${r.tabella}:${r.id}`, JSON.stringify({ ...r.corpo, visitata: 0 })]));
}

export function fotografa(T: Viaggio) {
  if (!T.piani) return;
  const ora = corpi(T), f: Foto = new Map();
  for (const c of NOMI) for (const o of T[c]) {
    const k = `${COLLEZIONI[c]}:${o.id}`;
    if (dove(T, o).length > 1) f.set(k, { c, o: structuredClone(o), corpo: ora.get(k)! });
  }
  foto.set(T, f);
}

// Prima di salvare: quello che hai cambiato qui non deve cambiare negli altri piani
export function separa(T: Viaggio) {
  if (!T.piani) return;
  const prima: Foto = foto.get(T) ?? new Map(), ora = corpi(T), qui: Piano = T.piano;
  for (const c of NOMI) {
    const nascoste: any[] = T.nascoste[c], visti = new Set(T[c].map((x: any) => x.id));
    for (const x of T[c]) {
      const k = `${COLLEZIONI[c]}:${x.id}`, p = prima.get(k), i = nascoste.findIndex((y) => y.id === x.id);
      if (x.comune) {
        delete x.comune;
        delete x.piano;
        if (i >= 0) nascoste.splice(i, 1);
      } else if (i >= 0) {   // tolta da questo piano e poi rimessa con "Annulla"
        segna(T, x, nascoste.splice(i, 1)[0].piano + qui);
      } else if (!p) x.piano = qui;
      else if (p.corpo !== ora.get(k) && !(c === "books" && (p.o.booked !== false || x.booked !== false))) {
        x.piano = qui;
        nascoste.push(segna(T, { ...p.o, id: crypto.randomUUID(), ...(c === "books" ? { files: [] } : {}) }, senza(dove(T, p.o), qui)));
      }
    }
    for (const p of prima.values()) if (p.c === c && !visti.has(p.o.id)) nascoste.push(segna(T, { ...p.o }, senza(dove(T, p.o), qui)));
  }
  fotografa(T);
}

const chiave = { stops: (x: any) => x.start + x.end, books: (x: any) => x.date + x.dep, activities: (x: any) => x.date + x.time };
const inFila = (c: keyof typeof COLLEZIONI, l: any[]) => l.sort((x, y) => chiave[c](x).localeCompare(chiave[c](y)));
export function mostraPiano(T: Viaggio, piano: Piano) {
  if (!T.piani) return;
  if (!aperti(T).includes(piano)) piano = aperti(T)[0] ?? Object.keys(T.piani).sort()[0];
  T.nascoste ??= vuote();
  for (const c of NOMI) {
    const tutte: any[] = [...T[c], ...T.nascoste[c]], qui = (x: any) => dove(T, x).includes(piano);
    T[c] = inFila(c, tutte.filter(qui));
    T.nascoste[c] = tutte.filter((x) => !qui(x));
  }
  T.piano = piano;
  fotografa(T);
}

// Il piano nuovo parte uguale a quello che guardi, e si apre pronto da cambiare
export function creaPiani(T: Viaggio, nomi: Nomi) {
  const nuovo = Object.keys(nomi).find((k) => !T.piani?.[k] && (T.piani || k !== "a"))!;
  T.piani = nomi;
  for (const c of NOMI) for (const x of T[c]) if (x.piano) segna(T, x, x.piano + nuovo);
  mostraPiano(T, nuovo);
}

// Da parte: spariscono dalla vista, non dal viaggio
export function archivia(T: Viaggio, quali: Piano) {
  T.archivio = Object.keys(T.piani).sort().filter((p) => (T.archivio ?? "").includes(p) || quali.includes(p)).join("");
  mostraPiano(T, T.piano);
}
export function riprendi(T: Viaggio, piano: Piano) {
  T.archivio = senza(T.archivio ?? "", piano);
  mostraPiano(T, piano);
}

// Per sempre: se ne vanno le cose che stavano solo lì. I file delle prenotazioni tolte tornano nei Documenti
export function eliminaPiano(T: Viaggio, piano: Piano) {
  const qui = T.piano === piano ? aperti(T).find((p) => p !== piano) ?? "" : T.piano, restano = senza(tutti(T), piano);
  for (const c of NOMI) {
    const tutte: any[] = [...T[c], ...T.nascoste[c]].map((x) => (x.piano ? { x, dove: senza(x.piano, piano) } : { x, dove: restano })).filter(({ x, dove }) => {
      if (!dove && c === "books") T.docs.push(...(x.files ?? []).map((f: any) => ({ ...f, priv: false })));
      if (dove === restano) delete x.piano; else x.piano = dove;
      return dove;
    }).map(({ x }) => x);
    T[c] = tutte;
    T.nascoste[c] = [];
  }
  delete T.piani[piano];
  T.archivio = senza(T.archivio ?? "", piano);
  if (restano.length > 1) return mostraPiano(T, qui);
  for (const k of ["piani", "piano", "nascoste", "archivio"]) delete T[k];
}

// Un piano com'è, senza aprirlo: per il confronto
export const cose = (T: Viaggio, piano: Piano) => Object.fromEntries(NOMI.map((c) => [c, inFila(c, [...T[c], ...(T.nascoste?.[c] ?? [])].filter((x) => dove(T, x).includes(piano)))])) as Record<keyof typeof COLLEZIONI, any[]>;
