// =============================================================
//  LE REGOLE DI SIDEQUEST
//  Un turno a testa: chi è di turno pesca una carta, la compie (qualcuno deve averla vista), oppure usa un'abilità.
//  Qui c'è solo il gioco, senza database: la rotta (routes/quest.ts) legge la partita, fa la mossa e la salva,
//  col viaggio bloccato (viaggio.ts): due telefoni insieme non pescano due carte.
//  I punti li conta solo il server. I test stanno in quest.test.ts.
// =============================================================
import type { Missione } from "./missioni";

export const PUNTI = [10, 25, 50, 100, 250];                 // da Facile a Impossibile
export const LIVELLI: [number, string][] = [[0, "Turista"], [60, "Apripista"], [150, "Globetrotter"], [300, "Fuoriclasse"], [600, "Leggenda"]];
export const ABILITA = ["salta", "cambia", "doppio", "coppia", "passa"] as const;
export const IMPREVISTI = ["oro", "squadra", "vento"] as const;   // uno ogni tre carte: punti doppi, punti a tutti, un'abilità in regalo
const IN_DUE = ["coppia", "passa"];                          // da soli non servono
const PESCATA = 10, RINUNCIA = 5, AUTORE = 5;
export const DA_PARTE = 2;                                   // quante missioni lunghe si possono tenere in sospeso
export const FERMO = 3 * 3_600_000;                          // dopo tre ore gli altri possono passare il turno di chi non gioca
const MASSIMO_INVENTATE = 200;

export type Mano = { m: Missione; evento?: (typeof IMPREVISTI)[number]; doppio?: boolean; con?: string };
export type Fatta = { m: Missione; di: string; punti: number; a: string[]; teste: string | null };
export type Partita = {
  turno: string; dal: number; mano: Mano | null; sospese: (Mano & { di: string })[]; pescate: number;
  carte: Record<string, string[]>; punti: Record<string, number>; fatte: Fatta[]; inventate: Missione[];
};
export type Esito = { punti: number; a: string[]; saliti: string[]; regali: number };

export class Regola extends Error {
  status: number;
  constructor(testo: string, status = 409) { super(testo); this.status = status; }
}

export const livello = (punti: number) => LIVELLI.findLastIndex(([da]) => punti >= da);
export const vale = (h: Mano) => PUNTI[h.m.diff - 1] * (h.doppio ? 2 : 1) + PESCATA;
export const nuova = (chi: string[], ora = Date.now()): Partita =>
  ({ turno: chi[0], dal: ora, mano: null, sospese: [], pescate: 0, carte: {}, punti: {}, fatte: [], inventate: [] });

// Chi è entrato dopo ha le sue tre carte di partenza; se chi era di turno è uscito dal viaggio, tocca al primo
export function sistema(p: Partita, chi: string[], ora = Date.now()) {
  chi.forEach((u, i) => { p.punti[u] ??= 0; p.carte[u] ??= ["salta", "cambia", chi.length > 1 ? ["doppio", "coppia", "passa"][i % 3] : "doppio"]; });
  if (!chi.includes(p.turno)) Object.assign(p, { turno: chi[0], dal: ora, mano: null });
  p.sospese = p.sospese.filter((s) => chi.includes(s.di));
  return p;
}

// Le carte ancora coperte di un mazzo
export function coperte(p: Partita, mazzo: Missione[]) {
  const viste = new Set([...p.fatte.map((f) => f.m.id), ...p.sospese.map((s) => s.m.id), p.mano?.m.id]);
  return mazzo.filter((m) => !viste.has(m.id));
}

function pesca(p: Partita, mazzo: Missione[], chi: string[], caso: () => number) {
  const io = p.turno, prima = p.mano?.m.id;
  // Le proprie non escono a chi le ha inventate: le conosce già. Da soli invece sì, se no non uscirebbero mai
  const mie = coperte(p, mazzo).filter((m) => m.id !== prima && (!m.per || m.per === io) && (m.di !== io || chi.length === 1));
  if (!mie.length) throw new Regola("Le missioni di questa città sono finite. Inventatene di nuove!");
  // Le difficili escono meno; quelle del gruppo di più, se no si perderebbero tra le altre
  const peso = (m: Missione) => (6 - m.diff) * (m.per ? 10 : m.di ? 5 : m.dal ? 2 : 1);
  let punta = caso() * mie.reduce((n, m) => n + peso(m), 0);
  const m = mie.find((x) => (punta -= peso(x)) < 0) ?? mie[mie.length - 1];
  p.mano = { m };
  if (++p.pescate % 3 === 0) {
    const eventi = chi.length > 1 ? IMPREVISTI : (["oro", "vento"] as const);
    p.mano.evento = eventi[(p.pescate / 3 - 1) % eventi.length];
    if (p.mano.evento === "oro") p.mano.doppio = true;
    if (p.mano.evento === "vento") regala(p, io, chi, caso);
  }
}

