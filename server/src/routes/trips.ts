// =============================================================
//  ROTTE: VIAGGI
//
//  GET    /api/trips                → i viaggi in cui sei
//  GET    /api/trips/:id            → un viaggio (+ sei_creatore)
//  POST   /api/trips                → crea un viaggio: sei il creatore e ci sei dentro
//  PUT    /api/trips/:id            → modifica un viaggio (chiunque ci sia dentro)
//  DELETE /api/trips/:id            → elimina un viaggio (solo il creatore; a cascata
//                                     se ne va tutto quello che gli appartiene)
//  POST   /api/trips/:id/nuovo-link → nuovo codice d'invito: il link vecchio non vale più
//
//  GET    /api/trips/:id/tutto      → il viaggio con tutto quello che contiene, in una richiesta sola
//  GET/PUT /api/trips/:id/copertina → la foto di copertina
//  PUT    /api/trips/:id/segni      → un segno (promemoria risolto, giorno libero...); valore null = lo toglie
//
//  Che tu sia nel viaggio :id l'ha già controllato viaggio.ts (res.locals.viaggio).
// =============================================================

import { Router } from "express";
import { aggiorna, tutte, una, esegui, transazione, trovaViaggio } from "../db";
import { nuovoCodice, nuovoInvito } from "../invito";
import { dateStorte, parola, troppoLungo } from "../testo";
import { corpoFile, leggiAllegati } from "./allegati";
import { leggiSpese } from "./spese";
import { leggiMembri } from "./members";
import { assicuraProfilo, fermaPersona } from "./me";

// Un Router è un "mini-app": raccoglie un gruppo di rotte,
// che poi index.ts aggancia al server con app.use(...)
export const tripsRouter = Router();

const SU_INVITO = "Kippu è su invito: chiedi il link a chi organizza il viaggio";

// -------------------------------------------------------------
//  Controllo dei dati di un viaggio, usato sia da POST che da PUT.
//  Restituisce il messaggio di errore, oppure null se è tutto ok.
// -------------------------------------------------------------
function checkTripData(name: string, start: string, end: string, code?: string): string | null {
  if (!name || !start || !end) {
    return "Nome e date sono obbligatori";
  }
  const lungo = troppoLungo({ name }, ["name"]);
  const storte = dateStorte([start, end]);
  if (lungo || storte) return lungo ?? storte;

  // La sigla è facoltativa, ma corta: deve stare nella testata
  if (code && code.length > 4) {
    return "La sigla può avere al massimo 4 lettere";
  }

  // Le date sono testo "AAAA-MM-GG": in questo formato
  // l'ordine alfabetico coincide con quello cronologico
  if (end < start) {
    return "La data di fine non può essere prima dell'inizio";
  }
  if ((Date.parse(end) - Date.parse(start)) / 86_400_000 >= 366) return "Un viaggio può durare al massimo 366 giorni";

  return null;
}

// -------------------------------------------------------------
//  LEGGI TUTTI: ordinati per data di inizio
// -------------------------------------------------------------
tripsRouter.get("/trips", async (_req, res) => {
  res.json(await tutte(
    // citta: la prima tappa del percorso, per la foto della Home (null se non ci sono tappe)
    `SELECT t.*, (SELECT s.city FROM stops s WHERE s.trip_id = t.id ORDER BY s.start, s.id LIMIT 1) AS citta,
            t.budget::float8 AS budget, (SELECT md5(c.dati) FROM copertine c WHERE c.trip_id = t.id) AS foto_v
     FROM trips t JOIN members m ON m.trip_id = t.id WHERE m.uid = ? ORDER BY t.start`,
    res.locals.utente.uid
  ));
});

// -------------------------------------------------------------
//  LEGGI UNO: un viaggio dato il suo id
// -------------------------------------------------------------
// Quando è cambiato il viaggio l'ultima volta, e da chi: il telefono lo chiede ogni pochi secondi
// e, se l'ha cambiato qualcun altro, ricarica i dati (client/src/main.ts). Una domanda piccola e veloce.
tripsRouter.get("/trips/:id/cambiato", async (_req, res) => {
  const r = await una<{ cambiato: Date; cambiato_da: string | null; nome: string | null }>(
    `SELECT t.cambiato, t.cambiato_da, u.nome FROM trips t LEFT JOIN utenti u ON u.uid = t.cambiato_da WHERE t.id = ?`,
    res.locals.viaggio.id
  );
  res.json({ cambiato: r!.cambiato, tu: r!.cambiato_da === res.locals.utente.uid, nome: r!.nome });
});

tripsRouter.get("/trips/:id", async (req, res) => {
  const trip = await trovaViaggio(Number(req.params.id));
  res.json({ ...trip, sei_creatore: res.locals.viaggio.seiCreatore });
});

