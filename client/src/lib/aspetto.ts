// L'aspetto dell'app: colore d'accento e tema.
// Si applica con due attributi su <html> (data-accento, data-tema):
// index.css cambia le variabili dei colori in base a questi attributi.
import type { Profilo } from "./types.ts";

export type Aspetto = Pick<Profilo, "accento" | "tema">;

export const PREDEFINITO: Aspetto = { accento: "rosso", tema: "auto" };

// Le scelte della pagina Account, con il nome da mostrare
export const ACCENTI: { valore: Aspetto["accento"]; etichetta: string }[] = [
  { valore: "rosso", etichetta: "Rosso Kippu" },
  { valore: "blu", etichetta: "Indaco" },
  { valore: "verde", etichetta: "Muschio" },
  { valore: "viola", etichetta: "Glicine" },
  { valore: "arancio", etichetta: "Cachi" },
  { valore: "rosa", etichetta: "Ciliegio" },
];
export const TEMI: { valore: Aspetto["tema"]; etichetta: string }[] = [
  { valore: "chiaro", etichetta: "Chiaro" },
  { valore: "scuro", etichetta: "Scuro" },
  { valore: "auto", etichetta: "Automatico" },
];

// Una copia sta nel browser solo per applicare l'aspetto subito all'apertura,
// prima che arrivi la risposta del server (che resta quella che vale)
const CHIAVE = "aspetto";

// Il testo salvato → l'aspetto. Una copia rovinata o vecchia non deve bloccare l'app:
// ogni campo sconosciuto torna al predefinito.
export function leggiAspetto(testo: string | null): Aspetto {
  let dati: Partial<Aspetto> = {};
  try {
    dati = JSON.parse(testo ?? "{}") ?? {};
  } catch {
    // copia rovinata: resta {}
  }
  const scegli = <K extends keyof Aspetto>(campo: K, ammessi: { valore: Aspetto[K] }[]) =>
    ammessi.some((a) => a.valore === dati[campo]) ? (dati[campo] as Aspetto[K]) : PREDEFINITO[campo];

  return { accento: scegli("accento", ACCENTI), tema: scegli("tema", TEMI) };
}

export function aspettoSalvato(): Aspetto {
  return leggiAspetto(localStorage.getItem(CHIAVE));
}

export function applicaAspetto(a: Aspetto) {
  const html = document.documentElement;
  html.dataset.accento = a.accento;
  html.dataset.tema = a.tema;
  // Solo i due campi: a volte arriva il profilo intero, e nome ed email non servono qui
  localStorage.setItem(CHIAVE, JSON.stringify({ accento: a.accento, tema: a.tema }));

  // Il colore della barra in alto sul telefono segue lo sfondo del tema
  const fondo = getComputedStyle(html).getPropertyValue("--fondo").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", fondo);
}

// All'uscita: via la copia, e torna l'aspetto predefinito (chi entra dopo non vede il tuo)
export function dimenticaAspetto() {
  applicaAspetto(PREDEFINITO);
  localStorage.removeItem(CHIAVE);
}
