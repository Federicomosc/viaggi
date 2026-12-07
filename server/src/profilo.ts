// =============================================================
//  PROFILO: le regole dei dati della pagina Account
//  (le usa routes/me.ts; i test stanno in profilo.test.ts)
// =============================================================

// I soli valori ammessi: gli stessi dei CHECK della tabella utenti in schema.sql
export const ACCENTI = ["rosso", "blu", "verde", "viola", "arancio", "rosa"];
export const TEMI = ["chiaro", "scuro", "auto"];
export const SFONDI = ["nessuno", "puntini", "righe", "onde", "griglia"];

// "Federico Mosca" → nome "Federico", cognome "Mosca".
// Senza nome Google uso la parte dell'email prima della @, così il nome non è mai vuoto.
export function nomeDaGoogle(name: string | undefined, email: string) {
  const [nome, ...resto] = (name ?? "").trim().split(/\s+/);
  if (!nome) return { nome: email.split("@")[0], cognome: "" };
  return { nome, cognome: resto.join(" ") };
}

// Il messaggio di errore, oppure null se è tutto ok
export function controllaProfilo(dati: Record<string, unknown>): string | null {
  const testo = (campo: string) => String(dati[campo] ?? "").trim();

  if (!testo("nome")) return "Scrivi il tuo nome";
  if (["nome", "cognome", "parto_da"].some((campo) => testo(campo).length > 40)) {
    return "Nome, cognome e città: al massimo 40 caratteri";
  }
  if (!ACCENTI.includes(String(dati.accento))) return "Colore non valido";
  if (!TEMI.includes(String(dati.tema))) return "Tema non valido";
  if (!SFONDI.includes(String(dati.sfondo))) return "Sfondo non valido";
  return null;
}
