import express from "express";
import { db } from "./db";              // il database creato in db.ts

const app = express();
app.use(express.json());

// LEGGI: tutti i viaggi, ordinati per data di inizio
app.get("/api/trips", (_req, res) => {
  const trips = db.prepare("SELECT * FROM trips ORDER BY start").all();
  res.json(trips);
});

// LEGGI UNO: un viaggio dato il suo id
app.get("/api/trips/:id", (req, res) => {
  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(Number(req.params.id));

  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  res.json(trip);
});

// CREA: un nuovo viaggio
app.post("/api/trips", (req, res) => {
  const { name, start, end } = req.body;

  if (!name || !start || !end) {         // il server ricontrolla sempre!
    res.status(400).json({ error: "Nome e date sono obbligatori" });
    return;
  }
  
  if (end < start) {
    res.status(400).json({ error: "La data di fine non può essere prima dell'inizio" });
    return;
  }

  const result = db
    .prepare("INSERT INTO trips (name, start, end) VALUES (?, ?, ?)")
    .run(name, start, end);

  // rileggo il viaggio appena creato, con l'id assegnato dal database
  const newTrip = db.prepare("SELECT * FROM trips WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(newTrip);
});

// ELIMINA: un viaggio dato il suo id
app.delete("/api/trips/:id", (req, res) => {
  const result = db.prepare("DELETE FROM trips WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {            // nessuna riga eliminata = id inesistente
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  res.status(204).end();
});

// MODIFICA: aggiorna un viaggio esistente
app.put("/api/trips/:id", (req, res) => {
  const id = Number(req.params.id);
  const { name, start, end } = req.body;

  if (!name || !start || !end) {
    res.status(400).json({ error: "Nome e date sono obbligatori" });
    return;
  }

  if (end < start) {
    res.status(400).json({ error: "La data di fine non può essere prima dell'inizio" });
    return;
  }

  const result = db
    .prepare("UPDATE trips SET name = ?, start = ?, end = ? WHERE id = ?")
    .run(name, start, end, id);

  if (result.changes === 0) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(id);
  res.json(trip);
});

// ATTIVITÀ: leggi quelle di un viaggio, in ordine di giorno e ora
app.get("/api/trips/:id/activities", (req, res) => {
  const activities = db
    .prepare("SELECT * FROM activities WHERE trip_id = ? ORDER BY date, time")
    .all(Number(req.params.id));
  res.json(activities);
});

// ATTIVITÀ: aggiungine una a un viaggio
app.post("/api/trips/:id/activities", (req, res) => {
  const tripId = Number(req.params.id);
  const { date, time, title, place } = req.body;

  if (!title || !date) {
    res.status(400).json({ error: "Titolo e giorno sono obbligatori" });
    return;
  }

  const trip = db.prepare("SELECT * FROM trips WHERE id = ?").get(tripId) as {start: string; end: string} | undefined;
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // Regola: il giorno deve stare dentro le date del viaggio
  if (date < trip.start || date > trip.end ) {
    res.status(400).json({ error: "Il giorno deve essere dentro le date del viaggio" });
    return;
  }

  const result = db
    .prepare("INSERT INTO activities (trip_id, date, time, title, place) VALUES (?, ?, ?, ?, ?)")
    .run(tripId, date, time || null, title, place || null);

  const activity = db.prepare("SELECT * FROM activities WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(activity);
});

// ATTIVITÀ: elimina
app.delete("/api/activities/:id", (req, res) => {
  const result = db.prepare("DELETE FROM activities WHERE id = ?").run(Number(req.params.id));

  if (result.changes === 0) {
    res.status(404).json({ error: "Attività non trovata" });
    return;
  }

  res.status(204).end();
});

app.listen(3001, () => console.log("Server su http://localhost:3001"));