// =============================================================
//  DATE
//  Piccole funzioni per lavorare con le date "AAAA-MM-GG"
//  che arrivano dal server.
// =============================================================

const MESI = [
  "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno",
  "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre",
];

// "2027-04-12" → { anno: 2027, mese: 4, giorno: 12 }
function parti(data: string) {
  const [anno, mese, giorno] = data.split("-").map(Number);
  return { anno, mese, giorno };
}

// La data di oggi nel formato "AAAA-MM-GG", secondo l'ora del tuo telefono.
// (Non uso toISOString(): userebbe l'ora di Londra, e dopo mezzanotte
// in Italia darebbe ancora il giorno prima.)
export function oggi(): string {
  const d = new Date();
  const mese = String(d.getMonth() + 1).padStart(2, "0");   // 4 → "04"
  const giorno = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mese}-${giorno}`;
}

// Quanti giorni da `da` ad `a`. Esempio: dal 10 al 12 → 2.
export function giorniTra(da: string, a: string): number {
  const x = parti(da);
  const y = parti(a);
  const UN_GIORNO = 24 * 60 * 60 * 1000;   // in millisecondi
  return Math.round(
    (Date.UTC(y.anno, y.mese - 1, y.giorno) - Date.UTC(x.anno, x.mese - 1, x.giorno)) / UN_GIORNO
  );
}

// Quanti giorni dura un viaggio, contando sia il primo che l'ultimo.
export function durata(start: string, end: string): number {
  return giorniTra(start, end) + 1;
}

// 1 → "1 giorno", 9 → "9 giorni"
export function giorni(n: number): string {
  return n === 1 ? "1 giorno" : `${n} giorni`;
}

// 1 → "1 notte", 4 → "4 notti"
export function notti(n: number): string {
  return n === 1 ? "1 notte" : `${n} notti`;
}

// "12–20 aprile", oppure "28 aprile – 3 maggio".
// L'anno compare solo se non è quello in corso.
// Con conAnno = false l'anno non c'è mai: dentro un viaggio è già scritto in testata.
export function periodo(start: string, end: string, conAnno = true): string {
  const s = parti(start);
  const e = parti(end);
  const anno = conAnno && e.anno !== new Date().getFullYear() ? ` ${e.anno}` : "";
  if (s.mese === e.mese && s.anno === e.anno) {
    return `${s.giorno}–${e.giorno} ${MESI[s.mese - 1]}${anno}`;
  }
  return `${s.giorno} ${MESI[s.mese - 1]} – ${e.giorno} ${MESI[e.mese - 1]}${anno}`;
}

// Il numero grande nella parte nera del viaggio, con la scritta sotto.
// Cambia in base a dove siamo: prima, durante o dopo il viaggio.
export function contoAllaRovescia(start: string, end: string): { numero: string; testo: string } {
  const adesso = oggi();
  const mancano = giorniTra(adesso, start);
  const totale = durata(start, end);

  if (mancano > 1) return { numero: String(mancano), testo: "giorni alla partenza" };
  if (mancano === 1) return { numero: "1", testo: "giorno alla partenza" };
  if (mancano === 0) return { numero: "0", testo: "si parte oggi!" };
  if (adesso <= end) return { numero: String(-mancano + 1), testo: `giorno di ${totale}` };
  return { numero: String(totale), testo: "giorni di viaggio, finito" };
}

const GIORNI = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];
const GIORNI_LUNGHI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];

// Che giorno della settimana è: 0 = domenica, 1 = lunedì, ...
function settimana(data: string): number {
  const { anno, mese, giorno } = parti(data);
  return new Date(Date.UTC(anno, mese - 1, giorno)).getUTCDay();
}

// "2027-04-11" → "dom"
export function giornoSettimana(data: string): string {
  return GIORNI[settimana(data)];
}

// "2027-04-11" → "dom 11 aprile"
export function giornoBreve(data: string): string {
  const { mese, giorno } = parti(data);
  return `${GIORNI[settimana(data)]} ${giorno} ${MESI[mese - 1]}`;
}

// "2027-04-11" → "Domenica 11 aprile"
export function giornoLungo(data: string): string {
  const { mese, giorno } = parti(data);
  return `${GIORNI_LUNGHI[settimana(data)]} ${giorno} ${MESI[mese - 1]}`;
}

// Tutti i giorni del viaggio, dal primo all'ultimo:
// ("2027-03-30", "2027-04-01") → ["2027-03-30", "2027-03-31", "2027-04-01"]
export function elencoGiorni(start: string, end: string): string[] {
  return Array.from({ length: durata(start, end) }, (_, i) => giornoDopo(start, i));
}

// "2027-04-19" → "Lunedì 19": giorno della settimana e numero, senza mese
export function giornoENumero(data: string): string {
  return `${GIORNI_LUNGHI[settimana(data)]} ${parti(data).giorno}`;
}

// Il giorno dopo: "2027-04-30" → "2027-05-01" (o `n` giorni dopo).
// Date.UTC sa che il "32 marzo" è il 1° aprile: passa da solo al mese dopo
export function giornoDopo(data: string, n = 1): string {
  const { anno, mese, giorno } = parti(data);
  return new Date(Date.UTC(anno, mese - 1, giorno + n)).toISOString().slice(0, 10);
}

// L'ora di adesso, "HH:MM", nello stesso formato delle attività
export function oraAdesso(): string {
  return new Date().toTimeString().slice(0, 5);   // "15:04:05 GMT+0100 …" → "15:04"
}

// Quanto dura uno spostamento: ("08:30", "10:45") → "2h15", ("09:00", "09:40") → "40 min".
// Se l'arrivo è "prima" della partenza, si arriva il giorno dopo.
// (Va bene per i treni; per i voli no: partenza e arrivo hanno fusi orari diversi.)
// Con lungo = true scrive "2h 15m" (sui biglietti) invece di "2h15" (sul percorso).
export function tempoDiViaggio(da: string, a: string, lungo = false): string {
  const minuti = (ora: string) => Number(ora.slice(0, 2)) * 60 + Number(ora.slice(3, 5));
  const totale = (minuti(a) - minuti(da) + 24 * 60) % (24 * 60);
  const ore = Math.floor(totale / 60);
  const resto = totale % 60;
  if (ore === 0) return `${resto} min`;
  if (resto === 0) return `${ore}h`;
  return lungo ? `${ore}h ${resto}m` : `${ore}h${String(resto).padStart(2, "0")}`;
}
