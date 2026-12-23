// Un viaggio che sta nascendo, segnato su questo dispositivo finché non si è aperto davvero. Tre momenti:
//   incerto (mandato, senza risposta: `id` non c'è) → creato (`id`, ma non ancora aperto) → aperto (il record sparisce).
// L'operazione è il suo codice, non il nome e le date: due viaggi uguali voluti restano due. Con lo stesso codice il server ridà lo stesso viaggio (server/src/routes/trips.ts)
import type { Viaggio } from "./dati.ts";

type Dati = { name: string; start: string; end: string };
export type Creazione = { codice: string; vuole: Dati; design: string; mandati: Dati[]; id?: string; quando: number };
const DURA = 30 * 86_400_000;   // il server dimentica i codici dopo 90 giorni (server/src/crea.ts): prima di allora si smette di riprovare
const posto = (uid: string) => `kippu-creazioni-${uid}`;   // si cancella uscendo, come tutto quello che comincia con kippu-

export function creazioni(uid: string, ora = Date.now()): Creazione[] {
  try {
    return (JSON.parse(localStorage.getItem(posto(uid)) ?? "[]") as Creazione[]).filter((c) => ora - c.quando < DURA);
  } catch {
    return [];
  }
}
export const incerte = (uid: string) => creazioni(uid).filter((c) => !c.id);
function scrivi(uid: string, l: Creazione[]) {
  try {
    if (l.length) localStorage.setItem(posto(uid), JSON.stringify(l));
    else localStorage.removeItem(posto(uid));
  } catch { /* telefono pieno: vale finché la pagina è aperta, come prima */ }
}

export function segna(uid: string, codice: string, vuole: Dati, design: string) {
  const l = creazioni(uid), c = l.find((x) => x.codice === codice);
  if (c) Object.assign(c, { vuole, design, mandati: c.id ? c.mandati : [...c.mandati, vuole] });
  else l.push({ codice, vuole, design, mandati: [vuole], quando: Date.now() });
  scrivi(uid, l);
}
export const confermata = (uid: string, codice: string, id: string) => scrivi(uid, creazioni(uid).map((c) => (c.codice === codice ? { ...c, id } : c)));
export const finita = (uid: string, codice: string) => scrivi(uid, creazioni(uid).filter((c) => c.codice !== codice));

// Il nome e le date corretti nel modulo dopo l'invio, ma solo dove c'è ancora quello che avevo mandato io: quello che ha cambiato un altro resta
export function completa(T: Viaggio, c: Creazione) {
  for (const k of ["name", "start", "end"] as const) if (T[k] !== c.vuole[k] && c.mandati.some((m) => m[k] === T[k])) T[k] = c.vuole[k];
  if (T.design === "auto") T.design = c.design;
}
