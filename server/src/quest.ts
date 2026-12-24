// =============================================================
//  LE REGOLE DI SIDEQUEST
//  Niente turni: ognuno pesca quando vuole, e la sua missione la vede solo lui. Gli altri la scoprono quando è compiuta.
//  Qui c'è solo il gioco, senza database: la rotta (routes/quest.ts) legge la partita, fa la mossa e la salva,
//  col viaggio bloccato (viaggio.ts): due telefoni insieme non pescano la stessa carta.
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
const MASSIMO_INVENTATE = 200;

export type Mano = { m: Missione; evento?: (typeof IMPREVISTI)[number]; doppio?: boolean; con?: string };
export type Fatta = { m: Missione; di: string; punti: number; a: string[] };
export type Partita = {
  mani: Record<string, Mano>;                                // la missione che ognuno ha in corso, per uid
  sospese: (Mano & { di: string; da?: string })[];           // da parte: di chi è, e chi gliel'ha passata
  pescate: number;
  carte: Record<string, string[]>; punti: Record<string, number>; fatte: Fatta[]; inventate: Missione[];
};
export type Esito = { punti: number; a: string[]; saliti: string[]; regali: number };

export class Regola extends Error {
  status: number;
  constructor(testo: string, status = 409) { super(testo); this.status = status; }
}

export const livello = (punti: number) => LIVELLI.findLastIndex(([da]) => punti >= da);
export const vale = (h: Mano) => PUNTI[h.m.diff - 1] * (h.doppio ? 2 : 1) + PESCATA;
export const nuova = (): Partita => ({ mani: {}, sospese: [], pescate: 0, carte: {}, punti: {}, fatte: [], inventate: [] });

// Chi entra dopo ha le sue tre carte di partenza; le missioni di chi è uscito dal viaggio tornano nel mazzo
export function sistema(p: Partita, chi: string[]) {
  p.mani ??= {};   // le prime partite, a turni, avevano una mano sola
  chi.forEach((u, i) => { p.punti[u] ??= 0; p.carte[u] ??= ["salta", "cambia", chi.length > 1 ? ["doppio", "coppia", "passa"][i % 3] : "doppio"]; });
  for (const u of Object.keys(p.mani)) if (!chi.includes(u)) delete p.mani[u];
  p.sospese = p.sospese.filter((s) => chi.includes(s.di));
  return p;
}

// Le carte ancora coperte di un mazzo
export function coperte(p: Partita, mazzo: Missione[]) {
  const viste = new Set([...p.fatte.map((f) => f.m.id), ...p.sospese.map((s) => s.m.id), ...Object.values(p.mani).map((h) => h.m.id)]);
  return mazzo.filter((m) => !viste.has(m.id));
}

function pesca(p: Partita, io: string, mazzo: Missione[], chi: string[], caso: () => number) {
  const prima = p.mani[io]?.m;
  // Le proprie non escono a chi le ha inventate: le conosce già. Da soli invece sì, se no non uscirebbero mai
  const tutte = coperte(p, mazzo).filter((m) => (!m.per || m.per === io) && (m.di !== io || chi.length === 1));
  const facili = prima ? tutte.filter((m) => m.diff < prima.diff) : [], mie = facili.length ? facili : tutte;   // cambiando carta se ne cerca una più facile
  if (!mie.length) throw new Regola("Le missioni di questa città sono finite. Inventatene di nuove!");
  // Le difficili escono meno; quelle del gruppo di più, se no si perderebbero tra le altre
  const peso = (m: Missione) => (6 - m.diff) * (m.per ? 10 : m.di ? 5 : m.dal ? 2 : 1);
  let punta = caso() * mie.reduce((n, m) => n + peso(m), 0);
  const m = mie.find((x) => (punta -= peso(x)) < 0) ?? mie[mie.length - 1];
  const h: Mano = (p.mani[io] = { m });
  if (++p.pescate % 3 === 0) {
    const eventi = chi.length > 1 ? IMPREVISTI : (["oro", "vento"] as const);
    h.evento = eventi[(p.pescate / 3 - 1) % eventi.length];
    if (h.evento === "oro") h.doppio = true;
    if (h.evento === "vento") regala(p, io, chi, caso);
  }
}

function regala(p: Partita, uid: string, chi: string[], caso: () => number) {
  const buone = ABILITA.filter((a) => chi.length > 1 || !IN_DUE.includes(a));
  (p.carte[uid] ??= []).push(buone[Math.floor(caso() * buone.length)]);
}

const testo = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export type Mossa = { azione?: unknown; id?: unknown; carta?: unknown; con?: unknown; testo?: unknown; nota?: unknown; citta?: unknown; diff?: unknown; per?: unknown };

