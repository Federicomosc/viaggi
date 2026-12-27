// =============================================================
//  IL GIRO: i conti della mappa. Distanze, gruppi di segnaposti, buchi e problemi di una giornata, ordine migliore, orari di apertura.
//  Funzioni pure: l'istante di adesso e i minuti di strada li passa chi chiama, così ogni caso si prova in giro.test.ts.
//  Punti [lat, lng], istanti in millisecondi, durate in minuti, distanze in km. Un dato che manca non conta: non si inventa e non fa errore.
// =============================================================

export type Punto = [number, number];
export interface Voce {
  id: string; nome: string; xy?: Punto | null;
  inizio?: number; fine?: number;       // mancano = senza orario
  stimata?: boolean;                    // la fine è solo una stima
  fissa?: boolean;                      // prenotata: non si sposta mai
  mezzo?: boolean;                      // un mezzo prenotato: xy = partenza, arrivo = dove scendi
  arrivo?: Punto | null;
  facoltativa?: boolean; annullata?: boolean; fatta?: boolean;
  limite?: boolean;                     // «entro le…», come il check-out: conta solo l'ora limite
  fascia?: [number, number];            // deve cominciare qui dentro (un pranzo)
}
export type Minuti = (a: Punto, b: Punto) => number;

const MIN = 60_000, ORA = 60 * MIN, GIORNO = 24 * ORA, RAD = Math.PI / 180, TERRA = 6371;
const finito = (n?: number): n is number => Number.isFinite(n);
const valido = (p?: Punto | null): p is Punto => !!p && finito(p[0]) && finito(p[1]);
const aiCinque = (ms: number) => Math.ceil(ms / (5 * MIN)) * 5 * MIN;
// Da 179° a −179° ci sono 2 gradi, non 358
const scarto = (gradi: number) => gradi - 360 * Math.round(gradi / 360);

// Quando comincia e quando finisce. Senza fine vale un'ora; un limite è un istante solo
function tempi(v: Voce): [number, number] | null {
  const da = v.limite ? v.fine ?? v.inizio : v.inizio;
  if (!finito(da)) return null;
  return [da, v.limite ? da : Math.max(da, finito(v.fine) ? v.fine : da + ORA)];
}
// Dove ti trovi dopo una voce: di un mezzo senza arrivo non si sa, una voce senza posto non ti sposta
const dopoDi = (v: Voce, prima?: Punto | null) => (v.mezzo ? v.arrivo : valido(v.xy) ? v.xy : prima);
function tragitto(a: Punto | null | undefined, b: Punto | null | undefined, minuti: Minuti) {
  if (!valido(a) || !valido(b) || km(a, b) < 0.05) return 0;
  const m = minuti(a, b);
  return m > 0 ? m : 0;
}

/* ---------- Distanze e linee ---------- */

