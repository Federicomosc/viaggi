// =============================================================
//  ROTTE: PRENOTAZIONI (voli, hotel, treni...)
//
//  GET    /api/trips/:id/bookings  → le prenotazioni di un viaggio
//  POST   /api/trips/:id/bookings  → aggiunge una prenotazione
//  DELETE /api/bookings/:id        → elimina una prenotazione
// =============================================================

import { Router } from "express";
import { db } from "../db";

export const bookingsRouter = Router();

// I tipi ammessi (gli stessi del CHECK nella tabella)
const TYPES = ["volo", "hotel", "treno", "altro"];

// -------------------------------------------------------------
//  LEGGI: le prenotazioni di un viaggio, in ordine di data
// -------------------------------------------------------------
bookingsRouter.get("/trips/:id/bookings", (req, res) => {
  const bookings = db
    .prepare("SELECT * FROM bookings WHERE trip_id = ? ORDER BY date, depart_time")
    .all(Number(req.params.id));
  res.json(bookings);
});

// -------------------------------------------------------------
//  CREA: aggiunge una prenotazione a un viaggio
// -------------------------------------------------------------
bookingsRouter.post("/trips/:id/bookings", (req, res) => {
  const tripId = Number(req.params.id);
  const { type, title, date, code, origin, destination, depart_time, arrive_time } = req.body;

  if (!type || !title || !date) {
    res.status(400).json({ error: "Tipo, titolo e data sono obbligatori" });
    return;
  }

  // Controllo io prima del database: così rispondo 400 con un messaggio chiaro
  if (!TYPES.includes(type)) {
    res.status(400).json({ error: "Tipo di prenotazione non valido" });
    return;
  }
  
  // "arriva alle 07:30" ha senso solo se c'è anche l'ora di partenza
  if (arrive_time && !depart_time) {
    res.status(400).json({ error: "Per l'ora di arrivo serve anche quella di partenza" });
    return;
  }

  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(tripId) as
    { start: string; end: string } | undefined;

  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  if (date < trip.start || date > trip.end) {
    res.status(400).json({ error: "La data deve essere dentro le date del viaggio" });
    return;
  }

  // code, tratta e orari sono facoltativi: se sono vuoti ("") salvo null
  const result = db
    .prepare(
      `INSERT INTO bookings (trip_id, type, title, date, code, origin, destination, depart_time, arrive_time)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tripId, type, title, date, code || null,
      origin || null, destination || null, depart_time || null, arrive_time || null
    );

  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(booking);
});

// -------------------------------------------------------------
//  ELIMINA: una prenotazione dato il suo id
// -------------------------------------------------------------
bookingsRouter.delete("/bookings/:id", (req, res) => {
  const result = db.prepare("DELETE FROM bookings WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {
    res.status(404).json({ error: "Prenotazione non trovata" });
    return;
  }

  res.status(204).end();
});