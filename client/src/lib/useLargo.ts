// Sei sul computer (finestra larga almeno 1200 px)? Si aggiorna da solo se la finestra cambia misura.
import { useSyncExternalStore } from "react";

const largo = matchMedia("(min-width: 1200px)");
const ascolta = (cambia: () => void) => {
  largo.addEventListener("change", cambia);
  return () => largo.removeEventListener("change", cambia);
};

export const useLargo = () => useSyncExternalStore(ascolta, () => largo.matches);
