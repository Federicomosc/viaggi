import { avvisa } from "./avvisi";

// Copia un codice negli appunti, per incollarlo al check-in.
// Restituisce true se ci è riuscito; se no mostra il codice, così si può copiare a mano
// (alcuni browser non lasciano copiare, per esempio da un indirizzo http).
export async function copiaCodice(codice: string) {
  try {
    await navigator.clipboard.writeText(codice);
    return true;
  } catch {
    avvisa(`Non riesco a copiarlo. Il codice è: ${codice}`);
    return false;
  }
}