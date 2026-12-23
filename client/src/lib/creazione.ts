// Un viaggio che sta nascendo, segnato su questo dispositivo finché non si è aperto davvero. Tre momenti:
//   incerto (mandato, senza risposta: `id` non c'è) → creato (`id`, ma non ancora aperto) → aperto (il record sparisce).
// L'operazione è il suo codice, non il nome e le date: due viaggi uguali voluti restano due. Con lo stesso codice il server ridà lo stesso viaggio (server/src/routes/trips.ts)
import type { Viaggio } from "./dati.ts";

type Dati = { name: string; start: string; end: string };
export type Creazione = { codice: string; vuole: Dati; design: string; mandati: Dati[]; id?: string; quando: number };
const DURA = 30 * 86_400_000;   // il server dimentica i codici dopo 90 giorni (server/src/crea.ts): prima di allora si smette di riprovare
const posto = (uid: string) => `kippu-creazioni-${uid}`;   // si cancella uscendo, come tutto quello che comincia con kippu-

const valida = (c: Partial<Creazione> | null) => typeof c?.codice === "string" && typeof c.vuole?.name === "string" && Array.isArray(c.mandati) && typeof c.quando === "number";
// Quello che il telefono non ha lasciato scrivere vale da qui, finché la pagina è aperta: per persona, e per codice. null = finita, ma non si è potuta cancellare
const soloQui = new Map<string, Map<string, Creazione | null>>();

export function creazioni(uid: string, ora = Date.now()): Creazione[] {
  let scritte: Creazione[] = [];
  try {
    const l = JSON.parse(localStorage.getItem(posto(uid)) ?? "[]");
    if (Array.isArray(l)) scritte = l.filter(valida);
  } catch { /* memoria negata, o un record scritto a metà */ }
  const tutte = new Map(scritte.map((c) => [c.codice, c]));
  for (const [codice, c] of soloQui.get(uid) ?? []) {
    if (c) tutte.set(codice, { ...c, id: c.id ?? tutte.get(codice)?.id });   // la conferma ricevuta non si perde rileggendo il record vecchio
    else tutte.delete(codice);
  }
  return [...tutte.values()].filter((c) => Math.abs(ora - c.quando) < DURA);   // anche se l'orologio del telefono è tornato indietro
}
export const incerte = (uid: string) => creazioni(uid).filter((c) => !c.id);
// true = è scritto sul telefono, e resta anche chiudendo l'app
function scrivi(uid: string, codice: string, c: Creazione | null) {
  const tutte = new Map(creazioni(uid).map((x) => [x.codice, x]));
  if (c) tutte.set(codice, c);
  else tutte.delete(codice);
  try {
    if (tutte.size) localStorage.setItem(posto(uid), JSON.stringify([...tutte.values()]));
    else localStorage.removeItem(posto(uid));
    soloQui.delete(uid);
    return true;
  } catch {
    soloQui.set(uid, (soloQui.get(uid) ?? new Map()).set(codice, c));
    return false;
  }
}

export function segna(uid: string, codice: string, vuole: Dati, design: string) {
  const c = creazioni(uid).find((x) => x.codice === codice);
  return scrivi(uid, codice, c ? { ...c, vuole, design, mandati: c.id ? c.mandati : [...c.mandati, vuole] } : { codice, vuole, design, mandati: [vuole], quando: Date.now() });
}
export function confermata(uid: string, codice: string, id: string) {
  const c = creazioni(uid).find((x) => x.codice === codice);
  if (c) scrivi(uid, codice, { ...c, id });
}
export const finita = (uid: string, codice: string) => void scrivi(uid, codice, null);

// Il nome e le date corretti nel modulo dopo l'invio, ma solo dove c'è ancora quello che avevo mandato io: quello che ha cambiato un altro resta
export function completa(T: Viaggio, c: Creazione) {
  for (const k of ["name", "start", "end"] as const) if (T[k] !== c.vuole[k] && c.mandati.some((m) => m[k] === T[k])) T[k] = c.vuole[k];
  if (T.design === "auto") T.design = c.design;
}
