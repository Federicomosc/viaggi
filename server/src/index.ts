// =============================================================
//  SERVER: punto di partenza
//
//  Qui si crea il server e si agganciano i gruppi di rotte.
//  Le rotte vere stanno nella cartella routes/, una per argomento:
//    routes/trips.ts       → i viaggi
//    routes/activities.ts  → il programma (attività)
//    routes/checklist.ts   → le cose da portare
//    routes/booking.ts     → le prenotazioni
//    routes/stops.ts       → le tappe del percorso
//  Il database e le tabelle stanno in db.ts.
// =============================================================

import express from "express";
import { tripsRouter } from "./routes/trips";
import { activitiesRouter } from "./routes/activities";
import { checklistRouter } from "./routes/checklist";
import { bookingsRouter } from "./routes/booking";
import { stopsRouter } from "./routes/stops";

const PORT = 3001;

const app = express();

// Insegna al server a leggere i dati JSON che arrivano nelle richieste
// (senza questa riga, req.body sarebbe undefined)
app.use(express.json());

// Aggancia i gruppi di rotte sotto "/api".
// Esempio: tripsRouter.get("/trips") risponde a GET /api/trips
app.use("/api", tripsRouter);
app.use("/api", activitiesRouter);
app.use("/api", checklistRouter);
app.use("/api", bookingsRouter);
app.use("/api", stopsRouter);

// Avvia il server e lo mette in ascolto sulla porta
app.listen(PORT, () => console.log(`Server su http://localhost:${PORT}`));
