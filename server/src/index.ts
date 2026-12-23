// =============================================================
//  SERVER: punto di partenza
//
//  Qui si crea il server; i gruppi di rotte li aggancia crea.ts.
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
import { creaApp } from "./crea";
import { richiediLogin } from "./login";

const PORT = 3001;

const app = creaApp(richiediLogin, express());

// Avvia il server e lo mette in ascolto sulla porta
app.listen(PORT, () => console.log(`Server su http://localhost:${PORT}`));
