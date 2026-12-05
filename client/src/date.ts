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

// "12–20 aprile", oppure "28 aprile – 3 maggio".
// L'anno compare solo se non è quello in corso.
export function periodo(start: string, end: string): string {
  const s = parti(start);
  const e = parti(end);
  const anno = e.anno !== new Date().getFullYear() ? ` ${e.anno}` : "";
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
  const { anno, mese, giorno } = parti(start);
  return Array.from({ length: durata(start, end) }, (_, i) =>
    // Date.UTC sa che il "32 marzo" è il 1° aprile: passa da solo al mese dopo
    new Date(Date.UTC(anno, mese - 1, giorno + i)).toISOString().slice(0, 10)
  );
}

// L'ora di adesso, "HH:MM", nello stesso formato delle attività
export function oraAdesso(): string {
  const d = new Date();
  const ore = String(d.getHours()).padStart(2, "0");
  const minuti = String(d.getMinutes()).padStart(2, "0");
  return `${ore}:${minuti}`;
}