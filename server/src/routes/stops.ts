// =============================================================
//  ROTTE: TAPPE (le città del percorso)
//
//  GET    /api/trips/:id/stops  → le tappe di un viaggio, in ordine di data
//  POST   /api/trips/:id/stops  → aggiunge una tappa a un viaggio
//  PUT    /api/stops/:id        → modifica una tappa
//  DELETE /api/stops/:id        → elimina una tappa
// =============================================================

import { Router } from "express";
import { aggiorna, tutte, una, rottaElimina, trovaViaggio } from "../db";
import { dateStorte, parola, troppoLungo, type Corpo } from "../testo";
import { coordinate } from "../posto";

export const stopsRouter = Router();

// -------------------------------------------------------------
//  LEGGI: le tappe di un viaggio, dalla prima all'ultima
// -------------------------------------------------------------
stopsRouter.get("/trips/:id/stops", async (req, res) => {
  res.json(await tutte(`SELECT * FROM stops WHERE trip_id = ? ORDER BY start, "end"`, Number(req.params.id)));
});

// Il messaggio d'errore, oppure null se va tutto bene
function controllaTappa(dati: Corpo, trip: { start: string; end: string } | undefined) {
  if (!trip) return "Viaggio non trovato";
  if (!dati.city || !dati.start || !dati.end) return "Città, arrivo e partenza sono obbligatori";
  const lungo = troppoLungo(dati, ["city"]);
  const storte = dateStorte([dati.start, dati.end]);
  if (lungo || storte) return lungo ?? storte;
  // Le date "AAAA-MM-GG" si confrontano come testo (dateStorte le ha appena controllate)
  const dal = dati.start as string, al = dati.end as string;
  if (al < dal) return "Non puoi ripartire prima di arrivare";
  if (dal < trip.start || al > trip.end) return "La tappa deve stare dentro le date del viaggio";
  return null;
}

function valori(d: Corpo) {
  const dove = coordinate(d.lat, d.lng);
  return { city: d.city, start: d.start, end: d.end, lat: dove?.lat ?? null, lng: dove?.lng ?? null, design: parola(d.design), motivo: parola(d.motivo), visitata: d.visitata === true };
}

// -------------------------------------------------------------
//  CREA: aggiunge una tappa a un viaggio
// -------------------------------------------------------------
stopsRouter.post("/trips/:id/stops", async (req, res) => {
  const tripId = Number(req.params.id);
  const error = controllaTappa(req.body, await trovaViaggio(tripId));
  if (error) {
    res.status(400).json({ error });
    return;
  }
  res.status(201).json(await una(
    `INSERT INTO stops (trip_id, city, start, "end", lat, lng, design, motivo, visitata) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    tripId, ...Object.values(valori(req.body))
  ));
});

// MODIFICA: una tappa (città, date, posizione, immagine, timbro)
stopsRouter.put("/stops/:id", async (req, res) => {
  const error = controllaTappa(req.body, await trovaViaggio(res.locals.viaggio.id));
  if (error) {
    res.status(400).json({ error });
    return;
  }
  res.json(await aggiorna("stops", Number(req.params.id), valori(req.body), res.locals.cambiati));
});

// ELIMINA: una tappa dato il suo id
stopsRouter.delete("/stops/:id", rottaElimina("stops", "Tappa non trovata"));
