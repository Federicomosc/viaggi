// =============================================================
//  ROTTE: PRENOTAZIONI (voli, hotel, treni...)
//
//  GET    /api/trips/:id/bookings  → le prenotazioni di un viaggio
//  POST   /api/trips/:id/bookings  → aggiunge una prenotazione
//  PUT    /api/bookings/:id        → modifica una prenotazione
//  DELETE /api/bookings/:id        → elimina una prenotazione
//  POST   /api/trips/:id/bookings/leggi → legge una mail o un biglietto e restituisce i campi (non salva)
// =============================================================

import { Router, type Response } from "express";
import { aggiorna, esegui, tutte, una, trovaViaggio } from "../db";
import { avvisaViaggio, quando } from "../notifiche";
import { corpoFile } from "./allegati";
import { leggiPrenotazioni, tipoAmmesso } from "../leggi";
import { dateStorte, troppoLungo, giorniDopo, type Corpo } from "../testo";
import { coordinate } from "../posto";
import { guasto } from "../guasto";

const COSA: Record<string, string> = { volo: "il volo", hotel: "l'hotel", treno: "il treno", bus: "il bus", auto: "l'auto", altro: "la prenotazione" };

export const bookingsRouter = Router();

// I tipi ammessi (gli stessi del CHECK nella tabella)
const TYPES: readonly unknown[] = ["volo", "hotel", "treno", "bus", "auto", "altro"];

// Il link alla prenotazione online: solo http/https (niente "javascript:"), al massimo 500 caratteri
export function linkValido(link: unknown): boolean {
  return typeof link === "string" && link.length <= 500 && /^https?:\/\/\S+$/i.test(link.trim());
}

// -------------------------------------------------------------
//  LEGGI: le prenotazioni di un viaggio, in ordine di data
// -------------------------------------------------------------
bookingsRouter.get("/trips/:id/bookings", async (req, res) => {
  // NULLS FIRST: senza orario prima, come faceva SQLite
  res.json(await tutte(
    "SELECT * FROM bookings WHERE trip_id = ? ORDER BY date, depart_time NULLS FIRST",
    Number(req.params.id)
  ));
});


function fusoValido(z: unknown) {
  try {
    new Intl.DateTimeFormat("it", { timeZone: String(z) });
    return true;
  } catch {
    return false;
  }
}

// Controlla i dati di una prenotazione, nuova o modificata.
// Restituisce il messaggio d'errore, oppure null se va tutto bene.
export function controllaPrenotazione(dati: Corpo, trip: { start: string; end: string }) {
  if (!dati.type || !dati.title || !dati.date) return "Tipo, titolo e data sono obbligatori";
  const lungo = troppoLungo(dati, ["title", "code", "origin", "destination", "place", "origin_city", "destination_city", "baggage", "duration", "numero", "scalo", "posto"]);
  const storte = dateStorte([dati.date, dati.end_date], [dati.depart_time, dati.arrive_time]);
  if (lungo || storte) return lungo ?? storte;
  if (dati.locale && String(dati.locale).length > 300) return "L'indirizzo per il taxi è troppo lungo: al massimo 300 caratteri";
  if (dati.note && String(dati.note).length > 1000) return "Le note sono troppo lunghe: al massimo 1000 caratteri";
  if ([dati.zona_partenza, dati.zona_arrivo].some((z) => z && !fusoValido(z))) return "Fuso orario non valido";

  // Controllo io prima del database: così rispondo 400 con un messaggio chiaro
  if (!TYPES.includes(dati.type)) return "Tipo di prenotazione non valido";

  // "arriva alle 07:30" ha senso solo se c'è anche l'ora di partenza
  // (per gli hotel no: puoi sapere l'ora del check-out e non quella del check-in)
  if (dati.type !== "hotel" && dati.arrive_time && !dati.depart_time) {
    return "Per l'ora di arrivo serve anche quella di partenza";
  }

  // Il volo di andata può partire il giorno prima: spesso arrivi il giorno dopo
  const inizio = dati.type === "volo" ? giorniDopo(trip.start, -1) : trip.start;

  if (dati.date < inizio || dati.date > trip.end) {
    return dati.type === "volo"
      ? "Il volo deve essere tra il giorno prima della partenza e la fine del viaggio"
      : "La data deve essere dentro le date del viaggio";
  }

  // Il check-out: dopo il check-in, e non dopo la fine del viaggio.
  // Un volo o un treno di notte può arrivare il giorno dopo la fine
  const fine = dati.type === "hotel" ? trip.end : giorniDopo(trip.end, 1);
  if (dati.end_date && (dati.end_date < dati.date || dati.end_date > fine)) {
    return dati.type === "hotel"
      ? "Il check-out deve stare tra il check-in e la fine del viaggio"
      : "L'arrivo deve stare tra la partenza e la fine del viaggio";
  }

  if (dati.link && !linkValido(dati.link)) return "Il link deve iniziare con https:// (o http://)";
  if (dati.prenotato !== undefined && typeof dati.prenotato !== "boolean") return "Prenotato deve essere sì o no";

  return null;
}

