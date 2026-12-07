// I numeri della pagina Account: "4 viaggi · 23 giorni in giro".
import { durata, giorni } from "./date.ts";
import type { Trip } from "./types.ts";

// Solo i viaggi già finiti (quello che finisce oggi è ancora in corso)
export function statistiche(trips: Trip[], oggi: string) {
  const finiti = trips.filter((t) => t.end < oggi);
  return { viaggi: finiti.length, giorni: finiti.reduce((somma, t) => somma + durata(t.start, t.end), 0) };
}

export function testoStatistiche(s: { viaggi: number; giorni: number }): string {
  if (s.viaggi === 0) return "Nessun viaggio ancora";
  const viaggi = s.viaggi === 1 ? "1 viaggio" : `${s.viaggi} viaggi`;
  return `${viaggi} · ${giorni(s.giorni)} in giro`;
}
