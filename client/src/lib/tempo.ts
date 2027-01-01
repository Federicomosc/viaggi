// =============================================================
//  IL TEMPO DEL VIAGGIO: che ore sono dove sei, che cosa sta succedendo e che cosa viene dopo.
//  Funzioni pure: l'istante di adesso lo passa chi chiama, così ogni caso si prova in tempo.test.ts.
//  Quattro cose diverse: il giorno ("2027-04-07"), l'ora letta sull'orologio ("08:05"), il fuso ("Asia/Tokyo") e l'istante (millisecondi).
// =============================================================

const GIORNO = 86_400_000;
const orologi = new Map<string, Intl.DateTimeFormat>();
// L'ora letta sull'orologio di quel fuso, scritta come se fosse UTC: serve a fare i conti
function letta(ms: number, zona: string) {
  let f = orologi.get(zona);
  if (!f) orologi.set(zona, (f = new Intl.DateTimeFormat("sv-SE", { timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })));
  const p: Record<string, string> = {};
  for (const x of f.formatToParts(ms)) p[x.type] = x.value;
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}
export const giornoIn = (ms: number, zona: string) => letta(ms, zona).slice(0, 10);
export const oraIn = (ms: number, zona: string) => letta(ms, zona).slice(11);

// Quando l'orologio va avanti un'ora non esiste (vale quella dopo), quando va indietro ce n'è una doppia (vale la prima)
const istanti = new Map<string, number>();
export function istante(giorno: string, ora: string, zona: string): number {
  const k = `${giorno}T${ora || "00:00"}|${zona}`, gia = istanti.get(k);
  if (gia !== undefined) return gia;
  const scritta = Date.parse(k.slice(0, k.indexOf("|")) + "Z");
  if (Number.isNaN(scritta)) return NaN;
  const scarto = (ms: number) => Date.parse(letta(ms, zona) + "Z") - ms;
  const prima = scritta - scarto(scritta - GIORNO), dopo = scritta - scarto(scritta + GIORNO);
  const ms = Date.parse(letta(prima, zona) + "Z") !== scritta && Date.parse(letta(dopo, zona) + "Z") === scritta ? dopo : prima;
  if (istanti.size > 5000) istanti.clear();
  istanti.set(k, ms);
  return ms;
}
export const esiste = (giorno: string, ora: string, zona: string) => letta(istante(giorno, ora, zona), zona) === `${giorno}T${ora}`;

/* eslint-disable @typescript-eslint/no-explicit-any -- le righe di kippu.js, che è JavaScript */
type Viaggio = { start: string; end: string; stops: any[]; books: any[] };
export type Dove = {
  zona: string;
  // scelta: l'ha detto la persona · biglietto: ci sei arrivato con un mezzo prenotato · tappa: dalle date della tappa
  // partenza: non sei ancora partito · telefono: non si sa, vale il fuso del telefono
  certezza: "scelta" | "biglietto" | "tappa" | "partenza" | "telefono";
  luogo: string;
  inViaggio?: any;   // il mezzo su cui sei adesso
};
type Aiuti = { fusoDi: (citta: string) => string | undefined; telefono: string; scelta?: { zona: string; quando: number } | null;
  gia?: { punti?: ReturnType<typeof trovaSpostamenti> };   // chi fa molte domande senza cambiare i dati (il disegno di una pagina) passa un {}: il conto si fa una volta
};
const MEZZI = ["flight", "train", "bus", "car"];
// Un'auto tenuta più di mezza giornata è un noleggio: non sei "in viaggio" per tutto il tempo
const noleggio = (b: any) => b.type === "car" && b.end !== b.date;
const mezzi = (T: Viaggio) => T.books.filter((b) => MEZZI.includes(b.type) && b.booked !== false && !b.senzaFuso && !noleggio(b));

// Ogni volta che cambi posto: all'arrivo di un mezzo prenotato, o quando comincia una tappa. In ordine
const spostamenti = (T: Viaggio, { fusoDi, gia = {} }: Aiuti) => gia.punti ??= trovaSpostamenti(T, fusoDi);
function trovaSpostamenti(T: Viaggio, fusoDi: Aiuti["fusoDi"]) {
  const usati = mezzi(T);
  // Se quel giorno arrivi da un altro fuso, o sei ancora in volo, sei lì da quando atterri e non da mezzanotte
  const arrivo = (s: any, zona: string) => usati.some((m) => m.date <= s.start && m.end >= s.start && m.toZone === zona && m.zone !== zona);
  return [
    ...T.stops.flatMap((s) => { const zona = fusoDi(s.city); return zona && !arrivo(s, zona) ? [{ dal: `${s.start}00:00`, ms: istante(s.start, "00:00", zona), zona, luogo: s.city as string, certezza: "tappa" as const }] : []; }),
    ...usati.map((b) => ({ dal: b.end + b.arr, ms: istante(b.end, b.arr, b.toZone), zona: b.toZone as string, luogo: b.b as string, certezza: "biglietto" as const })),
  ].sort((a, b) => a.ms - b.ms || (a.certezza === "tappa" ? -1 : 1));
}