function regala(p: Partita, uid: string, chi: string[], caso: () => number) {
  const buone = ABILITA.filter((a) => chi.length > 1 || !IN_DUE.includes(a));
  (p.carte[uid] ??= []).push(buone[Math.floor(caso() * buone.length)]);
}

function prossimo(p: Partita, chi: string[], ora: number) {
  Object.assign(p, { turno: chi[(chi.indexOf(p.turno) + 1) % chi.length], dal: ora, mano: null });
}

const testo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export type Mossa = { azione?: unknown; id?: unknown; carta?: unknown; con?: unknown; teste?: unknown; testo?: unknown; nota?: unknown; citta?: unknown; diff?: unknown; per?: unknown; turno?: unknown };

// Fa una mossa di `io` e cambia `p`. Se non si può lancia Regola, col motivo da mostrare.
// `mazzo`: le missioni della città scelta. `citta`: la chiave della città, già controllata dalla rotta
export function gioca(p: Partita, io: string, chi: string[], mossa: Mossa, mazzo: Missione[], citta: string, caso = Math.random, ora = Date.now()): Esito | null {
  sistema(p, chi, ora);
  const mia = p.turno === io;
  const inMano = () => {   // la carta di cui parla il telefono è ancora quella: un doppio tocco, o una risposta persa, non vale due volte
    if (!mia || !p.mano || p.mano.m.id !== mossa.id) throw new Regola("Nel frattempo il gioco è andato avanti: guarda di chi è il turno");
    return p.mano;
  };
  const sospesa = () => p.sospese.findIndex((s) => s.di === io && s.m.id === mossa.id);

  switch (mossa.azione) {
    case "pesca":
      if (!mia) throw new Regola("Non è il tuo turno");
      if (!p.mano) pesca(p, mazzo, chi, caso);
      return null;

    case "fatta": {
      const da = sospesa(), h = da >= 0 ? p.sospese[da] : inMano();
      const teste = typeof mossa.teste === "string" && mossa.teste ? mossa.teste : null;
      if (teste && (teste === io || !chi.includes(teste))) throw new Regola("Deve averti visto un'altra persona del viaggio", 400);
      // In viaggio da soli nessuno può vederti: i punti sono pieni
      const punti = Math.round(vale(h) / (teste || chi.length === 1 ? 1 : 2));
      const a = h.evento === "squadra" ? [...chi] : [...new Set([io, h.con ?? io])].filter((u) => chi.includes(u));
      const prima = a.map((u) => livello(p.punti[u]));
      for (const u of a) p.punti[u] += punti;
      if (h.m.di && chi.includes(h.m.di) && !a.includes(h.m.di)) p.punti[h.m.di] += AUTORE;
      const saliti = a.filter((u, i) => livello(p.punti[u]) > prima[i]), regali = h.m.diff >= 4 ? 1 : 0;
      for (const u of saliti) regala(p, u, chi, caso);
      if (regali) regala(p, io, chi, caso);
      p.fatte.push({ m: h.m, di: io, punti, a, teste });
      if (da >= 0) p.sospese.splice(da, 1);
      else prossimo(p, chi, ora);
      return { punti, a, saliti, regali };
    }

    case "abilita": {
      const h = inMano(), mie = p.carte[io], i = mie.indexOf(String(mossa.carta));
      if (i < 0) throw new Regola("Questa abilità l'hai già usata");
      if (mossa.carta === "doppio" && h.doppio) throw new Regola("Vale già il doppio");
      if (mossa.carta === "coppia" && (mossa.con === io || !chi.includes(String(mossa.con)) || h.con)) throw new Regola("Scegli un'altra persona del viaggio", 400);
      if (mossa.carta === "passa" && chi.length === 1) throw new Regola("Serve un'altra persona nel viaggio");
      if (mossa.carta === "cambia") pesca(p, mazzo, chi, caso);
      mie.splice(i, 1);
      if (mossa.carta === "doppio") h.doppio = true;
      if (mossa.carta === "coppia") h.con = String(mossa.con);
      if (mossa.carta === "salta") prossimo(p, chi, ora);
      if (mossa.carta === "passa") { prossimo(p, chi, ora); delete h.con; p.mano = h; }
      return null;
    }

    case "dopo": {
      const h = inMano();
      if (p.sospese.filter((s) => s.di === io).length >= DA_PARTE) throw new Regola(`Ne hai già ${DA_PARTE} da parte: finiscine una`);
      p.sospese.push({ ...h, di: io });
      prossimo(p, chi, ora);
      return null;
    }

    case "rinuncia": {
      const da = sospesa();
      if (da < 0) inMano();
      p.punti[io] = Math.max(0, p.punti[io] - RINUNCIA);
      if (da >= 0) p.sospese.splice(da, 1);
      else prossimo(p, chi, ora);
      return null;
    }

    // Chi non gioca non blocca gli altri: la sua carta la ritrova da parte, se c'è posto
    case "avanti": {
      if (mia || mossa.turno !== p.turno) throw new Regola("Nel frattempo il gioco è andato avanti: guarda di chi è il turno");
      if (ora - p.dal < FERMO) throw new Regola("Si può passare il turno di un'altra persona solo dopo tre ore");
      const di = p.turno;
      if (p.mano && p.sospese.filter((s) => s.di === di).length < DA_PARTE) p.sospese.push({ ...p.mano, di });
      prossimo(p, chi, ora);
      return null;
    }

    case "inventa": {
      const cosa = testo(mossa.testo, 90), diff = Number(mossa.diff), per = mossa.per ? String(mossa.per) : undefined;
      if (!cosa) throw new Regola("Scrivi che cosa bisogna fare", 400);
      if (!Number.isInteger(diff) || diff < 1 || diff > 5) throw new Regola("Scegli quanto è difficile", 400);
      if (per && (!chi.includes(per) || (per === io && chi.length > 1))) throw new Regola("Scegli un'altra persona del viaggio", 400);
      if (p.inventate.length >= MASSIMO_INVENTATE) throw new Regola("Avete già inventato 200 missioni: giocatele!");
      // stesso testo = la risposta di prima si era persa
      if (p.inventate.some((m) => m.di === io && m.testo === cosa && m.citta === citta)) return null;
      const n = Math.max(0, ...p.inventate.map((m) => Number(m.id.slice(1)))) + 1;
      p.inventate.push({ id: `m${n}`, citta, diff, tipo: "vostre", testo: cosa, nota: testo(mossa.nota, 140), di: io, ...(per ? { per } : {}) });
      return null;
    }
  }
  throw new Regola("Mossa sconosciuta", 400);
}

export type Mazzo = { nome: string; chiave: string; pronta: boolean; mazzo: Missione[] };
// Quello che vede il telefono: delle missioni coperte solo quante sono
export function vista(p: Partita, chi: string[], citta: Mazzo[], esito: Esito | null = null, ora = Date.now()) {
  const carta = <T extends Mano>(h: T) => ({ ...h, vale: vale(h) });
  return {
    turno: p.turno, fermo: ora - p.dal >= FERMO, mano: p.mano && carta(p.mano), sospese: p.sospese.map(carta), daParte: DA_PARTE, fatte: p.fatte, punti: PUNTI,
    giocatori: chi.map((uid) => {
      const punti = p.punti[uid], n = livello(punti), da = LIVELLI[n][0], su = LIVELLI[n + 1];
      return { uid, punti, carte: p.carte[uid], livello: n + 1, titolo: LIVELLI[n][1], ...(su ? { prossimo: su[1], mancano: su[0] - punti, quota: (punti - da) / (su[0] - da) } : { quota: 1 }) };
    }),
    citta: citta.map((c) => ({ nome: c.nome, chiave: c.chiave, coperte: coperte(p, c.mazzo).length, pronta: c.pronta })),
    esito,
  };
}