export function km(a: Punto, b: Punto): number {
  const h = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2;
  return 2 * TERRA * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function decodifica(s: string, precisione = 6): Punto[] {
  const punti: Punto[] = [], scala = 10 ** precisione;
  let i = 0, lat = 0, lng = 0;
  const numero = () => {
    let n = 0, posto = 0, c;
    do { c = s.charCodeAt(i++) - 63; n |= (c & 31) << posto; posto += 5; } while (c >= 32);
    return n & 1 ? ~(n >> 1) : n >> 1;
  };
  while (i < s.length) {
    lat += numero(); lng += numero();
    if (i > s.length) break;   // testo tagliato a metà: l'ultimo punto non è buono
    punti.push([lat / scala, lng / scala]);
  }
  return punti;
}

const dritto = (a: Punto, b: Punto, q: number): Punto => [a[0] + (b[0] - a[0]) * q, a[1] + scarto(b[1] - a[1]) * q];
// Sul cerchio massimo. La longitudine resta attaccata a quella di partenza, anche oltre ±180
function sfera(a: Punto, b: Punto, q: number): Punto {
  const d = km(a, b) / TERRA, s = Math.sin(d);
  if (s < 1e-9) return dritto(a, b, q);
  const A = Math.sin((1 - q) * d) / s * Math.cos(a[0] * RAD), B = Math.sin(q * d) / s * Math.cos(b[0] * RAD);
  const x = A * Math.cos(a[1] * RAD) + B * Math.cos(b[1] * RAD), y = A * Math.sin(a[1] * RAD) + B * Math.sin(b[1] * RAD);
  const z = A * Math.tan(a[0] * RAD) + B * Math.tan(b[0] * RAD);
  return [Math.atan2(z, Math.hypot(x, y)) / RAD, a[1] + scarto(Math.atan2(y, x) / RAD - a[1])];
}

export function arco(a: Punto, b: Punto, passi = 48): Punto[] {
  const n = Math.max(1, Math.round(passi));
  let lng = a[1];
  return Array.from({ length: n + 1 }, (_, i) => {
    const p = sfera(a, b, i / n);
    return [p[0], (lng += scarto(p[1] - lng))];
  });
}

// Linea vuota: distanza infinita
export function lontanoDallaLinea(p: Punto, linea: Punto[]): { km: number; quota: number } {
  const cos = Math.cos(p[0] * RAD), buoni = linea.filter(valido);
  let minima = Infinity, dove = 0, fatti = 0;
  buoni.forEach((a, i) => {
    const b = buoni[i + 1] ?? a, ax = scarto(a[1] - p[1]) * cos, ay = a[0] - p[0], dx = scarto(b[1] - a[1]) * cos, dy = b[0] - a[0];
    const q = dx || dy ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
    const lungo = km(a, b), d = km(p, dritto(a, b, q));
    if (d < minima) { minima = d; dove = fatti + q * lungo; }
    fatti += lungo;
  });
  return { km: minima, quota: fatti ? dove / fatti : 0 };
}

// Il viaggio che si rivede: ogni tratto dura quanto è lungo, ma mai più del triplo del più corto. `tratto` = la tappa da cui parte
export function riproduci(tappe: { xy: Punto }[], t: number): { xy: Punto; tratto: number; quota: number } {
  const buone = tappe.flatMap((x, i) => (valido(x.xy) ? [{ xy: x.xy, i }] : []));
  const tratti = buone.slice(1).map((b, i) => ({ a: buone[i], b, km: km(buone[i].xy, b.xy) })).filter((x) => x.km > 0);
  if (!tratti.length) return { xy: buone[0]?.xy ?? [0, 0], tratto: buone[0]?.i ?? 0, quota: 0 };
  const corto = Math.min(...tratti.map((x) => x.km)), pesi = tratti.map((x) => Math.min(x.km, 3 * corto));
  let resta = Math.min(1, Math.max(0, t || 0)) * pesi.reduce((s, x) => s + x, 0), n = 0;
  while (n < tratti.length - 1 && resta >= pesi[n]) resta -= pesi[n++];
  const { a, b, km: lungo } = tratti[n], quota = Math.min(1, resta / pesi[n]);
  return { xy: (lungo > 300 ? sfera : dritto)(a.xy, b.xy, quota), tratto: a.i, quota };
}

/* ---------- Segnaposti ---------- */

// In ordine di peso (poi di id) ognuno entra nel gruppo del capo più vicino, o diventa capo. I capi stanno in una griglia: si guardano solo le 9 celle intorno
export function raggruppa(punti: { id: string; xy: Punto; peso?: number; solo?: boolean }[], zoom: number, raggioPx = 46): { ids: string[]; xy: Punto }[] {
  const lato = 512 * 2 ** zoom, raggio = Math.max(raggioPx, 1), colonne = Math.max(1, Math.floor(lato / raggio)), cella = lato / colonne;
  const gruppi: { ids: string[]; xy: Punto }[] = [], griglia = new Map<number, { x: number; y: number; ids: string[] }[]>();
  const inOrdine = punti.filter((p) => valido(p.xy)).sort((a, b) => (b.peso ?? 0) - (a.peso ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const p of inOrdine) {
    const giri = p.xy[1] / 360 + 0.5, x = (giri - Math.floor(giri)) * lato;
    const y = (0.5 - Math.atanh(Math.sin(Math.min(85.0511, Math.max(-85.0511, p.xy[0])) * RAD)) / (2 * Math.PI)) * lato;
    const c = Math.floor(x / cella), r = Math.floor(y / cella);
    let capo: string[] | undefined, minima = raggio ** 2;
    if (!p.solo) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const vicini = griglia.get((r + i) * colonne + (c + j + colonne) % colonne);
      if (!vicini) continue;
      for (const h of vicini) {
        const dx = Math.abs(x - h.x), d = Math.min(dx, lato - dx) ** 2 + (y - h.y) ** 2;
        if (d < minima) { minima = d; capo = h.ids; }
      }
    }
    if (capo) { capo.push(p.id); continue; }
    const ids = [p.id], k = r * colonne + c % colonne;
    gruppi.push({ ids, xy: p.xy });
    if (!p.solo) {
      const gruppo = { x, y, ids }, presenti = griglia.get(k);
      if (presenti) presenti.push(gruppo);
      else griglia.set(k, [gruppo]);
    }
  }
  return gruppi;
}

/* ---------- La giornata ---------- */

export type Stato = "fatta" | "adesso" | "prossima" | "futura" | "facoltativa" | "conflitto" | "annullata";
// «Prossima» c'è solo se il primo orario del giorno è a meno di 24 ore da adesso, prima o dopo: un giorno senza nessun orario non si sa se è oggi.
// Una voce senza orario può esserlo solo se viene dopo l'ultima già cominciata: quelle prima le hai saltate
export function stati(voci: Voce[], adesso: number, conflitti?: Set<string>): Map<string, Stato> {
  const cominciata = (v: Voce) => finito(v.inizio) && v.inizio <= adesso;
  const finita = (v: Voce) => v.fatta || (finito(v.fine) ? v.fine <= adesso : finito(v.inizio) && v.inizio + ORA <= adesso);
  const primo = Math.min(...voci.filter((v) => !v.annullata).map((v) => v.inizio ?? v.fine).filter(finito));
  const ultima = voci.findLastIndex((v) => !v.annullata && cominciata(v));
  const prossima = Math.abs(primo - adesso) > GIORNO ? undefined
    : voci.find((v, i) => !v.annullata && !v.facoltativa && !finita(v) && !cominciata(v) && (finito(v.inizio) || finito(v.fine) || i > ultima));
  return new Map(voci.map((v) => [v.id, v.annullata ? "annullata" : finita(v) ? "fatta" : cominciata(v) ? "adesso" : v === prossima ? "prossima"
    : conflitti?.has(v.id) ? "conflitto" : v.facoltativa ? "facoltativa" : "futura"]));
}

const conOrario = (voci: Voce[]) => voci.flatMap((v) => { const q = v.annullata ? null : tempi(v); return q ? [{ v, da: q[0], a: q[1] }] : []; }).sort((x, y) => x.da - y.da);

export function buchi(voci: Voce[], minuti: Minuti, da: number, a: number, partenza?: Punto | null): { da: number; a: number; dopo?: string; prima?: string; netto: number }[] {
  const liberi: ReturnType<typeof buchi> = [];
  let prec: { v: Voce; a: number } | undefined;
  for (const x of [...conOrario(voci), undefined]) {
    const dal = Math.max(da, prec?.a ?? da), al = Math.min(a, x?.da ?? a);
    // La strada può cominciare prima della finestra, o finire dopo: conta tutto il tempo tra le due voci
    const strada = x ? tragitto(prec ? dopoDi(prec.v) : partenza, x.v.xy, minuti) : 0;
    const netto = Math.floor(Math.min(al - dal, (x?.da ?? Infinity) - (prec?.a ?? (partenza ? da : -Infinity)) - strada * MIN) / MIN);
    if (netto >= 15) liberi.push({ da: dal, a: al, dopo: prec?.v.id, prima: x?.v.id, netto });
    if (x && x.a >= (prec?.a ?? -Infinity)) prec = x;
  }
  return liberi;
}

export type Problema = { tipo: "accavallate" | "poco-tempo" | "troppo-piena" | "lungo" | "avanti-indietro"; ids: string[]; minuti?: number };
// I limiti non danno problemi di tempo: il check-out si può fare anche prima
export function problemi(voci: Voce[], minuti: Minuti): Problema[] {
  const trovati: Problema[] = [], attive = voci.filter((v) => !v.annullata && !v.limite), orari = conOrario(attive);
  const vera = (v: Voce) => finito(v.fine) && !v.stimata;
  orari.forEach((x, i) => {
    for (const y of orari.slice(i + 1)) if (vera(x.v) && vera(y.v) && y.da < x.a && y.a > x.da) trovati.push({ tipo: "accavallate", ids: [x.v.id, y.v.id], minuti: Math.round((Math.min(x.a, y.a) - y.da) / MIN) });
  });
  orari.slice(1).forEach((y, i) => {
    const x = orari[i], strada = tragitto(dopoDi(x.v), y.v.xy, minuti);
    if (!strada || (vera(x.v) && vera(y.v) && y.da < x.a)) return;   // stesso posto, oppure già detto sopra
    const mancano = Math.ceil(strada - (y.da - (vera(x.v) ? x.a : x.da)) / MIN);
    if (mancano > 0) trovati.push({ tipo: "poco-tempo", ids: [x.v.id, y.v.id], minuti: mancano });
  });

  // Il tempo passato sui mezzi prenotati non è una giornata piena: un volo di 12 ore è un'altra cosa
  const visite = attive.filter((v) => !v.mezzo);
  let qui: Punto | null | undefined, totale = orari.reduce((s, x) => s + (x.v.mezzo ? 0 : (x.a - x.da) / MIN), 0);
  for (const v of attive) { totale += tragitto(qui, v.xy, minuti); qui = dopoDi(v, qui); }
  if (visite.length > 9 || totale > 11 * 60) trovati.push({ tipo: "troppo-piena", ids: visite.map((v) => v.id), minuti: Math.round(totale) });

  const situate = attive.flatMap((v) => (valido(v.xy) || v.mezzo ? [{ id: v.id, xy: v.xy ?? [NaN, NaN] as Punto, mezzo: v.mezzo }] : []));
  situate.slice(2).forEach((c, i) => {
    const a = situate[i], b = situate[i + 1], strada = tragitto(a.xy, b.xy, minuti);
    if (!a.mezzo && !b.mezzo && !c.mezzo && strada > 60 && km(a.xy, c.xy) <= 2) trovati.push({ tipo: "lungo", ids: [a.id, b.id, c.id], minuti: Math.round(strada) });
  });

  const aPiedi = situate.filter((v) => !v.mezzo), ritorni: string[][] = [];
  aPiedi.forEach((v, i) => {
    // Conta l'ultima volta che eri lì: due posti vicini di fila sono un ritorno solo
    let strada = 0, j = i - 1;
    for (; j >= 0; j--) { strada += km(aPiedi[j].xy, aPiedi[j + 1].xy); if (km(aPiedi[j].xy, v.xy) <= 0.5) break; }
    if (j >= 0 && strada >= 3) ritorni.push([aPiedi[j].id, v.id]);
  });
  if (ritorni.length >= 2) trovati.push({ tipo: "avanti-indietro", ids: [...new Set(ritorni.flat())] });
  return trovati;
}

// Peso di ogni cosa: 3 punti al km a piedi, 3 ad attività, 2 a ora fuori, 2 a cambio di mezzo, 1 ogni 40 m di salita, −4 a pausa.
// Sotto 30 leggera, sotto 60 giusta, sotto 80 piena, da 80 in su molto piena
export function intensita(d: { kmPiedi: number; attivita: number; oreFuori: number; cambi: number; pause: number; salita?: number }): { punti: number; livello: "leggera" | "giusta" | "piena" | "molto piena" } {
  const n = (x?: number) => (finito(x) ? x : 0);
  const somma = 3 * n(d.kmPiedi) + 3 * n(d.attivita) + 2 * n(d.oreFuori) + 2 * n(d.cambi) + n(d.salita) / 40 - 4 * n(d.pause);
  const punti = Math.min(100, Math.max(0, Math.round(somma)));
  return { punti, livello: punti < 30 ? "leggera" : punti < 60 ? "giusta" : punti < 80 ? "piena" : "molto piena" };
}

/* ---------- L'ordine migliore ---------- */

// `ordine` contiene tutte le voci, anche quelle senza orario o annullate (restano dietro a quella che avevano davanti); `orari` solo quelle che si possono spostare.
// Nessuna voce scavalca un mezzo prenotato: quello che era prima del treno resta prima. E niente va prima di quello che hai già fatto
export function ottimizza(voci: Voce[], minuti: Minuti, partenza?: Punto | null, rientro?: Punto | null, adesso = -Infinity): null | { ordine: string[]; orari: Map<string, { inizio: number; fine: number }>; risparmio: number; prima: number; dopo: number } {
  const barriera = (v: Voce) => v.mezzo && !v.fatta;
  let mezzi = 0;
  const nodi = conOrario(voci).map((x) => ({ ...x, sposta: valido(x.v.xy) && !(x.v.fissa || x.v.mezzo || x.v.limite || x.v.fatta), tratto: barriera(x.v) ? mezzi++ : mezzi }));
  const mobili = nodi.flatMap((n, j) => (n.sposta ? [j] : [])), fissi = nodi.flatMap((n, j) => (n.sposta ? [] : [j]));
  if (!mobili.length) return null;

  // Riga 0 = la partenza, riga j+1 = l'uscita dal nodo j; l'ultima colonna è il rientro
  const strade = [partenza, ...nodi.map((n) => dopoDi(n.v))].map((a) => [...nodi.map((n) => n.v.xy), rientro].map((b) => tragitto(a, b, minuti)));
  const poi = (j: number, qui: number) => (nodi[j].v.mezzo || valido(nodi[j].v.xy) ? j + 1 : qui);
  const minimo = Math.max(nodi[0].da, adesso, ...nodi.filter((n) => n.v.fatta).map((n) => n.a)), massimo = Math.max(...nodi.map((n) => n.a)) + 90 * MIN;

  type Passo = { t: number; qui: number; costo: number; tratto: number; mossa: boolean };
  // Da casa si esce alla stessa ora di prima
  const via: Passo = { t: nodi[0].da - strade[0][0] * MIN, qui: 0, costo: 0, tratto: 0, mossa: false };
  const passo = (s: Passo, j: number, nonPrima = minimo): Passo | null => {
    const n = nodi[j], strada = strade[s.qui][j], arrivo = s.t + strada * MIN;
    let a = n.a;
    if (n.sposta) {
      const [dalle, alle] = n.v.fascia ?? [-Infinity, Infinity], da = aiCinque(Math.max(arrivo, minimo, nonPrima, dalle));
      a = da + n.a - n.da;
      if (n.tratto !== s.tratto || da > alle || a > massimo) return null;
    } else if (s.mossa && arrivo > n.da) return null;   // tra due voci fisse che già non ci stavano non è colpa nostra
    return { t: Math.max(s.t, a), qui: poi(j, s.qui), costo: s.costo + strada, tratto: s.tratto + (barriera(n.v) ? 1 : 0), mossa: n.sposta };
  };
  const programma = (seq: number[], nonPrima: number[] = []) => {
    const orari = new Map<string, { inizio: number; fine: number }>();
    let s: Passo | null = via;
    for (const j of seq) {
      const n = nodi[j];
      s = passo(s, j, n.sposta ? nonPrima[orari.size] : undefined);
      if (!s) return null;
      if (n.sposta) orari.set(n.v.id, { inizio: s.t - (n.a - n.da), fine: s.t });
    }
    return { seq, orari, costo: s.costo + strade[s.qui][nodi.length] };
  };

  let qui = 0, prima = 0;
  nodi.forEach((_, j) => { prima += strade[qui][j]; qui = poi(j, qui); });
  prima += strade[qui][nodi.length];

  let migliore = { seq: [] as number[], costo: Infinity };
  const prova = (seq: number[]) => {
    const p = programma(seq), meglio = !!p && p.costo < migliore.costo - 1e-6;
    if (meglio) migliore = p;
    return meglio;
  };
  // Si parte dall'ordine di oggi o infilando ogni voce dove costa meno, poi si migliora a piccoli passi
  let costruita: number[] | undefined = fissi;
  for (const j of mobili) {
    const base: number[] | undefined = costruita;
    costruita = base && [...base, j].map((_, k) => programma(base.toSpliced(k, 0, j))).reduce((m, p) => (p && (!m || p.costo < m.costo) ? p : m), null)?.seq;
  }
  prova([...nodi.keys()]);
  if (costruita) prova(costruita);
  let giri = 4000, meglio = migliore.seq.length > 0;
  while (meglio && giri > 0) {
    meglio = false;
    for (const j of mobili) for (let k = 0; k < nodi.length && giri-- > 0; k++) if (prova(migliore.seq.filter((x) => x !== j).toSpliced(k, 0, j))) meglio = true;
    // Il giro al contrario di un pezzo: le voci fisse restano al loro posto
    for (let i = 0; i < mobili.length; i++) for (let k = i + 1; k < mobili.length && giri-- > 0; k++) {
      const posti = migliore.seq.flatMap((j, p) => (nodi[j].sposta ? [p] : [])), seq = [...migliore.seq];
      for (let p = i; p <= k; p++) seq[posti[p]] = migliore.seq[posti[i + k - p]];
      if (prova(seq)) meglio = true;
    }
  }
  if (mobili.length <= 7) {
    // Poche: si provano tutte le strade possibili, lasciando quelle che arrivano nello stesso punto più tardi e con più strada
    const visti = new Map<number, Passo[]>(), n = nodi.length + 1;
    const cerca = (s: Passo, seq: number[], messi: number, fatti: number) => {
      if (seq.length === nodi.length) { prova(seq); return; }
      const k = ((messi * n + fatti) * n + s.qui) * 2 + Number(s.mossa), gia = visti.get(k) ?? [];
      if (s.costo >= migliore.costo || gia.some((x) => x.t <= s.t && x.costo <= s.costo)) return;
      visti.set(k, [...gia.filter((x) => x.t < s.t || x.costo < s.costo), s]);
      const vai = (j: number, m: number, f: number) => { const p = passo(s, j); if (p) cerca(p, [...seq, j], m, f); };
      if (fatti < fissi.length) vai(fissi[fatti], messi, fatti + 1);
      mobili.forEach((j, i) => { if (!(messi & 1 << i)) vai(j, messi | 1 << i, fatti); });
    };
    cerca(via, [], 0, 0);
  }

  const dopo = Math.round(migliore.costo);
  prima = Math.round(prima);
  if (!migliore.seq.length || !(prima - dopo >= 10)) return null;
  // Se ci sta, si tengono le ore di prima (la terza visita comincia quando cominciava la terza): le pause restano
  const finale = programma(migliore.seq, mobili.map((j) => nodi[j].da)) ?? programma(migliore.seq);
  if (!finale) return null;
  const ordine = migliore.seq.map((j) => nodi[j].v.id);
  voci.forEach((v, i) => { if (!ordine.includes(v.id)) ordine.splice(i ? ordine.indexOf(voci[i - 1].id) + 1 : 0, 0, v.id); });
  return { ordine, orari: finale.orari, risparmio: prima - dopo, prima, dopo };
}

/* ---------- In che giorno ---------- */

export type Proposta = { d: string; deviazione: number; vicino?: { id: string; km: number }; dopo?: string; inizio?: number; sta: boolean; voto: "consigliato" | "possibile" | "difficile" };
// Consigliato: ci sta e allunga di 20 minuti al massimo. Difficile: non ci sta, o allunga di più di un'ora. Di un giorno senza posti non si sa: possibile
export function quandoVisitare(posto: { xy: Punto; durata?: number }, giorni: { d: string; voci: Voce[]; da: number; a: number; casa?: Punto | null }[], minuti: Minuti): Proposta[] {
  const VOTI = ["consigliato", "possibile", "difficile"], durata = (posto.durata ?? 60) * MIN;
  return giorni.map(({ d, voci, da, a, casa }): Proposta => {
    const attive = voci.filter((v) => !v.annullata), noti = attive.some((v) => valido(v.xy));
    let t = da, qui = casa;
    const posti = [undefined, ...attive].map((prec, i) => {
      if (prec) { t = Math.max(t, tempi(prec)?.[1] ?? t); qui = dopoDi(prec, qui); }
      const resto = attive.slice(i), poi = resto.find((v) => valido(v.xy))?.xy ?? casa, orari = resto.flatMap((v) => tempi(v)?.[0] ?? []);
      const andata = tragitto(qui, posto.xy, minuti), ritorno = tragitto(posto.xy, poi, minuti), inizio = aiCinque(t + andata * MIN);
      return { dopo: prec?.id, inizio, deviazione: noti ? Math.max(0, Math.round(andata + ritorno - tragitto(qui, poi, minuti))) : 0,
        sta: inizio + durata + (orari.length ? ritorno * MIN : 0) <= Math.min(a, ...orari) };
    });
    const liberi = posti.filter((p) => p.sta), { dopo, inizio, deviazione, sta } = (liberi.length ? liberi : posti).reduce((m, p) => (p.deviazione < m.deviazione ? p : m));
    const vicino = attive.flatMap((v) => (!v.mezzo && valido(v.xy) && valido(posto.xy) ? [{ id: v.id, km: km(v.xy, posto.xy) }] : [])).sort((x, y) => x.km - y.km)[0];
    return { d, deviazione, vicino, dopo, inizio: sta ? inizio : undefined, sta, voto: !noti ? "possibile" : !sta || deviazione > 60 ? "difficile" : deviazione <= 20 ? "consigliato" : "possibile" };
  }).sort((x, y) => VOTI.indexOf(x.voto) - VOTI.indexOf(y.voto) || Number(y.sta) - Number(x.sta) || x.deviazione - y.deviazione || (x.d < y.d ? -1 : 1));
}

export function vicineInGiorniDiversi(giorni: { d: string; voci: Voce[] }[], raggioKm = 0.6): { ids: [string, string]; giorni: [string, string]; km: number }[] {
  const tutte = giorni.flatMap(({ d, voci }) => voci.flatMap((v) => (valido(v.xy) && !v.annullata && !v.mezzo && !v.limite ? [{ d, id: v.id, xy: v.xy, libera: !v.fissa && !v.fatta }] : [])));
  const libere = tutte.filter((v) => v.libera), coppie: ReturnType<typeof vicineInGiorniDiversi> = [];
  libere.forEach((x, i) => {
    for (const y of libere.slice(i + 1)) {
      if (x.d === y.d || Math.abs(x.xy[0] - y.xy[0]) * 111 > raggioKm) continue;
      const lontane = km(x.xy, y.xy);
      if (lontane > raggioKm) continue;
      // Due giornate passate entrambe in quella zona vanno già bene così
      const inZona = (d: string) => tutte.filter((v) => v.d === d && Math.min(km(v.xy, x.xy), km(v.xy, y.xy)) <= raggioKm).length >= 2;
      if (!inZona(x.d) || !inZona(y.d)) coppie.push({ ids: [x.id, y.id], giorni: [x.d, y.d], km: lontane });
    }
  });
  return coppie.sort((x, y) => x.km - y.km).slice(0, 10);
}

/* ---------- Orari di apertura (opening_hours di OpenStreetMap) ---------- */

const SETTIMANA = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"], G = `(?:${SETTIMANA.join("|")})`, O = "\\d{1,2}:[0-5]\\d";
const elenco = (x: string) => `${x}(?:\\s*,\\s*${x})*`;
const REGOLA = new RegExp(`^(${elenco(`(?:PH|${G}(?:\\s*-\\s*${G})?)`)})?\\s*(24/7|off|closed|${elenco(`${O}(?:\\s*-\\s*${O}|\\+)`)})?\\s*(?:,\\s*|$)`);
const minutiDi = (ora: string) => { const [h, m] = ora.split(":").map(Number); return h * 60 + m; };
const comeOra = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type Fascia = { da: number; a: number; senzaFine: boolean };
// Dopo «;» una regola sostituisce le precedenti nei suoi giorni, dopo una virgola si aggiunge. Una cosa sola non capita → null
function regole(orari: string) {
  const lette: { giorni: boolean[] | null; fasce: Fascia[]; aggiunta: boolean }[] = [];
  for (const parte of orari.split(";")) {
    for (let resto = parte.trim(), aggiunta = false; resto; aggiunta = true) {
      const [tutto, giorni, ore] = REGOLA.exec(resto) ?? [];
      if (!tutto || !(giorni || ore)) return null;
      resto = resto.slice(tutto.length);
      const fasce = ore === "off" || ore === "closed" ? [] : !ore || ore === "24/7" ? [{ da: 0, a: 1440, senzaFine: false }] : ore.split(",").map((x) => {
        const senzaFine = x.includes("+"), [da, a] = x.replace("+", "").split("-").map(minutiDi);
        return { da, a: senzaFine ? 1440 : a <= da ? a + 1440 : a, senzaFine };
      });
      if (fasce.some((f) => f.da >= 1440 || f.a > 2880)) return null;
      // PH, i giorni di festa, non è un giorno della settimana: indexOf dà −1 e non vale mai
      const tratti = giorni?.split(",").map((x) => x.split("-").map((y) => SETTIMANA.indexOf(y.trim())));
      lette.push({ giorni: tratti ? SETTIMANA.map((_, g) => tratti.some(([da, a = da]) => da >= 0 && (g - da + 7) % 7 <= (a - da + 7) % 7)) : null, fasce, aggiunta });
    }
  }
  return lette.length ? lette : null;
}

// `apre` solo se apre più tardi lo stesso giorno; `chiude` manca se non si sa («18:00+») o se resta aperto almeno altre 24 ore
export function aperto(orari: string, giorno: string, ora: string): { ora: boolean | null; chiude?: string; apre?: string } {
  const lette = regole(orari), oggi = new Date(`${giorno}T00:00:00Z`).getUTCDay() + 6, m = minutiDi(ora);
  if (!lette || !finito(oggi) || !finito(m)) return { ora: null };
  // Anche ieri, che può finire dopo mezzanotte, e domani, che può continuare oggi
  const fasce = [-1, 0, 1].flatMap((k) => lette.reduce<Fascia[]>((f, r) => (r.giorni && !r.giorni[(oggi + k) % 7] ? f : r.aggiunta && r.fasce.length ? [...f, ...r.fasce] : r.fasce), [])
    .map((f) => ({ ...f, da: f.da + k * 1440, a: f.a + k * 1440 }))).sort((x, y) => x.da - y.da);
  const dentro = fasce.find((f) => f.da <= m && m < f.a);
  if (!dentro) {
    // «18:00+» di ieri: fino alle 5 del mattino potrebbe essere ancora aperto
    if (m < 300 && fasce.some((f) => f.senzaFine && f.da < 0)) return { ora: null };
    const apre = fasce.find((f) => f.da > m && f.da < 1440);
    return apre ? { ora: false, apre: comeOra(apre.da) } : { ora: false };
  }
  let { a, senzaFine } = dentro;
  for (const f of fasce) if (f.da <= a && f.a >= a) { a = f.a; senzaFine ||= f.senzaFine; }
  return senzaFine || a - m >= 1440 ? { ora: true } : { ora: true, chiude: comeOra(a) };
}
