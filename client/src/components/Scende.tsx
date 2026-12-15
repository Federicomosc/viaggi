// Un riquadro (es. un modulo) che quando compare scende piano, e quando `via` diventa true
// risale piano e poi chiama `onFine` (lì si toglie davvero). Con `porta`, aprendosi,
// fa scorrere la pagina (morbida) fino a mettere il suo inizio in alto, sotto la barra:
// così il campo dove scrivi resta sopra la tastiera del telefono.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

const MORBIDA = "cubic-bezier(0.22, 1, 0.36, 1)";
const fermo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// La pagina scorre fotogramma per fotogramma insieme al riquadro che cresce
// (uno scorrimento "smooth" normale si fermerebbe subito: in fondo alla pagina non c'è ancora spazio).
// Se tocchi lo schermo intanto, si ferma e decidi tu
function portaSu(el: HTMLElement) {
  const da = window.scrollY;
  const a = Math.max(0, el.getBoundingClientRect().top + da - 52 - 16);   // 52 la barra sottile in alto
  if (fermo()) return window.scrollTo(0, a);
  const t0 = performance.now();
  let fermato = false;
  const ferma = () => { fermato = true; };
  window.addEventListener("touchstart", ferma, { once: true });
  const passo = (t: number) => {
    const x = Math.min(1, (t - t0) / 650);
    if (fermato) return;
    window.scrollTo(0, da + (a - da) * (1 - (1 - x) ** 3));   // parte svelta e si posa piano
    if (x < 1) requestAnimationFrame(passo);
    else window.removeEventListener("touchstart", ferma);
  };
  requestAnimationFrame(passo);
}

// Taglia quello che esce dal riquadro mentre cambia altezza. Su iPhone overflow da solo
// a volte lascia fuori alcuni pezzi (es. i campi dell'ora): clip-path li taglia sempre
function taglia(el: HTMLElement, si = true) {
  el.style.overflow = si ? "hidden" : "";
  el.style.clipPath = si ? "inset(0)" : "";
}

export default function Scende({ via = false, onFine, porta = false, children }: {
  via?: boolean;
  onFine?: () => void;
  porta?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  // Compare: da altezza zero alla sua (prima che lo schermo si ridisegni, così non si vede mai a scatto)
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (porta) portaSu(el);
    if (fermo()) return;
    taglia(el);   // solo durante l'animazione: dopo, i suggerimenti del luogo possono sbordare
    const a = el.animate(
      [{ height: "0px", opacity: 0 }, { height: `${el.scrollHeight}px`, opacity: 1 }],
      { duration: 600, easing: MORBIDA },
    );
    a.onfinish = () => taglia(el, false);
  }, [porta]);

  // Se ne va: dalla sua altezza a zero, poi onFine.
  // Se intanto la riapri (via torna false) o sparisce, la chiusura si annulla e onFine non arriva
  const fine = useRef(onFine);
  useEffect(() => { fine.current = onFine; });
  useEffect(() => {
    const el = ref.current;
    if (!via || !el) return;
    // se stavi scrivendo dentro, prima giù la tastiera
    if (document.activeElement instanceof HTMLElement && el.contains(document.activeElement)) document.activeElement.blur();
    if (fermo()) { fine.current?.(); return; }
    taglia(el);
    const a = el.animate(
      [{ height: `${el.offsetHeight}px`, opacity: 1 }, { height: "0px", opacity: 0 }],
      { duration: 480, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" },
    );
    a.onfinish = () => fine.current?.();
    return () => { a.onfinish = null; a.cancel(); taglia(el, false); };
  }, [via]);

  // flow-root: i margini del contenuto restano sempre dentro il riquadro, così l'altezza a fine animazione
  // è uguale a quella vera (senza, alla fine il riquadro "scattava" di qualche pixel)
  return <div ref={ref} style={{ display: "flow-root" }}>{children}</div>;
}

// Il modo più semplice: <Apre aperta={...}>…</Apre> al posto di {aperta && …}.
// Quando `aperta` diventa false il contenuto resta ancora un attimo, il tempo di risalire piano.
// (Va bene quando il contenuto non cambia chiudendosi; se cambia, usa Scende con via/onFine)
export function Apre({ aperta, porta, children }: { aperta: boolean; porta?: boolean; children: ReactNode }) {
  const [vivo, setVivo] = useState(aperta);
  if (aperta && !vivo) setVivo(true);
  if (!vivo) return null;
  return <Scende via={!aperta} onFine={() => setVivo(false)} porta={porta}>{children}</Scende>;
}
