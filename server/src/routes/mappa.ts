// =============================================================
//  ROTTE: MAPPA
//
//  GET /api/trips/:id/mappa?cerca=N → i punti da mettere sulla mappa: le città del percorso,
//                             gli hotel e le attività che hanno un luogo.
//                             cerca = quanti luoghi nuovi chiedere a OpenStreetMap (0-8, uno al secondo):
//                             con 0 risponde subito con quelli già noti, e "mancano" dice quanti restano
// =============================================================

import { Router } from "express";
import { tutte } from "../db";
import { giaCercati, ricerche, trovaPrimo, type Coordinate } from "../luoghi";

export const mappaRouter = Router();

type Punto = Coordinate & {
  tipo: "citta" | "hotel" | "attivita" | "idea";
  id: number;
  titolo: string;
  sotto: string | null;    // la zona, es. "Shinjuku"
  data: string;
  fine: string | null;     // città e hotel: l'ultimo giorno
  ora: string | null;      // attività: a che ora
  etichetta?: string | null;   // idee: il tipo di posto, es. "Ristorante"
  foto?: string | null;        // idee: l'immagine di Wikipedia, se c'è
  categoria?: string | null;   // attività: visita, cibo, shopping, trasporto, altro (le vecchie non ce l'hanno)
  arrivo?: string | null;      // attività: come ci arrivi ("A piedi, 15 minuti")
  prenotato?: string | null;   // attività: cosa hai prenotato ("4 posti")
  preciso: boolean;        // false = trovato solo il quartiere o la città, non il posto esatto
};

mappaRouter.get("/trips/:id/mappa", async (req, res) => {
  const tripId = Number(req.params.id);
  const [stops, hotel, attivita, idee] = await Promise.all([
    tutte<{ id: number; city: string; start: string; end: string }>(`SELECT id, city, start, "end" FROM stops WHERE trip_id = ? ORDER BY start`, tripId),
    tutte<{ id: number; title: string; place: string | null; date: string; end_date: string | null }>(`SELECT id, title, place, date, end_date FROM bookings WHERE trip_id = ? AND type = 'hotel' ORDER BY date`, tripId),
    tutte<{ id: number; title: string; place: string | null; date: string; time: string | null; category: string | null; transfer: string | null; booked: string | null; lat: number | null; lng: number | null }>(`SELECT id, title, place, date, time, category, transfer, booked, lat, lng FROM activities
           WHERE trip_id = ? AND ((place IS NOT NULL AND place <> '') OR lat IS NOT NULL) ORDER BY date, time`, tripId),
    tutte<{ id: number; nome: string; zona: string | null; tipo: string | null; foto: string | null; lat: number; lng: number }>(`SELECT id, nome, zona, tipo, foto, lat, lng FROM idee WHERE trip_id = ? ORDER BY id`, tripId),
  ]);

  // In che città sei quel giorno (per cercare "Shinjuku, Tokyo" e non solo "Shinjuku")
  const cittaDel = (giorno: string) => stops.find((s) => s.start <= giorno && giorno <= s.end)?.city ?? null;

  const prove = {
    citta: stops.map((s) => ricerche(s.city, null, null)),
    hotel: hotel.map((h) => ricerche(h.title, h.place, cittaDel(h.date))),
    // Prima il nome dell'attività nella sua zona ("Ramen da Fuunji, Shinjuku, Tokyo"), poi solo la zona
    // (non per quelle col posto scelto dai suggerimenti: hanno già le coordinate)
    attivita: attivita.map((a) => (a.lat === null ? ricerche(a.title, a.place, cittaDel(a.date)) : [])),
  };
  const domande = Math.min(8, Math.max(0, Number(req.query.cerca ?? 8) || 0));
  const budget = await giaCercati(Object.values(prove).flat(2), domande);
  const punti: Punto[] = [];
  let mancano = 0;
  const aggiungi = async (testi: string[], p: Omit<Punto, "lat" | "lng" | "preciso">) => {
    const dove = await trovaPrimo(testi, budget);
    if (dove) punti.push({ ...p, ...dove });
    else if (dove === undefined) mancano++;
  };

  for (const [i, s] of stops.entries())
    await aggiungi(prove.citta[i], { tipo: "citta", id: s.id, titolo: s.city, sotto: null, data: s.start, fine: s.end, ora: null });
  for (const [i, h] of hotel.entries())
    await aggiungi(prove.hotel[i], { tipo: "hotel", id: h.id, titolo: h.title, sotto: h.place, data: h.date, fine: h.end_date, ora: null });
  for (const [i, a] of attivita.entries()) {
    const p = { tipo: "attivita" as const, id: a.id, titolo: a.title, sotto: a.place, data: a.date, fine: null, ora: a.time, categoria: a.category, arrivo: a.transfer, prenotato: a.booked };
    if (a.lat !== null && a.lng !== null) punti.push({ ...p, lat: a.lat, lng: a.lng, preciso: true });
    else await aggiungi(prove.attivita[i], p);
  }
  // Le idee hanno sempre le coordinate: le hai scelte sulla mappa. data vuota = non ancora in un giorno
  for (const d of idee)
    punti.push({ tipo: "idea", id: d.id, titolo: d.nome, sotto: d.zona, etichetta: d.tipo, foto: d.foto, data: "", fine: null, ora: null, lat: d.lat, lng: d.lng, preciso: true });

  res.json({ punti, mancano });
});
