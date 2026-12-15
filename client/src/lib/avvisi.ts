// Gli avvisi di Kippu, al posto delle finestre grigie del browser (alert e confirm):
// - avvisa("Copiato")                       → un riquadro in basso che sparisce da solo
// - await conferma("Eliminare il viaggio?") → un pannello dal basso con il bottone rosso e Annulla
// - eliminaConAnnulla(...)                  → sparisce subito, "Annulla" per 5 secondi, poi si elimina davvero
// Li mostra components/Avvisi.tsx (messo una volta sola in App.tsx).

export type Avviso = { id: number; testo: string; azione?: { nome: string; fai: () => void } };
export type Domanda = { testo: string; si: string; no: string; rispondi: (si: boolean) => void };

type Schermo = { avviso: (a: Avviso) => void; domanda: (d: Domanda) => void };
let schermo: Schermo | null = null;
let conta = 0;

// Avvisi.tsx si collega qui quando compare; restituisce come scollegarsi
export function collegaAvvisi(s: Schermo) {
  schermo = s;
  return () => { if (schermo === s) schermo = null; };
}

export function avvisa(testo: string, azione?: Avviso["azione"]) {
  if (!schermo) return window.alert(testo);   // non dovrebbe capitare: Avvisi è sempre nella pagina
  schermo.avviso({ id: ++conta, testo, azione });
}

export function conferma(testo: string, si = "Elimina", no = "Annulla"): Promise<boolean> {
  if (!schermo) return Promise.resolve(window.confirm(testo));
  const s = schermo;
  return new Promise((rispondi) => s.domanda({ testo, si, no, rispondi }));
}

// Il tempo per ripensarci: quanto resta l'avviso con "Annulla"
export const PER_RIPENSARCI = 5000;

// Toglie dalla pagina (`togli`), avvisa con "Annulla" e dopo 5 secondi elimina davvero sul server.
// Annulla → `rimetti` e il server non sa niente. Se il server dice di no → `rimetti` (l'errore lo mostra elimina).
// `bottone`: il bottone premuto; la sua riga (<li>) si chiude piano prima di sparire, invece di scattare via.
export function eliminaConAnnulla(testo: string, togli: () => void, rimetti: () => void, eliminaDavvero: () => Promise<boolean>, bottone?: Element) {
  const riga = bottone?.closest("li");
  if (riga instanceof HTMLElement && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    riga.style.overflow = "hidden";
    riga.animate(
      [{ height: `${riga.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0, paddingTop: 0, paddingBottom: 0, marginTop: 0, marginBottom: 0, borderWidth: 0 }],
      { duration: 380, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" }
    ).onfinish = togli;
  } else togli();
  const tra = window.setTimeout(async () => {
    if (!(await eliminaDavvero())) rimetti();
  }, PER_RIPENSARCI);
  avvisa(testo, { nome: "Annulla", fai: () => { clearTimeout(tra); rimetti(); } });
}
