// Il viaggio aperto, per tutte le sue schede: lo dà TripDetailPage.
// (Non uso il contesto di React Router: arriva solo alla scheda aperta,
// mentre sul telefono anche quelle vicine sono già pronte, per scorrere col dito.)
import { createContext, useContext } from "react";
import type { Trip } from "./types";

export const ViaggioContext = createContext<Trip | undefined>(undefined);

export const useViaggio = () => useContext(ViaggioContext)!;
// Per i pezzi che si usano anche fuori da un viaggio (es. i Consigli nella Home)
export const useViaggioSeCe = () => useContext(ViaggioContext);