// -------------------------------------------------------------
//  CREA: un nuovo viaggio. Chi lo crea ne è il creatore e ci entra subito:
//  viaggio e riga in members nascono nella stessa query (o tutte e due o nessuna).
// -------------------------------------------------------------
export async function creaViaggio(uid: string, dati: { name: string; start: string; end: string; code: string | null }) {
  return (await una<{ id: number; invito: string }>(
    `WITH t AS (
       INSERT INTO trips (name, start, "end", code, creato_da, invito) VALUES (?, ?, ?, ?, ?, ?) RETURNING *
     ), m AS (
       INSERT INTO members (trip_id, uid) SELECT id, ? FROM t
     )
     SELECT * FROM t`,
    dati.name, dati.start, dati.end, dati.code, uid, nuovoCodice(), uid
  ))!;
}

tripsRouter.post("/trips", async (req, res) => {
  const { name, start, end, code } = req.body;

  // Il server ricontrolla sempre, anche se il client ha già controllato
  const error = checkTripData(name, start, end, code);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  // Il creatore deve esistere in utenti (creato_da e members.uid puntano lì)
  await assicuraProfilo(res.locals.utente);
  // Kippu è su invito: crea viaggi solo chi è entrato almeno una volta da un link (routes/inviti.ts)
  if (!(await una("SELECT 1 FROM utenti WHERE uid = ? AND ammesso", res.locals.utente.uid))) {
    res.status(403).json({ error: SU_INVITO });
    return;
  }
  // Lo stesso codice (richieste.ts) = lo stesso viaggio: la risposta di prima si era persa.
  // Qui non c'è ancora un viaggio da bloccare (viaggio.ts): due gemelle si mettono in fila sulla persona, finché la transazione non è chiusa
  const uid = res.locals.utente.uid, codice = req.get("X-Richiesta"), chiave = codice && /^[\w:-]{1,100}$/.test(codice) ? `${uid}:trips:${codice}` : null;
  const [stato, trip] = await transazione(async () => {
    await fermaPersona(uid);
    if (chiave) {
      const gia = await una("SELECT t.* FROM richieste r JOIN trips t ON t.id = r.riga AND t.id = r.trip_id WHERE r.chiave = ?", chiave);
      if (gia) return [200, gia];
    }
    const nuovo = await creaViaggio(uid, { name, start, end, code: code ? code.toUpperCase() : null });
    if (chiave) await esegui("INSERT INTO richieste (chiave, trip_id, riga) VALUES (?, ?, ?)", chiave, nuovo.id, nuovo.id);
    return [201, nuovo];   // 201 = creato
  });
  res.status(stato).json(trip);
});

// -------------------------------------------------------------
//  MODIFICA: aggiorna nome e date di un viaggio esistente
// -------------------------------------------------------------
tripsRouter.put("/trips/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { name, start, end, code } = req.body;

  const error = checkTripData(name, start, end, code);
  if (error) {
    res.status(400).json({ error });
    return;
  }

  const fuori = await cosaRestaFuori(id, start, end);
  if (fuori) {
    res.status(400).json({ error: fuori });
    return;
  }

  const importo = Number(req.body.budget), budget = importo > 0 && importo < 1e9 ? importo : null, design = parola(req.body.design);
  const trip = await aggiorna("trips", id, {
    name, start, end, code: code ? code.toUpperCase() : null,
    // chi non dice cosa ha cambiato (l'app vecchia) non li cancella; gli altri possono anche togliere il budget
    ...(design ? { design } : {}), ...(budget || res.locals.cambiati ? { budget } : {}),
  }, res.locals.cambiati);

  // Nessuna riga modificata = non esiste un viaggio con quell'id
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // sei_creatore come GET /trips/:id: il client rimpiazza il viaggio con questa risposta
  res.json({ ...trip, sei_creatore: res.locals.viaggio.seiCreatore });
});

// Accorciando il viaggio, quello che resta fuori non si vedrebbe più: prima va spostato o tolto. null = va bene
async function cosaRestaFuori(id: number, start: string, end: string) {
  const r = (await una<Record<string, number>>(
    `SELECT (SELECT count(*) FROM activities WHERE trip_id = t.id AND (date < ? OR date > ?))::int AS attivita,
            (SELECT count(*) FROM stops s WHERE s.trip_id = t.id AND (s.start < ? OR s."end" > ?))::int AS tappe,
            (SELECT count(*) FROM bookings b WHERE b.trip_id = t.id AND (b.date > ? OR b.date < CASE WHEN b.type = 'volo' THEN to_char(?::date - 1, 'YYYY-MM-DD') ELSE ? END))::int AS prenotazioni
     FROM trips t WHERE t.id = ? AND (t.start < ? OR t."end" > ?)`, start, end, start, end, end, start, start, id, start, end)) ?? {};
  const nomi: [string, string, string][] = [["tappe", "tappa", "tappe"], ["attivita", "attività", "attività"], ["prenotazioni", "prenotazione", "prenotazioni"]];
  const cose = nomi.filter(([k]) => r[k]).map(([k, uno, tanti]) => `${r[k]} ${r[k] === 1 ? uno : tanti}`);
  return cose.length ? `Restano fuori dalle nuove date: ${cose.join(", ")}. Prima spostale o toglile.` : null;
}

