// =============================================================
//  I CONTI DI UNA SPESA: se tornano, e quanto spetta a ognuno.
//  Le parti si calcolano qui, sul server, e si salvano: il telefono le legge e basta
//  (il modulo ne ha una copia solo per mostrarle mentre scrivi). Test in conti.test.ts.
// =============================================================

import { dataValida } from "./testo";
import { VALUTE } from "./valute";

export type Modo = "uguale" | "importi" | "percentuali" | "quote";

export type DatiSpesa = {
  titolo: string;
  categoria: string;
  data: string;
  importo: number;
  valuta: string;
  divisione: Modo;
  pagatori: { uid: string; importo: number }[];
  pagata?: boolean;   // false = prevista, non ancora pagata
  quote: { uid: string; valore: number }[];   // uguale: 1 a chi c'entra; importi: la cifra; %: la percentuale; quote: le parti
};

export const MASSIMO_IMPORTO = 1e11;   // la colonna tiene 12 cifre prima della virgola
const CATEGORIE = ["cibo", "alloggio", "trasporti", "attivita", "shopping", "altro"];
const MODI = ["uguale", "importi", "percentuali", "quote"];

const somma = (xs: number[]) => xs.reduce((t, x) => t + x, 0);

// Quanto spetta a ognuno, nei decimali della valuta. L'avanzo dell'arrotondamento
// va un'unità alla volta alle prime persone: 100 € in tre = 33,34 + 33,33 + 33,33
export function partiDi(d: Pick<DatiSpesa, "importo" | "valuta" | "divisione" | "quote">) {
  const quote = d.quote.filter((q) => q.valore > 0);
  if (d.divisione === "importi") return quote.map((q) => ({ uid: q.uid, importo: q.valore }));
  const unita = 10 ** (VALUTE[d.valuta] ?? 2);        // centesimi in un euro, 1 per lo yen
  const totale = Math.round(d.importo * unita);
  const pesi = somma(quote.map((q) => q.valore));
  const parti = quote.map((q) => Math.floor((totale * q.valore) / pesi));
  for (let i = 0, avanzo = totale - somma(parti); avanzo > 0; i++, avanzo--) parti[i % parti.length]++;
  return quote.map((q, i) => ({ uid: q.uid, importo: parti[i] / unita }));
}

// Il primo problema della spesa, o null se va bene. `ammessi` = chi può comparire nella spesa
export function controllaSpesa(d: DatiSpesa, ammessi: Set<string>): string | null {
  const mezza = 0.5 / 10 ** (VALUTE[d.valuta] ?? 2);   // sotto mezzo centesimo (o mezzo yen) è uguale
  const diverso = (a: number, b: number) => Math.abs(a - b) >= mezza;
  const quote = (d.quote ?? []).filter((q) => q.valore > 0);

  const doppi = (p: { uid: string }[]) => new Set(p.map((x) => x.uid)).size < p.length;
  const cifra = (n: number) => Math.abs(Math.round(n * 100) / 100).toLocaleString("it-IT");
  const scarto = (n: number, dopo: string) => `${n > 0 ? "manca" : "di troppo"} ${cifra(n)}${dopo}`;

  if (!(d.importo > 0)) return "Scrivi quanto hai speso";
  if (!Object.hasOwn(VALUTE, d.valuta)) return "Valuta non valida";   // non "in": "constructor" in VALUTE è vero
  if (d.importo > MASSIMO_IMPORTO) return "L'importo è troppo grande";
  if (!CATEGORIE.includes(d.categoria)) return "Categoria non valida";
  if (!dataValida(d.data)) return "Giorno non valido";
  if (!MODI.includes(d.divisione)) return "Scegli almeno una persona";
  if (!d.pagatori?.length || diverso(somma(d.pagatori.map((p) => p.importo)), d.importo)) return "Chi ha pagato deve fare il totale";
  if (quote.length === 0) return "Scegli almeno una persona";
  if (d.divisione === "importi" && diverso(somma(quote.map((q) => q.valore)), d.importo)) return `Gli importi devono fare il totale: ${scarto(d.importo - somma(quote.map((q) => q.valore)), " " + d.valuta)}`;
  if (d.divisione === "percentuali" && Math.abs(somma(quote.map((q) => q.valore)) - 100) > 0.001) return `Le percentuali devono fare 100: ${scarto(100 - somma(quote.map((q) => q.valore)), "%")}`;
  if (doppi(d.pagatori) || doppi(quote)) return "La stessa persona compare due volte";
  if ([...d.pagatori, ...quote].some((p) => !ammessi.has(p.uid))) return "Questa persona non è nel viaggio";
  return null;
}
