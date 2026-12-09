// =============================================================
//  ROTTE: MAPPA
//
//  GET /api/trips/:id/mappa → i punti da mettere sulla mappa: le città del percorso,
//                             gli hotel e le attività che hanno un luogo
// =============================================================

import { Router } from "express";
import { tutte } from "../db";
import { ricerche, trovaPrimo, type Coordinate } from "../luoghi";

export const mappaRouter = Router();

type Punto = Coordinate & {
  tipo: "citta" | "hotel" | "attivita";
  id: number;
  titolo: string;
  sotto: string | null;    // la zona, es. "Shinjuku"
  data: string;
  fine: string | null;     // città e hotel: l'ultimo giorno
  ora: string | null;      // attività: a che ora
  preciso: boolean;        // false = trovato solo il quartiere o la città, non il posto esatto
};

mappaRouter.get("/trips/:id/mappa", async (req, res) => {
  const tripId = Number(req.params.id);
  const [stops, hotel, attivita] = await Promise.all([
    tutte(`SELECT id, city, start, "end" FROM stops WHERE trip_id = ? ORDER BY start`, tripId),
    tutte(`SELECT id, title, place, date, end_date FROM bookings WHERE trip_id = ? AND type = 'hotel' ORDER BY date`, tripId),
    tutte(`SELECT id, title, place, date, time FROM activities WHERE trip_id = ? AND place IS NOT NULL AND place <> '' ORDER BY date, time`, tripId),
  ]);

  // In che città sei quel giorno (per cercare "Shinjuku, Tokyo" e non solo "Shinjuku")
  const cittaDel = (giorno: string) => stops.find((s) => s.start <= giorno && giorno <= s.end)?.city ?? null;

  // shortcut: al massimo 12 domande nuove per volta (OpenStreetMap vuole una domanda al secondo),
  // gli altri luoghi arrivano riaprendo la mappa; se i viaggi diventano grandi, cercarli quando si salvano
  const budget = { domande: 12 };
  const punti: Punto[] = [];
  let mancano = 0;
  const aggiungi = async (testi: string[], p: Omit<Punto, "lat" | "lng" | "preciso">) => {
    const dove = await trovaPrimo(testi, budget);
    if (dove) punti.push({ ...p, ...dove });
    else if (dove === undefined) mancano++;
  };

  for (const s of stops)
    await aggiungi(ricerche(s.city, null, null), { tipo: "citta", id: s.id, titolo: s.city, sotto: null, data: s.start, fine: s.end, ora: null });
  for (const h of hotel)
    await aggiungi(ricerche(h.title, h.place, cittaDel(h.date)), { tipo: "hotel", id: h.id, titolo: h.title, sotto: h.place, data: h.date, fine: h.end_date, ora: null });
  // Prima il nome dell'attività nella sua zona ("Ramen da Fuunji, Shinjuku, Tokyo"), poi solo la zona
  for (const a of attivita)
    await aggiungi(ricerche(a.title, a.place, cittaDel(a.date)), { tipo: "attivita", id: a.id, titolo: a.title, sotto: a.place, data: a.date, fine: null, ora: a.time });

  res.json({ punti, mancano });
});
