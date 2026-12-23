// =============================================================
//  ROTTE: ATTIVITÀ (il programma di un viaggio)
//
//  GET    /api/trips/:id/activities  → le attività di un viaggio
//  POST   /api/trips/:id/activities  → aggiunge un'attività a un viaggio
//  DELETE /api/activities/:id        → elimina un'attività
// =============================================================

import { Router } from "express";
import { coordinate } from "../posto";
import { dateStorte, troppoLungo, type Corpo } from "../testo";
import { aggiorna, tutte, una, rottaElimina, trovaViaggio } from "../db";

export const activitiesRouter = Router();

// Le categorie ammesse (le stesse del CHECK nella tabella)
const CATEGORIES: readonly unknown[] = ["visita", "cibo", "escursione", "shopping", "trasporto", "altro"];

// -------------------------------------------------------------
//  LEGGI: le attività di un viaggio, in ordine di giorno e ora
// -------------------------------------------------------------
activitiesRouter.get("/trips/:id/activities", async (req, res) => {
  res.json(await tutte(
    "SELECT * FROM activities WHERE trip_id = ? ORDER BY date, time IS NULL, time",
    Number(req.params.id)
  ));
});

// Controlla i dati di un'attività, nuova o modificata.
// Restituisce il messaggio d'errore, oppure null se va tutto bene.
function controllaAttivita(dati: Corpo, trip: { start: string; end: string }) {
  if (!dati.title || !dati.date) return "Titolo e giorno sono obbligatori";
  const lungo = troppoLungo(dati, ["title", "place", "transfer", "booked", "transfer_after"]);
  const storte = dateStorte([dati.date], [dati.time, dati.end_time]);
  if (lungo || storte) return lungo ?? storte;
  if (dati.category && !CATEGORIES.includes(dati.category)) return "Categoria non valida";
  // "fino alle 10:30" ha senso solo se c'è anche l'ora d'inizio
  if (dati.end_time && !dati.time) return "Per l'ora di fine serve anche l'ora di inizio";
  // Regola: il giorno deve stare dentro le date del viaggio
  const giorno = dati.date as string;   // dateStorte l'ha appena controllato
  if (giorno < trip.start || giorno > trip.end) return "Il giorno deve essere dentro le date del viaggio";
  return null;
}


// -------------------------------------------------------------
//  CREA: aggiunge un'attività a un viaggio
// -------------------------------------------------------------
activitiesRouter.post("/trips/:id/activities", async (req, res) => {
  const tripId = Number(req.params.id);
  const { date, time, end_time, title, place, category, transfer, booked, transfer_after } = req.body;

  // Leggo il viaggio: mi servono le sue date per i controlli
  const trip = await trovaViaggio(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaAttivita(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  // tutto tranne giorno e titolo è facoltativo: se è vuoto salvo null
  const dove = coordinate(req.body.lat, req.body.lng);
  const activity = await una(
    `INSERT INTO activities (trip_id, date, time, end_time, title, place, category, transfer, booked, transfer_after, lat, lng)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
    tripId, date, time || null, end_time || null, title, place || null, category || null,
    transfer || null, booked || null, transfer_after || null, dove?.lat ?? null, dove?.lng ?? null
  );
  res.status(201).json(activity);
});

// -------------------------------------------------------------
//  MODIFICA: cambia un'attività che c'è già
// -------------------------------------------------------------
activitiesRouter.put("/activities/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { date, time, end_time, title, place, category, transfer, booked, transfer_after } = req.body;

  // Leggo l'attività com'è adesso: mi serve sapere di quale viaggio è
  const vecchia = await una<{ trip_id: number }>("SELECT trip_id FROM activities WHERE id = ?", id);
  if (!vecchia) {
    res.status(404).json({ error: "Attività non trovata" });
    return;
  }

  // Leggo il suo viaggio: mi servono le date per i controlli
  const trip = await trovaViaggio(vecchia.trip_id);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaAttivita(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const dove = coordinate(req.body.lat, req.body.lng);
  res.json(await aggiorna("activities", id, {
    date, time: time || null, end_time: end_time || null, title, place: place || null, category: category || null,
    transfer: transfer || null, booked: booked || null, transfer_after: transfer_after || null, lat: dove?.lat ?? null, lng: dove?.lng ?? null,
  }, res.locals.cambiati));
});

// ELIMINA: un'attività dato il suo id
activitiesRouter.delete("/activities/:id", rottaElimina("activities", "Attività non trovata"));