// TUTTO: quello che serve per disegnare il viaggio. Le domande partono insieme, così si aspetta una volta sola
export async function leggiTutto(tripId: number, uid: string) {
  const [trip, members, stops, bookings, activities, checklist, allegati, spese, idee, segni] = await Promise.all([
    una(`SELECT t.*, t.budget::float8 AS budget, t.creato_da = ? AS sei_creatore,
           (SELECT md5(c.dati) FROM copertine c WHERE c.trip_id = t.id) AS foto_v FROM trips t WHERE t.id = ?`, uid, tripId),
    leggiMembri(tripId, uid),
    tutte(`SELECT * FROM stops WHERE trip_id = ? ORDER BY start, "end", id`, tripId),
    tutte("SELECT * FROM bookings WHERE trip_id = ? ORDER BY date, depart_time NULLS FIRST, id", tripId),
    tutte("SELECT * FROM activities WHERE trip_id = ? ORDER BY date, time IS NULL, time, id", tripId),
    tutte("SELECT * FROM checklist WHERE trip_id = ? ORDER BY id", tripId),
    leggiAllegati(tripId, uid),
    leggiSpese(tripId),
    tutte("SELECT * FROM idee WHERE trip_id = ? ORDER BY id DESC", tripId),
    tutte("SELECT tipo, chiave, valore FROM segni WHERE trip_id = ? ORDER BY tipo, chiave", tripId),
  ]);
  return { trip, members, stops, bookings, activities, checklist, allegati, spese, idee, segni };
}

tripsRouter.get("/trips/:id/tutto", async (_req, res) => {
  res.json(await leggiTutto(res.locals.viaggio.id, res.locals.utente.uid));
});

// COPERTINA: la foto come testo "data:image/..." (corpo vuoto = la toglie)
tripsRouter.get("/trips/:id/copertina", async (_req, res) => {
  res.json(await una("SELECT dati FROM copertine WHERE trip_id = ?", res.locals.viaggio.id) ?? { dati: null });
});

tripsRouter.put("/trips/:id/copertina", corpoFile, async (req, res) => {
  const dati = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!dati) {
    await esegui("DELETE FROM copertine WHERE trip_id = ?", res.locals.viaggio.id);
  } else if (dati.length > 1_500_000 || !/^data:image\/(jpeg|webp|png);base64,[\w+/=]+$/.test(dati)) {
    res.status(400).json({ error: "Questa foto non va bene per la copertina: provane un'altra" });
    return;
  } else {
    await esegui(
      "INSERT INTO copertine (trip_id, dati) VALUES (?, ?) ON CONFLICT (trip_id) DO UPDATE SET dati = EXCLUDED.dati",
      res.locals.viaggio.id, dati
    );
  }
  res.status(204).end();
});

// SEGNI: vedi la tabella in schema.sql
tripsRouter.put("/trips/:id/segni", async (req, res) => {
  const { tipo, chiave, valore } = req.body;
  if (!["risolto", "assegnato", "libero", "preferito", "piano"].includes(tipo) || typeof chiave !== "string" || !/^[\w-]{1,60}$/.test(chiave)) {
    res.status(400).json({ error: "Segno non valido" });
    return;
  }
  if (valore === null) {
    await esegui("DELETE FROM segni WHERE trip_id = ? AND tipo = ? AND chiave = ?", res.locals.viaggio.id, tipo, chiave);
  } else {
    await esegui(
      "INSERT INTO segni (trip_id, tipo, chiave, valore) VALUES (?, ?, ?, ?) ON CONFLICT (trip_id, tipo, chiave) DO UPDATE SET valore = EXCLUDED.valore",
      res.locals.viaggio.id, tipo, chiave, String(valore ?? "").slice(0, chiave.startsWith("val-mp-") ? 1000 : 200)   // val-mp-: le note messe su un punto della mappa
    );
  }
  res.status(204).end();
});

// ELIMINA: un viaggio dato il suo id, solo da chi l'ha creato
tripsRouter.delete("/trips/:id", async (req, res) => {
  if (!res.locals.viaggio.seiCreatore) {
    res.status(403).json({ error: "Solo chi ha creato il viaggio può eliminarlo" });
    return;
  }
  await esegui("DELETE FROM trips WHERE id = ?", res.locals.viaggio.id);
  res.status(204).end();
});

// NUOVO LINK: cambia il codice d'invito, così il link vecchio smette di funzionare
tripsRouter.post("/trips/:id/nuovo-link", async (_req, res) => {
  res.json(await nuovoInvito(res.locals.viaggio.id));
});