// Ogni lettura la paga la chiave di Gemini: al massimo 20 al giorno a testa,
// e 20 al giorno in tutto (anche con tanti account): circa 20 centesimi al giorno al massimo
export const LETTURE_AL_GIORNO = 20;
export const LETTURE_IN_TUTTO = 20;

// Le letture di oggi di tutti insieme, comprese quelle appena contate
export async function lettureInTutto(giorno: string) {
  return (await una<{ n: number }>("SELECT coalesce(sum(n), 0)::int AS n FROM letture WHERE giorno = ?", giorno))!.n;
}

// Conta una lettura di oggi e dice quante sono, questa compresa.
// Una query sola: anche due richieste nello stesso istante contano giusto
export async function contaLettura(uid: string, giorno: string) {
  return (await una<{ n: number }>(
    "INSERT INTO letture (uid, giorno, n) VALUES (?, ?, 1) ON CONFLICT (uid, giorno) DO UPDATE SET n = letture.n + 1 RETURNING n",
    uid, giorno
  ))!.n;
}

// Prima di ogni chiamata a Gemini (mail, biglietti, video): c'è la chiave e il tetto di oggi non è finito.
// Se no risponde lui col motivo. Prima conto, poi guardo il totale: così due richieste nello stesso istante non sforano mai
export async function puoLeggere(res: Response): Promise<boolean> {
  const no = (stato: number, error: string) => (res.status(stato).json({ error }), false);
  if (!process.env.GEMINI_API_KEY) return no(503, "La lettura con l'intelligenza artificiale non è ancora attiva su questo server");
  const giorno = new Date().toISOString().slice(0, 10);
  if ((await contaLettura(res.locals.utente.uid, giorno)) > LETTURE_AL_GIORNO) return no(429, `Per oggi hai già usato le tue ${LETTURE_AL_GIORNO} letture tra mail, biglietti, video e missioni: domani si riparte. Intanto puoi aggiungere a mano`);
  if ((await lettureInTutto(giorno)) > LETTURE_IN_TUTTO) return no(429, "Per oggi Kippu ha finito le letture tra mail, biglietti, video e missioni: domani si riparte. Intanto puoi aggiungere a mano");
  return true;
}

// -------------------------------------------------------------
//  LEGGI: dalla mail incollata (text/plain), dal PDF o dalla foto del biglietto
//  restituisce { prenotazioni: [...] } coi campi del modulo. Non salva niente.
// -------------------------------------------------------------
bookingsRouter.post("/trips/:id/bookings/leggi", corpoFile, async (req, res) => {
  const tipo = String(req.get("content-type") ?? "").split(";")[0].trim();
  const dati = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  if (!tipoAmmesso(tipo)) {
    res.status(400).json({ error: "Puoi incollare il testo della mail, o caricare un PDF o una foto del biglietto" });
    return;
  }
  if (dati.length === 0) {
    res.status(400).json({ error: "Non c'è niente da leggere" });
    return;
  }
  const trip = await trovaViaggio(Number(req.params.id));
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }
  if (!(await puoLeggere(res))) return;
  try {
    const prenotazioni = await leggiPrenotazioni(tipo, dati, trip);
    if (!prenotazioni) res.status(422).json({ error: "Non sono riuscito a leggerla: compila il modulo a mano" });
    else if (prenotazioni.length === 0) res.status(422).json({ error: "Non ho trovato prenotazioni: controlla che sia la mail di conferma" });
    else res.json({ prenotazioni });
  } catch (err) {
    console.error("Lettura della prenotazione:", guasto(err));
    const fuori = [401, 403].includes((err as { status?: number }).status ?? 0);   // la chiave di Gemini non va
    res.status(502).json({ error: fuori ? "La lettura delle mail non è ancora attiva su questo server" : "Non sono riuscito a leggerla. Riprova tra poco, o compila a mano" });
  }
});

