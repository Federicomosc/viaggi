// =============================================================
//  LUOGHI: dove sta un posto sulla mappa
//  Le coordinate le dà OpenStreetMap (Nominatim), gratis ma con due regole:
//  al massimo una domanda al secondo, e ogni risposta va ricordata.
//  Per questo ogni testo cercato finisce nella tabella luoghi, trovato o no.
// =============================================================

import { una, esegui } from "./db";

export type Coordinate = { lat: number; lng: number };

// Cosa cercare per un posto, dal più preciso al più generico: vale il primo trovato.
// Senza zona e città, "Hotel Gracery" potrebbe essere un altro hotel della catena, o in un altro paese.
export function ricerche(nome: string | null, zona: string | null, citta: string | null): string[] {
  const unisci = (...pezzi: (string | null)[]) => pezzi.map((p) => p?.trim()).filter(Boolean).join(", ");
  const prove = nome?.trim() ? [unisci(nome, zona, citta)] : [];
  if (zona?.trim()) prove.push(unisci(zona, citta));
  return [...new Set(prove)];
}

const aspetta = (ms: number) => new Promise((r) => setTimeout(r, ms));
let ultimaDomanda = 0;

// Le coordinate di un testo: dalla tabella se già cercato, altrimenti da OpenStreetMap.
// undefined = non ho potuto chiedere (troppe domande per ora, o servizio giù): si riprova la prossima volta
export async function trova(testo: string, budget: { domande: number }): Promise<Coordinate | null | undefined> {
  const chiave = testo.toLowerCase();
  const salvato = await una<{ lat: number | null; lng: number | null }>("SELECT lat, lng FROM luoghi WHERE testo = ?", chiave);
  if (salvato) return salvato.lat === null ? null : { lat: salvato.lat, lng: salvato.lng! };

  if (budget.domande <= 0) return undefined;
  budget.domande--;

  await aspetta(Math.max(0, ultimaDomanda + 1100 - Date.now()));   // una domanda al secondo
  ultimaDomanda = Date.now();
  let r: Response;
  try {
    r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(testo)}`, {
      headers: { "User-Agent": "Kippu/1.0 (app di viaggio)", "Accept-Language": "it" },
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    return undefined;
  }
  if (!r.ok) return undefined;

  const [primo] = (await r.json()) as { lat: string; lon: string }[];
  const dove = primo ? { lat: Number(primo.lat), lng: Number(primo.lon) } : null;
  await esegui(
    "INSERT INTO luoghi (testo, lat, lng) VALUES (?, ?, ?) ON CONFLICT (testo) DO NOTHING",
    chiave, dove?.lat ?? null, dove?.lng ?? null
  );
  return dove;
}

// Il primo testo della lista che si trova sulla mappa.
// preciso = trovato con il primo testo (il posto stesso), non solo con la zona
export async function trovaPrimo(testi: string[], budget: { domande: number }) {
  for (const [i, t] of testi.entries()) {
    const dove = await trova(t, budget);
    if (dove === undefined) return undefined;   // da riprovare più tardi
    if (dove) return { ...dove, preciso: i === 0 };
  }
  return null;
}
