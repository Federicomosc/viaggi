// I testi che arrivano dal telefono: nessun campo oltre i 200 caratteri.
// Senza, un titolo da 100.000 caratteri (incollato per sbaglio o mandato apposta) appesantirebbe il viaggio per tutti.
export const MASSIMO_TESTO = 200;

// Una parola di un elenco (il nome di un disegno, di una categoria): minuscole e corta, altrimenti null
export const parola = (v: unknown) => (typeof v === "string" && /^[a-z]{1,20}$/.test(v) ? v : null);

// Il messaggio d'errore se uno dei campi è troppo lungo, altrimenti null
export function troppoLungo(dati: Record<string, unknown>, campi: string[]): string | null {
  return campi.some((c) => dati[c] != null && String(dati[c]).length > MASSIMO_TESTO)
    ? `Il testo è troppo lungo: al massimo ${MASSIMO_TESTO} caratteri`
    : null;
}
