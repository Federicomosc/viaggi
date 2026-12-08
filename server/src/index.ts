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
//    routes/members.ts     → chi viaggia con te
//    routes/me.ts          → il tuo profilo (pagina Account)
//    routes/spese.ts       → le spese e i pagamenti
//    routes/allegati.ts    → biglietti e documenti (PDF e foto)
//  Il collegamento al database sta in db.ts, le tabelle in schema.sql.
// =============================================================

import express from "express";
import { tripsRouter } from "./routes/trips";
import { activitiesRouter } from "./routes/activities";
import { checklistRouter } from "./routes/checklist";
import { bookingsRouter } from "./routes/booking";
import { stopsRouter } from "./routes/stops";
import { membersRouter } from "./routes/members";
import { meRouter } from "./routes/me";
import { invitiRouter } from "./routes/inviti";
import { speseRouter } from "./routes/spese";
import { allegatiRouter } from "./routes/allegati";
import { richiediLogin } from "./login";
import { controllaViaggio } from "./viaggio";

const PORT = 3001;

const app = express();

// Insegna al server a leggere i dati JSON che arrivano nelle richieste
// (senza questa riga, req.body sarebbe undefined)
app.use(express.json());

// Aggancia i gruppi di rotte sotto "/api".
// Esempio: tripsRouter.get("/trips") risponde a GET /api/trips
// Prima delle rotte: senza login il server non risponde (vedi login.ts),
// e chi non è in un viaggio non ne vede niente (vedi viaggio.ts)
app.use("/api", richiediLogin, controllaViaggio);

app.use("/api", tripsRouter, activitiesRouter, checklistRouter, bookingsRouter, stopsRouter, membersRouter, meRouter, invitiRouter, speseRouter, allegatiRouter);

// Avvia il server e lo mette in ascolto sulla porta
app.listen(PORT, () => console.log(`Server su http://localhost:${PORT}`));
