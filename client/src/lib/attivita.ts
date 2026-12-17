import type { NomeIcona } from "../components/Icona.tsx";
import type { Categoria } from "./types.ts";

// I tipi di attività, con nome e icona: gli stessi nel Programma e sulla mappa
export const CATEGORIE_ATTIVITA: { categoria: Categoria; nome: string; icona: NomeIcona }[] = [
  { categoria: "visita", nome: "Visita", icona: "visita" },
  { categoria: "cibo", nome: "Cibo", icona: "cibo" },
  { categoria: "shopping", nome: "Shopping", icona: "shopping" },
  { categoria: "trasporto", nome: "Trasporto", icona: "treno" },
  { categoria: "altro", nome: "Altro", icona: "luogo" },
];

// Il tipo di un'attività, con nome e icona (undefined se non ce l'ha).
// Per il cibo il nome dice che pasto è, dall'ora: Colazione, Pranzo o Cena.
export function tipoAttivita(categoria: string | null | undefined, ora: string | null | undefined) {
  const c = CATEGORIE_ATTIVITA.find((x) => x.categoria === categoria);
  if (c?.categoria !== "cibo" || !ora) return c;
  if (ora < "11:00") return { ...c, nome: "Colazione" };
  if (ora < "17:00") return { ...c, nome: "Pranzo" };
  return { ...c, nome: "Cena", icona: "ciotola" as const };
}
