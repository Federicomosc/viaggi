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
import { mappaRouter } from "./routes/mappa";
import { ideeRouter } from "./routes/idee";
import { ristorantiRouter } from "./routes/ristoranti";
import { richiediLogin } from "./login";
import { controllaViaggio } from "./viaggio";
import { mandaPromemoria } from "./notifiche";
import { esegui } from "./db";
import { nienteDoppioni } from "./richieste";
import { unisciModifiche } from "./unione";

const PORT = 3001;

const app = express();
app.disable("x-powered-by");

// Insegna al server a leggere i dati JSON che arrivano nelle richieste
// (senza questa riga, req.body sarebbe undefined)
app.use(express.json());

// Aggancia i gruppi di rotte sotto "/api".
// Esempio: tripsRouter.get("/trips") risponde a GET /api/trips
// Prima delle rotte: senza login il server non risponde (vedi login.ts),
// e chi non è in un viaggio non ne vede niente (vedi viaggio.ts)
// I promemoria del mattino: li chiama Vercel Cron (vedi "crons" in vercel.json), non un utente,
// quindi stanno prima del login. Vercel manda la parola segreta CRON_SECRET: senza, niente.
app.get("/api/cron/promemoria", async (req, res) => {
  if (!process.env.CRON_SECRET || req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
    res.status(401).json({ error: "Solo per Vercel Cron" });
    return;
  }
  await esegui("DELETE FROM richieste WHERE creata_il < now() - interval '90 days'");   // nessun telefono riprova dopo tre mesi
  res.json({ viaggi_avvisati: await mandaPromemoria(new Date().toISOString().slice(0, 10)) });
});

app.use("/api", richiediLogin, controllaViaggio, nienteDoppioni, unisciModifiche);

app.use("/api", tripsRouter, activitiesRouter, checklistRouter, bookingsRouter, stopsRouter, membersRouter, meRouter, invitiRouter, speseRouter, allegatiRouter, mappaRouter, ideeRouter, ristorantiRouter);

// Un errore che nessuna rotta ha previsto (database lento, un bug): senza questo Express risponde
// con una pagina HTML che l'app non sa leggere, e tu non vedi niente. Così vedi l'avviso rosso.
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Errore:", err);   // si legge su Vercel → progetto → Logs
  if (res.headersSent) return next(err);
  // Una richiesta scritta male o troppo grande: la colpa non è del server
  const stato = (err as { status?: number }).status;
  if (stato === 400 || stato === 413) return void res.status(stato).json({ error: "Dati non validi" });
  res.status(500).json({ error: "Qualcosa è andato storto. Riprova tra poco." });
});

// Avvia il server e lo mette in ascolto sulla porta
app.listen(PORT, () => console.log(`Server su http://localhost:${PORT}`));
