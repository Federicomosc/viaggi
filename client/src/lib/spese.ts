// =============================================================
//  I CONTI DELLE SPESE sul telefono: saldi e debiti per valuta,
//  le cifre convertite nella valuta "Vedi in", i grafici. Test in spese.test.ts.
// =============================================================
import { decimali } from "./valute.ts";
import type { CategoriaSpesa, Rimborso, Spesa, SpeseViaggio } from "./types.ts";
import type { NomeIcona } from "../components/Icona.tsx";

// Le categorie, nell'ordine del modulo
export const CATEGORIE: { id: CategoriaSpesa; nome: string; icona: NomeIcona }[] = [
  { id: "cibo", nome: "Cibo", icona: "cibo" },
  { id: "alloggio", nome: "Alloggio", icona: "hotel" },
  { id: "trasporti", nome: "Trasporti", icona: "treno" },
  { id: "attivita", nome: "Attività", icona: "visita" },
  { id: "shopping", nome: "Shopping", icona: "shopping" },
  { id: "altro", nome: "Altro", icona: "altro" },
];

export type Saldi = Map<string, Map<string, number>>;   // valuta → uid → saldo (+ deve ricevere, − deve dare)
export type Debito = { da: string; a: string; importo: number; valuta: string };

const mezza = (valuta: string) => 0.5 / 10 ** decimali(valuta);   // sotto mezzo centesimo (o mezzo yen) è zero

// I saldi di ognuno, valuta per valuta: senza cambi, così i conti tornano sempre
export function saldi(spese: Spesa[], rimborsi: Rimborso[]): Saldi {
  const m: Saldi = new Map();
  const aggiungi = (valuta: string, uid: string, x: number) => {
    const v = m.get(valuta) ?? new Map<string, number>();
    v.set(uid, (v.get(uid) ?? 0) + x);
    m.set(valuta, v);
  };
  for (const s of spese) {
    for (const p of s.pagatori) aggiungi(s.valuta, p.uid, p.importo);
    for (const q of s.quote) aggiungi(s.valuta, q.uid, -q.importo);
  }
  for (const r of rimborsi) {
    aggiungi(r.valuta, r.da, r.importo);
    aggiungi(r.valuta, r.a, -r.importo);
  }
  return m;
}

// Chi deve a chi, col minor numero di pagamenti: il più in debito paga il più in credito, e così via
export function chiDeveAChi(s: Saldi): Debito[] {
  const debiti: Debito[] = [];
  for (const [valuta, persone] of s) {
    const soglia = mezza(valuta);
    const unita = 10 ** decimali(valuta);
    const giu = [...persone].filter(([, x]) => x < -soglia).map(([uid, x]) => ({ uid, x: -x })).sort((a, b) => b.x - a.x);
    const su = [...persone].filter(([, x]) => x > soglia).map(([uid, x]) => ({ uid, x })).sort((a, b) => b.x - a.x);
    let i = 0, j = 0;
    while (i < giu.length && j < su.length) {
      const x = Math.min(giu[i].x, su[j].x);
      debiti.push({ da: giu[i].uid, a: su[j].uid, importo: Math.round(x * unita) / unita, valuta });
      giu[i].x -= x;
      su[j].x -= x;
      if (giu[i].x <= soglia) i++;
      if (su[j].x <= soglia) j++;
    }
  }
  return debiti;
}

// Da una valuta all'altra; i cambi dicono quanto vale 1 € in ogni valuta
export function converti(importo: number, da: string, a: string, cambi: Record<string, number> | undefined) {
  if (da === a) return importo;
  if (!cambi?.[da] || !cambi[a]) return NaN;
  return (importo / cambi[da]) * cambi[a];
}

// Una spesa nella valuta "Vedi in", col cambio del suo giorno (o di oggi, se manca)
export function inVista(s: Pick<Spesa, "importo" | "valuta" | "cambio_del">, vista: string, cambi: SpeseViaggio["cambi"]) {
  return converti(s.importo, s.valuta, vista, cambi[s.cambio_del] ?? cambi.oggi);
}

