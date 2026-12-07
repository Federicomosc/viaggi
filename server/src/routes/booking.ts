// =============================================================
//  ROTTE: PRENOTAZIONI (voli, hotel, treni...)
//
//  GET    /api/trips/:id/bookings  → le prenotazioni di un viaggio
//  POST   /api/trips/:id/bookings  → aggiunge una prenotazione
//  DELETE /api/bookings/:id        → elimina una prenotazione
// =============================================================

import { Router } from "express";
import { db, rottaElimina, trovaViaggio } from "../db";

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
  const {
    type, title, date, code, origin, destination, depart_time, arrive_time,
    end_date, place, origin_city, destination_city, baggage, duration,
  } = req.body;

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
  // (per gli hotel no: puoi sapere l'ora del check-out e non quella del check-in)
  if (type !== "hotel" && arrive_time && !depart_time) {
    res.status(400).json({ error: "Per l'ora di arrivo serve anche quella di partenza" });
    return;
  }

  const trip = trovaViaggio(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // Il volo di andata può partire il giorno prima: spesso arrivi il giorno dopo
  const giornoPrima = new Date(trip.start + "T12:00:00Z");
  giornoPrima.setUTCDate(giornoPrima.getUTCDate() - 1);
  const inizio = type === "volo" ? giornoPrima.toISOString().slice(0, 10) : trip.start;

  if (date < inizio || date > trip.end) {
    res.status(400).json({
      error: type === "volo"
        ? "Il volo deve essere tra il giorno prima della partenza e la fine del viaggio"
        : "La data deve essere dentro le date del viaggio",
    });
    return;
  }

  // Il check-out: dopo il check-in, e non dopo la fine del viaggio
  if (end_date && (end_date < date || end_date > trip.end)) {
    res.status(400).json({ error: "Il check-out deve stare tra il check-in e la fine del viaggio" });
    return;
  }

  // code, tratta e orari sono facoltativi: se sono vuoti ("") salvo null
  const result = db
    .prepare(
      `INSERT INTO bookings (trip_id, type, title, date, code, origin, destination, depart_time, arrive_time,
                             end_date, place, origin_city, destination_city, baggage, duration)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      tripId, type, title, date, code || null,
      origin || null, destination || null, depart_time || null, arrive_time || null,
      end_date || null, place || null, origin_city || null, destination_city || null,
      baggage || null, duration || null
    );

  const booking = db.prepare("SELECT * FROM bookings WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(booking);
});

// ELIMINA: una prenotazione dato il suo id
bookingsRouter.delete("/bookings/:id", rottaElimina("bookings", "Prenotazione non trovata"));