// Fa una mossa di `io` e cambia `p`. Se non si può lancia Regola, col motivo da mostrare.
// `mazzo`: le missioni della città scelta. `citta`: la chiave della città, già controllata dalla rotta
export function gioca(p: Partita, io: string, chi: string[], mossa: Mossa, mazzo: Missione[], citta: string, caso = Math.random): Esito | null {
  sistema(p, chi);
  const inMano = () => {   // la carta di cui parla il telefono è ancora quella: un doppio tocco, o una risposta persa, non vale due volte
    if (p.mani[io]?.m.id !== mossa.id) throw new Regola("Questa missione non è più in corso: ecco com'è adesso");
    return p.mani[io];
  };
  const sospesa = () => p.sospese.findIndex((s) => s.di === io && s.m.id === mossa.id);

  switch (mossa.azione) {
    case "pesca":
      if (!p.mani[io]) pesca(p, io, mazzo, chi, caso);
      return null;

    case "fatta": {
      const da = sospesa(), h = da >= 0 ? p.sospese[da] : inMano();
      const punti = vale(h);
      const a = h.evento === "squadra" ? [...chi] : [...new Set([io, h.con ?? io])].filter((u) => chi.includes(u));
      const prima = a.map((u) => livello(p.punti[u]));
      for (const u of a) p.punti[u] += punti;
      if (h.m.di && chi.includes(h.m.di) && !a.includes(h.m.di)) p.punti[h.m.di] += AUTORE;
      const saliti = a.filter((u, i) => livello(p.punti[u]) > prima[i]), regali = h.m.diff >= 4 ? 1 : 0;
      for (const u of saliti) regala(p, u, chi, caso);
      if (regali) regala(p, io, chi, caso);
      p.fatte.push({ m: h.m, di: io, punti, a });
      if (da >= 0) p.sospese.splice(da, 1);
      else delete p.mani[io];
      return { punti, a, saliti, regali };
    }

    case "abilita": {
      const h = inMano(), mie = p.carte[io], i = mie.indexOf(String(mossa.carta)), con = String(mossa.con);
      if (i < 0) throw new Regola("Questa abilità l'hai già usata");
      if (mossa.carta === "doppio" && h.doppio) throw new Regola("Vale già il doppio");
      if (IN_DUE.includes(mie[i]) && (con === io || !chi.includes(con))) throw new Regola("Scegli un'altra persona del viaggio", 400);
      if (mossa.carta === "coppia" && h.con) throw new Regola("La state già facendo in due");
      if (mossa.carta === "passa" && p.sospese.filter((s) => s.di === con).length >= DA_PARTE) throw new Regola("Ha già troppe missioni da parte: scegli un'altra persona");
      if (mossa.carta === "cambia") pesca(p, io, mazzo, chi, caso);
      mie.splice(i, 1);
      if (mossa.carta === "doppio") h.doppio = true;
      if (mossa.carta === "coppia") h.con = con;
      if (mossa.carta === "salta" || mossa.carta === "passa") delete p.mani[io];
      if (mossa.carta === "passa") { delete h.con; p.sospese.push({ ...h, di: con, da: io }); }
      return null;
    }

    case "dopo": {
      const h = inMano();
      if (p.sospese.filter((s) => s.di === io).length >= DA_PARTE) throw new Regola(`Ne hai già ${DA_PARTE} da parte: finiscine una`);
      p.sospese.push({ ...h, di: io });
      delete p.mani[io];
      return null;
    }

    case "rinuncia": {
      const da = sospesa();
      if (da < 0) inMano();
      p.punti[io] = Math.max(0, p.punti[io] - RINUNCIA);
      if (da >= 0) p.sospese.splice(da, 1);
      else delete p.mani[io];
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
// Quello che vede il telefono di `io`: la sua missione per intero, quelle fatte da tutti, e nient'altro.
// Degli altri sa solo se ne hanno una in corso; delle coperte solo quante sono
export function vista(p: Partita, chi: string[], citta: Mazzo[], io: string, esito: Esito | null = null) {
  const carta = <T extends Mano>(h: T) => ({ ...h, vale: vale(h) });
  const inCorso = [...Object.entries(p.mani).map(([di, h]) => ({ ...h, di })), ...p.sospese];
  return {
    mano: p.mani[io] ? carta(p.mani[io]) : null, sospese: p.sospese.filter((s) => s.di === io).map(carta), insieme: inCorso.filter((h) => h.con === io).map(carta),
    daParte: DA_PARTE, fatte: p.fatte, punti: PUNTI,
    giocatori: chi.map((uid) => {
      const punti = p.punti[uid], n = livello(punti), da = LIVELLI[n][0], su = LIVELLI[n + 1];
      return { uid, punti, impegnato: inCorso.some((h) => h.di === uid), carte: uid === io ? p.carte[uid] : [], livello: n + 1, titolo: LIVELLI[n][1], ...(su ? { prossimo: su[1], mancano: su[0] - punti, quota: (punti - da) / (su[0] - da) } : { quota: 1 }) };
    }),
    citta: citta.map((c) => ({ nome: c.nome, chiave: c.chiave, coperte: coperte(p, c.mazzo).length, pronta: c.pronta })),
    esito,
  };
}