// Quanto fa in tutto un saldo fatto di più valute, ai cambi di oggi
export function inTutto(perValuta: { valuta: string; x: number }[], vista: string, cambi: SpeseViaggio["cambi"]) {
  return perValuta.reduce((t, { valuta, x }) => t + converti(x, valuta, vista, cambi.oggi), 0);
}

// Per categoria, dalla più grande
export function perCategoria(spese: Spesa[], vista: string, cambi: SpeseViaggio["cambi"]) {
  const m = new Map<string, number>();
  for (const s of spese) m.set(s.categoria, (m.get(s.categoria) ?? 0) + inVista(s, vista, cambi));
  return [...m].map(([categoria, x]) => ({ categoria, x })).sort((a, b) => b.x - a.x);
}

// Giorno per giorno dentro il viaggio; quello pagato prima di partire e dopo il ritorno sta a parte
export function perGiorno(spese: Spesa[], vista: string, cambi: SpeseViaggio["cambi"], giorni: string[]) {
  const colonne = new Map(giorni.map((g) => [g, 0]));
  let prima = 0, dopo = 0;
  for (const s of spese) {
    const x = inVista(s, vista, cambi);
    if (colonne.has(s.data)) colonne.set(s.data, colonne.get(s.data)! + x);
    else if (s.data < giorni[0]) prima += x;
    else dopo += x;
  }
  return { colonne: [...colonne].map(([g, x]) => ({ g, x })), prima, dopo };
}

// Quanto spetta a ognuno, come lo calcola il server (server/src/conti.ts): serve al modulo
// per mostrarlo mentre scrivi. 100 € in tre = 33,34 + 33,33 + 33,33
export function partiDi(importo: number, valuta: string, divisione: Spesa["divisione"], quote: { uid: string; valore: number }[]) {
  const q = quote.filter((x) => x.valore > 0);
  if (divisione === "importi") return q.map((x) => ({ uid: x.uid, importo: x.valore }));
  const unita = 10 ** decimali(valuta);
  const totale = Math.round(importo * unita);
  const pesi = q.reduce((t, x) => t + x.valore, 0);
  const parti = q.map((x) => Math.floor((totale * x.valore) / pesi));
  for (let i = 0, avanzo = totale - parti.reduce((t, x) => t + x, 0); avanzo > 0; i++, avanzo--) parti[i % parti.length]++;
  return q.map((x, i) => ({ uid: x.uid, importo: parti[i] / unita }));
}

// "1.234 €", "¥14.200": con i decimali della valuta, o senza (tondo = true) per le cifre grandi
export function soldi(x: number, valuta: string, tondo = false) {
  if (!Number.isFinite(x)) return "—";   // manca il cambio di quella valuta
  const d = tondo ? 0 : decimali(valuta);
  return new Intl.NumberFormat("it-IT", {
    style: "currency", currency: valuta, currencyDisplay: "narrowSymbol", useGrouping: "always",
    minimumFractionDigits: d, maximumFractionDigits: d,
  }).format(x);
}

// I conti ancora aperti di una persona, in parole ("12,50 € e 3.000 ¥"), o "" se è pari:
// per avvisare prima che esca dal viaggio
export function contiAperti(dati: Pick<SpeseViaggio, "spese" | "rimborsi">, uid: string) {
  return [...saldi(dati.spese, dati.rimborsi)]
    .map(([valuta, m]) => ({ valuta, x: m.get(uid) ?? 0 }))
    .filter(({ valuta, x }) => Math.abs(x) >= mezza(valuta))
    .map(({ valuta, x }) => `${x > 0 ? "deve ricevere" : "deve dare"} ${soldi(Math.abs(x), valuta)}`)
    .join(" e ");
}
