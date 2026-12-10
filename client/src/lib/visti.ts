// Cosa hai già visto del tutorial (le schermate di benvenuto, i suggerimenti delle schede).
// Sta nel browser, separato per account: chi entra dopo di te sul tuo telefono li vede da capo.
// shortcut: su un telefono nuovo li rivedi una volta; per ricordarli ovunque andrebbero salvati nel profilo sul server
import { chiSono } from "./firebase";

const chiave = () => `visti:${chiSono()?.uid ?? ""}`;

function leggi(): string[] {
  try {
    const lista = JSON.parse(localStorage.getItem(chiave()) ?? "[]");
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];   // copia rovinata, o browser che non lascia salvare: come se non avessi visto niente
  }
}

export const visto = (cosa: string) => leggi().includes(cosa);

export function segnaVisto(cosa: string) {
  try {
    localStorage.setItem(chiave(), JSON.stringify([...new Set([...leggi(), cosa])]));
  } catch {
    // niente spazio o navigazione privata: al massimo lo rivedi
  }
}
