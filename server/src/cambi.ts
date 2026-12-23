// =============================================================
//  CAMBI: quanto vale 1 euro in ogni valuta, giorno per giorno.
//  Li dà un servizio gratuito (fawazahmed0/currency-api). Ogni giorno si chiede
//  una volta sola e si salva nella tabella cambi: se un giorno il servizio sparisce,
//  i conti già fatti restano. I test stanno in cambi.test.ts e spese.dbtest.ts.
// =============================================================

import { tutte, una, esegui } from "./db";
import { VALUTE } from "./valute";

type Cambi = Record<string, number>;

// I due indirizzi del servizio (il secondo è la riserva). Un giorno futuro non c'è ancora: "latest"
export function indirizziCambi(data: string, oggi: string) {
  const d = data > oggi ? "latest" : data;
  return [
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${d}/v1/currencies/eur.json`,
    `https://${d}.currency-api.pages.dev/v1/currencies/eur.json`,
  ];
}

// La risposta { date, eur: { jpy: 184.2, ... } } → solo le nostre valute, in maiuscolo
export function leggiCambi(risposta: unknown): { giorno: string; cambi: Cambi } | null {
  const json = risposta as { date?: unknown; eur?: Record<string, unknown> | null } | null;
  if (typeof json?.date !== "string" || typeof json.eur !== "object" || !json.eur) return null;
  const cambi: Cambi = { EUR: 1 };
  for (const v of Object.keys(VALUTE)) {
    const x = json.eur[v.toLowerCase()];
    if (v !== "EUR" && typeof x === "number" && x > 0) cambi[v] = x;
  }
  return { giorno: json.date, cambi };
}

async function scarica(url: string) {
  const r = await fetch(url, { signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error(`Servizio dei cambi: ${r.status}`);
  return r.json();
}

async function salvati(giorno: string) {
  const righe = await tutte<{ valuta: string; per_euro: number }>("SELECT valuta, per_euro FROM cambi WHERE data = ?", giorno);
  return righe.length ? { giorno, cambi: Object.fromEntries(righe.map((r) => [r.valuta, r.per_euro])) } : null;
}

// I cambi di quel giorno, e il giorno usato davvero. null = non si sa niente (né servizio né salvati).
// `prendi` si cambia solo nei test, per non dipendere dal servizio vero.
export async function cambiDel(data: string, oggi: string, prendi: (url: string) => Promise<unknown> = scarica) {
  const giorno = data > oggi ? oggi : data;
  const gia = await salvati(giorno);
  if (gia) return gia;

  for (const url of indirizziCambi(data, oggi)) {
    try {
      const letti = leggiCambi(await prendi(url));
      if (!letti) continue;
      await esegui(
        "INSERT INTO cambi (data, valuta, per_euro) SELECT ?, unnest(?::text[]), unnest(?::float8[]) ON CONFLICT DO NOTHING",
        letti.giorno, Object.keys(letti.cambi), Object.values(letti.cambi)
      );
      return letti;
    } catch {
      // non risponde: proviamo la riserva, poi l'ultimo giorno salvato
    }
  }

  const prima = await una<{ data: string | null }>("SELECT max(data) AS data FROM cambi WHERE data <= ?", giorno);
  return prima?.data ? salvati(prima.data) : null;
}