// Dove sei, e che fuso vale, in un certo istante
export function doveSei(T: Viaggio, ora: number, aiuti: Aiuti): Dove {
  const { telefono, scelta } = aiuti, punti = spostamenti(T, aiuti), qui = punti.filter((p) => p.ms <= ora).at(-1);
  const tutti = mezzi(T).map((b) => ({ b, da: istante(b.date, b.dep, b.zone), a: istante(b.end, b.arr, b.toZone) })).sort((x, y) => x.da - y.da);
  const inViaggio = tutti.find((m) => m.da <= ora && ora < m.a)?.b;
  // La scelta a mano vale finché non arrivi in un altro posto
  if (scelta && !punti.some((p) => p.ms > scelta.quando && p.ms <= ora)) return { zona: scelta.zona, certezza: "scelta", luogo: qui?.luogo ?? "", inViaggio };
  if (inViaggio) return { zona: inViaggio.zone, certezza: "biglietto", luogo: inViaggio.a, inViaggio };
  if (qui) return { zona: qui.zona, certezza: qui.certezza, luogo: qui.luogo };
  // Il primo mezzo dice da dove si parte, a meno che non sia già laggiù: un treno Osaka–Kyoto dopo l'inizio della tappa di Osaka
  const primo = tutti[0], laggiu = !!primo && punti[0].ms < primo.da && punti[0].zona === primo.b.zone;
  return primo && !laggiu ? { zona: primo.b.zone, certezza: "partenza", luogo: primo.b.a } : { zona: telefono, certezza: "telefono", luogo: "" };
}

// Il fuso di un'ora scritta nel programma ("il 7 aprile alle 09:00"): quello del posto dove sei a quell'ora
export function fusoAlle(T: Viaggio, giorno: string, ora: string, aiuti: Aiuti): string {
  const punti = spostamenti(T, aiuti);
  const quando = giorno + (ora || "23:59"), primo = () => mezzi(T).reduce((a, b) => (a && a.date + a.dep <= b.date + b.dep ? a : b), undefined);   // serve solo prima di partire
  return punti.findLast((p) => p.dal <= quando)?.zona ?? primo()?.zone ?? punti[0]?.zona ?? aiuti.telefono;
}

export type Evento = { id: string; inizio: number; fine: number; mezzo?: boolean; finestra?: boolean };
// mezzo: treni e voli. finestra: si può fare in un certo intervallo (il check-in dalle 15), non occupa tutto il tempo
const ordine = (a: Evento, b: Evento) => a.inizio - b.inizio || Number(!!b.mezzo) - Number(!!a.mezzo) || a.id.localeCompare(b.id);
// Che cosa sta succedendo e che cosa viene dopo. Un evento comincia al suo minuto esatto e finisce quando dice la sua ora
export function adesso<E extends Evento>(eventi: E[], ora: number): { inCorso: E[]; dopo: E[] } {
  const inOrdine = [...eventi].sort(ordine);
  return {
    inCorso: inOrdine.filter((e) => e.inizio <= ora && ora < e.fine).sort((a, b) => Number(!!a.finestra) - Number(!!b.finestra) || Number(!!b.mezzo) - Number(!!a.mezzo) || a.inizio - b.inizio),
    dopo: inOrdine.filter((e) => e.inizio > ora),
  };
}
// Le coppie di cose che si accavallano. Il check-in non conta: aspetta lui
export function accavallati<E extends Evento>(eventi: E[]): [E, E][] {
  const l = eventi.filter((e) => !e.finestra).sort(ordine);
  return l.flatMap((a, i) => l.slice(i + 1).filter((b) => b.inizio < a.fine).map((b): [E, E] => [a, b]));
}

export type Notte = { giorno: string; stato: "confermata" | "in sospeso" | "scoperta" | "doppia"; hotel: any[] };
const dopo = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * GIORNO).toISOString().slice(0, 10);
// Una notte alla volta, il giorno di partenza escluso: dal 6 al 9 sono tre notti
export function notti(dal: string, al: string, prenotazioni: any[]): Notte[] {
  const hotel = prenotazioni.filter((b) => b.type === "hotel"), giorni: string[] = [];
  for (let d = dal; d < al; d = dopo(d, 1)) giorni.push(d);
  return giorni.map((giorno) => {
    const qui = hotel.filter((b) => b.date <= giorno && giorno < b.end), presi = qui.filter((b) => b.booked !== false);
    return { giorno, stato: presi.length > 1 ? "doppia" : presi.length ? "confermata" : qui.length ? "in sospeso" : "scoperta", hotel: presi.length ? presi : qui };
  });
}
// I giorni di fila insieme: [["2027-04-08","2027-04-10"]] = dalla notte dell'8 si parte il 10
export function diFila(giorni: string[]): [string, string][] {
  const tratti: [string, string][] = [];
  for (const d of giorni) {
    if (tratti.at(-1)?.[1] === d) tratti.at(-1)![1] = dopo(d, 1);
    else tratti.push([d, dopo(d, 1)]);
  }
  return tratti;
}
// Il giorno esiste davvero? "31 febbraio" no, "29 febbraio 2028" sì
export function giornoVero(anno: number, mese: number, giorno: number): string | null {
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  return d.getUTCMonth() === mese - 1 && d.getUTCDate() === giorno ? d.toISOString().slice(0, 10) : null;
}
