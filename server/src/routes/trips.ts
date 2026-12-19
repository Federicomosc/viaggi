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
//  Che tu sia nel viaggio :id l'ha già controllato viaggio.ts (res.locals.viaggio).
// =============================================================

import { Router } from "express";
import { tutte, una, esegui, trovaViaggio } from "../db";
import { nuovoCodice } from "../invito";
import { troppoLungo } from "../testo";
import { assicuraProfilo } from "./me";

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
  if (lungo) return lungo;

  // La sigla è facoltativa, ma corta: deve stare nella testata
  if (code && code.length > 4) {
    return "La sigla può avere al massimo 4 lettere";
  }

  // Le date sono testo "AAAA-MM-GG": in questo formato
  // l'ordine alfabetico coincide con quello cronologico
  if (end < start) {
    return "La data di fine non può essere prima dell'inizio";
  }

  return null;
}

// -------------------------------------------------------------
//  LEGGI TUTTI: ordinati per data di inizio
// -------------------------------------------------------------
tripsRouter.get("/trips", async (_req, res) => {
  res.json(await tutte(
    // citta: la prima tappa del percorso, per la foto della Home (null se non ci sono tappe)
    `SELECT t.*, (SELECT s.city FROM stops s WHERE s.trip_id = t.id ORDER BY s.start, s.id LIMIT 1) AS citta
     FROM trips t JOIN members m ON m.trip_id = t.id WHERE m.uid = ? ORDER BY t.start`,
    res.locals.utente.uid
  ));
});

// -------------------------------------------------------------
//  LEGGI UNO: un viaggio dato il suo id
// -------------------------------------------------------------
// Quando è cambiato il viaggio l'ultima volta, e da chi: il telefono lo chiede ogni pochi secondi
// e, se l'ha cambiato qualcun altro, ricarica i dati (TripDetailPage). Una domanda piccola e veloce.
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
export function creaViaggio(uid: string, dati: { name: string; start: string; end: string; code: string | null }) {
  return una(
    `WITH t AS (
       INSERT INTO trips (name, start, "end", code, creato_da, invito) VALUES (?, ?, ?, ?, ?, ?) RETURNING *
     ), m AS (
       INSERT INTO members (trip_id, uid) SELECT id, ? FROM t
     )
     SELECT * FROM t`,
    dati.name, dati.start, dati.end, dati.code, uid, nuovoCodice(), uid
  );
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
  const trip = await creaViaggio(res.locals.utente.uid, { name, start, end, code: code ? code.toUpperCase() : null });
  res.status(201).json(trip);   // 201 = creato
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

  const trip = await una(
    `UPDATE trips SET name = ?, start = ?, "end" = ?, code = ? WHERE id = ? RETURNING *`,
    name, start, end, code ? code.toUpperCase() : null, id
  );

  // Nessuna riga modificata = non esiste un viaggio con quell'id
  if (!trip) {
    res.status(404).json({ error: "Viaggio non trovato" });
    return;
  }

  // sei_creatore come GET /trips/:id: il client rimpiazza il viaggio con questa risposta
  res.json({ ...trip, sei_creatore: res.locals.viaggio.seiCreatore });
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
  const invito = nuovoCodice();
  await esegui("UPDATE trips SET invito = ? WHERE id = ?", invito, res.locals.viaggio.id);
  res.json({ invito });
});
