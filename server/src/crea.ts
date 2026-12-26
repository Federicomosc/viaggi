// Le rotte e i controlli, agganciati nell'ordine giusto. Lo usano index.ts (il server vero) e i test, che ci mettono un accesso finto
// (non si chiama app.ts: Vercel lo prenderebbe per il punto di partenza al posto di index.ts)
import express, { type Express, type RequestHandler } from "express";
import { tripsRouter } from "./routes/trips";
import { activitiesRouter } from "./routes/activities";
import { checklistRouter } from "./routes/checklist";
import { bookingsRouter } from "./routes/booking";
import { stopsRouter } from "./routes/stops";
import { membersRouter } from "./routes/members";
import { completaEliminazioni, meRouter } from "./routes/me";
import { invitiRouter } from "./routes/inviti";
import { speseRouter } from "./routes/spese";
import { allegatiRouter } from "./routes/allegati";
import { percorsiRouter } from "./routes/percorsi";
import { fotoRouter } from "./routes/foto";
import { ideeRouter } from "./routes/idee";
import { questRouter } from "./routes/quest";
import { ristorantiRouter } from "./routes/ristoranti";
import { controllaViaggio } from "./viaggio";
import { mandaPromemoria } from "./notifiche";
import { esegui } from "./db";
import { nienteDoppioni } from "./richieste";
import { unisciModifiche } from "./unione";
import { guasto } from "./guasto";

export function creaApp(login: RequestHandler, app: Express = express()) {
app.disable("x-powered-by");
// Risposte personali: nessuno in mezzo le deve tenere (la copia per quando non c'è rete la fa l'app, public/sw.js)
// X-Kippu firma ogni risposta di questo server: senza, a rispondere è stato qualcun altro (l'hosting, il Wi-Fi di un albergo) e l'app non ci crede.
// "fuori" (viaggio.ts) = questo viaggio non c'è più, o non è più tuo: è l'unica risposta che fa buttare le copie di un viaggio
app.use("/api", (_req, res, next) => { res.set({ "X-Kippu": "1", "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" }); next(); });

// Insegna al server a leggere i dati JSON che arrivano nelle richieste
// (senza questa riga, req.body sarebbe undefined)
app.use(express.json(), (req, _res, next) => { req.body ??= {}; next(); });   // senza corpo: niente dati, non un guasto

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
  res.json({ account_chiusi: await completaEliminazioni(), viaggi_avvisati: await mandaPromemoria(new Date().toISOString().slice(0, 10)) });
});

app.use("/api", login, controllaViaggio, nienteDoppioni, unisciModifiche);

app.use("/api", tripsRouter, activitiesRouter, checklistRouter, bookingsRouter, stopsRouter, membersRouter, meRouter, invitiRouter, speseRouter, allegatiRouter, percorsiRouter, fotoRouter, ideeRouter, ristorantiRouter, questRouter);

// Un errore che nessuna rotta ha previsto (database lento, un bug): senza questo Express risponde
// con una pagina HTML che l'app non sa leggere, e tu non vedi niente. Così vedi l'avviso rosso.
app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error("Errore:", guasto(err));   // si legge su Vercel → progetto → Logs
  if (res.headersSent) return next(err);
  // Una richiesta scritta male o troppo grande: la colpa non è del server
  const stato = (err as { status?: number }).status;
  if (stato === 410) return void res.status(410).json({ error: (err as Error).message });
  // Mancano tabelle o colonne nuove: meglio non salvare che salvare senza protezioni
  if (["42P01", "42703"].includes((err as { code?: string }).code ?? "")) return void res.status(503).json({ error: "Kippu si sta aggiornando: riprova tra qualche minuto." });
  if (stato === 400 || stato === 413) return void res.status(stato).json({ error: "Dati non validi" });
  res.status(500).json({ error: "Qualcosa è andato storto. Riprova tra poco." });
});

return app;
}
