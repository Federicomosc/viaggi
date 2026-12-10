// Un menu o una lista aperta si chiude da sola se tocchi fuori, o premi Esc.
// zona: il pezzo di pagina che conta come "dentro" (es. il bottone ··· e il suo menu)
import { useEffect, type RefObject } from "react";

export function useChiudiFuori(zona: RefObject<HTMLElement | null>, aperto: boolean, chiudi: () => void) {
  useEffect(() => {
    if (!aperto) return;
    const tocco = (e: PointerEvent) => {
      if (!zona.current?.contains(e.target as Node)) chiudi();
    };
    const tasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi();
    };
    document.addEventListener("pointerdown", tocco);
    document.addEventListener("keydown", tasto);
    return () => {
      document.removeEventListener("pointerdown", tocco);
      document.removeEventListener("keydown", tasto);
    };
  }, [zona, aperto, chiudi]);
}
