// =============================================================
//  DUE PIANI PER LO STESSO VIAGGIO ("Con Nagoya" e "Con più mare").
//  Quello che non ha un piano sta in tutti e due. Appena lo cambi in un piano, l'altro tiene la sua versione.
//  Le prenotazioni già fatte invece si modificano insieme: il volo è uno solo.
//  T.stops, T.books e T.activities hanno solo il piano che guardi; il resto aspetta in T.nascoste.
//  I test stanno in piani.test.ts.
// =============================================================
import { righe, type Viaggio } from "./dati.ts";

/* eslint-disable @typescript-eslint/no-explicit-any -- le righe di kippu.js, che è JavaScript */
export type Piano = "a" | "b";
const COLLEZIONI = { stops: "stops", books: "bookings", activities: "activities" } as const;
const NOMI = Object.keys(COLLEZIONI) as (keyof typeof COLLEZIONI)[];
const vuote = () => ({ stops: [], books: [], activities: [] }) as Record<string, any[]>;
const altro = (p: Piano): Piano => (p === "a" ? "b" : "a");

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
    if (!o.piano) f.set(k, { c, o: structuredClone(o), corpo: ora.get(k)! });
  }
  foto.set(T, f);
}

// Prima di salvare: quello che hai cambiato qui non deve cambiare nell'altro piano
export function separa(T: Viaggio) {
  if (!T.piani) return;
  const prima: Foto = foto.get(T) ?? new Map(), ora = corpi(T), di = altro(T.piano);
  for (const c of NOMI) {
    const nascoste: any[] = T.nascoste[c], visti = new Set(T[c].map((x: any) => x.id));
    for (const x of T[c]) {
      const k = `${COLLEZIONI[c]}:${x.id}`, p = prima.get(k), i = nascoste.findIndex((y) => y.id === x.id);
      if (i >= 0) {   // tolta da questo piano e poi rimessa con "Annulla"
        nascoste.splice(i, 1);
        delete x.piano;
      } else if (x.piano) continue;
      else if (!p) x.piano = T.piano;
      else if (p.corpo !== ora.get(k) && !(c === "books" && (p.o.booked !== false || x.booked !== false))) {
        x.piano = T.piano;
        nascoste.push({ ...p.o, id: crypto.randomUUID(), piano: di, ...(c === "books" ? { files: [] } : {}) });
      }
    }
    for (const p of prima.values()) if (p.c === c && !visti.has(p.o.id)) nascoste.push({ ...p.o, piano: di });
  }
  fotografa(T);
}

export function mostraPiano(T: Viaggio, piano: Piano) {
  if (!T.piani) return;
  T.nascoste ??= vuote();
  const chiave = { stops: (x: any) => x.start + x.end, books: (x: any) => x.date + x.dep, activities: (x: any) => x.date + x.time };
  for (const c of NOMI) {
    const tutte: any[] = [...T[c], ...T.nascoste[c]], qui = (x: any) => !x.piano || x.piano === piano;
    T[c] = tutte.filter(qui).sort((x, y) => chiave[c](x).localeCompare(chiave[c](y)));
    T.nascoste[c] = tutte.filter((x) => !qui(x));
  }
  T.piano = piano;
  fotografa(T);
}

// All'inizio i due piani sono uguali: si apre il secondo, pronto da cambiare
export function creaPiani(T: Viaggio, nomi: Record<Piano, string>) {
  T.piani = nomi;
  mostraPiano(T, "b");
}

// Resta solo il piano che guardi. I file delle prenotazioni tolte tornano nei Documenti
export function tieniPiano(T: Viaggio) {
  T.docs.push(...T.nascoste.books.flatMap((b: any) => b.files ?? []).map((f: any) => ({ ...f, priv: false })));
  for (const c of NOMI) for (const x of T[c]) delete x.piano;
  delete T.piani;
  delete T.piano;
  delete T.nascoste;
}