// Le colonne che si salvano, e i loro valori presi dalla richiesta nello stesso ordine.
// Tranne tipo, titolo e data sono facoltative: se sono vuote ("") salvo null
const TESTI = ["type", "title", "date", "code", "origin", "destination", "depart_time", "arrive_time", "end_date", "place",
  "origin_city", "destination_city", "baggage", "duration", "numero", "scalo", "posto", "note", "zona_partenza", "zona_arrivo", "locale"];
const COLONNE = [...TESTI, "prenotato", "link", "lat", "lng"];
function valori(dati: Corpo) {
  const dove = coordinate(dati.lat, dati.lng);
  return [...TESTI.map((c) => dati[c] || null), dati.prenotato ?? true, (typeof dati.link === "string" && dati.link.trim()) || null, dove?.lat ?? null, dove?.lng ?? null];
}

// -------------------------------------------------------------
//  CREA: aggiunge una prenotazione a un viaggio
// -------------------------------------------------------------
bookingsRouter.post("/trips/:id/bookings", async (req, res) => {
  const tripId = Number(req.params.id);
  const { type, title } = req.body;

  // Leggo il viaggio: mi servono le sue date per i controlli
  const trip = await trovaViaggio(tripId);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaPrenotazione(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const booking = await una(
    `INSERT INTO bookings (trip_id, ${COLONNE.join(", ")}) VALUES (?, ${COLONNE.map(() => "?").join(", ")}) RETURNING *`,
    tripId, ...valori(req.body)
  );
  await avvisaViaggio(tripId, res.locals.utente.uid, `ha aggiunto ${COSA[type]} "${title}"`, `/trips/${tripId}/prenotazioni`);
  res.status(201).json(booking);
});

// -------------------------------------------------------------
//  MODIFICA: cambia una prenotazione che c'è già
// -------------------------------------------------------------
bookingsRouter.put("/bookings/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { type, title, date, depart_time } = req.body;

  // Leggo la prenotazione com'è adesso: mi serve sapere di quale viaggio è
  const vecchia = await una<{ trip_id: number; date: string; depart_time: string | null }>(
    "SELECT trip_id, date, depart_time FROM bookings WHERE id = ?", id
  );
  if (!vecchia) {
    res.status(404).json({ error: "Prenotazione non trovata" });
    return;
  }

  // Leggo il suo viaggio: mi servono le date per i controlli
  const trip = await trovaViaggio(vecchia.trip_id);
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  const error = controllaPrenotazione(req.body, trip);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const nuovi = valori(req.body);
  const booking = await aggiorna("bookings", id, Object.fromEntries(COLONNE.map((c, i) => [c, nuovi[i]])), res.locals.cambiati);
  // Cambiano giorno o ora: è importante (chi arriva in aeroporto all'ora vecchia?), avviso gli altri
  if (date !== vecchia.date || (depart_time || null) !== vecchia.depart_time) {
    await avvisaViaggio(vecchia.trip_id, res.locals.utente.uid,
      `ha spostato ${COSA[type]} "${title}": ora è il ${quando(date, depart_time || null)}`, `/trips/${vecchia.trip_id}/prenotazioni`);
  }
  res.json(booking);
});

// ELIMINA: una prenotazione dato il suo id
bookingsRouter.delete("/bookings/:id", async (req, res) => {
  // I file tornano nei Documenti, ancora condivisi. Lo fa anche la tabella, ma non in un database creato prima del cambio
  await esegui("UPDATE allegati SET booking_id = NULL WHERE booking_id = ?", Number(req.params.id));
  const b = await una<{ trip_id: number; type: string; title: string }>(
    "DELETE FROM bookings WHERE id = ? RETURNING trip_id, type, title", Number(req.params.id)
  );
  if (!b) {
    res.status(404).json({ error: "Prenotazione non trovata" });
    return;
  }
  await avvisaViaggio(b.trip_id, res.locals.utente.uid, `ha eliminato ${COSA[b.type]} "${b.title}"`, `/trips/${b.trip_id}/prenotazioni`);
  res.status(204).end();
});