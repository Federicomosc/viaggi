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

app.listen(3001, () => console.log("Server su http://localhost:3001"));