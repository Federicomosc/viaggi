import express from "express";

const app = express();
app.use(express.json());

const trips = [
  { id: 1, name: "Weekend a Roma", start: "2027-05-10", end: "2027-05-12" },
];

app.get("/api/trips", (_req, res) => {
  res.json(trips);
});

app.post("/api/trips", (req, res) => {
  const newTrip = { id: Date.now(), ...req.body };
  trips.push(newTrip);
  res.status(201).json(newTrip);
});

app.delete("/api/trips/:id", (req, res) => {
  const id = Number(req.params.id);
  const index = trips.findIndex((t) => t.id === id);  // in che posizione è?

  if (index === -1) {                    // -1 = non trovato
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  trips.splice(index, 1);                // toglie 1 elemento in quella posizione
  res.status(204).end();                 // 204 = "fatto, non ho niente da rimandarti"
});

app.listen(3001, () => console.log("Server su http://localhost:3001"));