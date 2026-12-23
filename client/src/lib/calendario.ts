// Il file .ics per il calendario del telefono (Apple, Google, Outlook). I test stanno in calendario.test.ts.
import { createEvents, type EventAttributes } from "ics";

// Con l'ora: inizio e fine sono istanti precisi. Tutto il giorno: due date, la fine esclusa
export type Impegno = { uid: string; titolo: string; luogo?: string; note?: string; link?: string } & ({ inizio: number; fine: number } | { dal: string; al: string });

const ora = (ms: number) => { const d = new Date(ms); return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes()] as [number, number, number, number, number]; };
const giorno = (d: string) => d.split("-").map(Number) as [number, number, number];

export function calendario(nome: string, impegni: Impegno[]): string {
  const { error, value } = createEvents(impegni.map((e): EventAttributes => ({
    uid: `${e.uid}@kippu`, title: e.titolo, location: e.luogo || undefined, description: e.note || undefined, url: e.link || undefined, calName: nome, productId: "kippu",
    ...("dal" in e ? { start: giorno(e.dal), end: giorno(e.al) } : { start: ora(e.inizio), end: ora(e.fine), startInputType: "utc" as const, endInputType: "utc" as const }),
  })));
  if (error || !value) throw error ?? new Error("Calendario vuoto");
  return value;
}
