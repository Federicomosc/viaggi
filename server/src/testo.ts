// I testi che arrivano dal telefono: nessun campo oltre i 200 caratteri.
// Senza, un titolo da 100.000 caratteri (incollato per sbaglio o mandato apposta) appesantirebbe il viaggio per tutti.
export const MASSIMO_TESTO = 200;

// Quello che arriva dal telefono: può esserci di tutto, finché non è controllato
export type Corpo = Record<string, unknown>;

// Una parola di un elenco (il nome di un disegno, di una categoria): minuscole e corta, altrimenti null
export const parola = (v: unknown) => (typeof v === "string" && /^[a-z]{1,20}$/.test(v) ? v : null);

// "2027-07-15", e che esista davvero (niente 31 febbraio). Le date si confrontano come testo: una storta rompe il viaggio per tutti
export const dataValida = (v: unknown) =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().startsWith(v);
export const giorniDopo = (data: string, n: number) => new Date(Date.parse(data + "T12:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
// "09:30" (o "9:30"); vuota va bene, le ore sono facoltative
const oraValida = (v: unknown) => v == null || v === "" || (typeof v === "string" && /^([01]?\d|2[0-3]):[0-5]\d$/.test(v));

// Il messaggio d'errore se un giorno o un'ora sono scritti male, altrimenti null. I giorni vuoti li controlla la rotta
export function dateStorte(giorni: unknown[], ore: unknown[] = []): string | null {
  if (giorni.some((g) => g != null && g !== "" && !dataValida(g))) return "Una data non è valida";
  return ore.every(oraValida) ? null : "Un orario non è valido";
}

// Il messaggio d'errore se uno dei campi è troppo lungo, altrimenti null
export function troppoLungo(dati: Record<string, unknown>, campi: string[]): string | null {
  return campi.some((c) => dati[c] != null && String(dati[c]).length > MASSIMO_TESTO)
    ? `Il testo è troppo lungo: al massimo ${MASSIMO_TESTO} caratteri`
    : null;
}
