// Test col database degli allegati e del limite di letture delle mail: `npm run test:db`, SOLO sul branch "sviluppo" di Neon.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { una, esegui } from "./db";
import { nuovoCodice } from "./invito";
import { permesso } from "./viaggio";
import { salvaAllegato, MASSIMO, SPAZIO, PIENO } from "./routes/allegati";
import { contaLettura, lettureInTutto, LETTURE_AL_GIORNO } from "./routes/booking";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  throw new Error("Non sul database vero: metti in .env l'indirizzo del branch sviluppo");
}

let viaggio: number, altro: number, volo: number, voloAltrui: number;
const pdf = Buffer.from("%PDF-1.4 prova");

async function pulisci() {
  await esegui("DELETE FROM trips WHERE creato_da IN ('al-a', 'al-c')");
  await esegui("DELETE FROM members WHERE uid IN ('al-a', 'al-c')");
  await esegui("DELETE FROM utenti WHERE uid IN ('al-a', 'al-c')");
}

before(async () => {
  await pulisci();
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('al-a', 'a@t.it', 'Anna'), ('al-c', 'c@t.it', 'Carla')");
  const crea = async (chi: string) => {
    const id = (await una<{ id: number }>(
      `INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Prova', '1999-04-10', '1999-04-20', ?, ?) RETURNING id`, chi, nuovoCodice()))!.id;
    await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", id, chi);
    const b = (await una<{ id: number }>("INSERT INTO bookings (trip_id, type, title, date) VALUES (?, 'volo', 'Volo', '1999-04-10') RETURNING id", id))!.id;
    return [id, b];
  };
  [viaggio, volo] = await crea("al-a");
  [altro, voloAltrui] = await crea("al-c");
});
after(pulisci);

test("un biglietto si salva nella sua prenotazione e si rilegge uguale", async () => {
  const r = await salvaAllegato(viaggio, "al-a", { nome: " carta.pdf ", tipo: "application/pdf", dati: pdf, bookingId: volo });
  assert.ok(typeof r === "object" && typeof r.id === "number");
  assert.equal(r.nome, "carta.pdf");
  assert.equal(r.booking_id, volo);
  assert.equal(r.dati, undefined);   // l'elenco non si porta dietro il file
  const letto = await una<{ dati: Buffer }>("SELECT dati FROM allegati WHERE id = ?", r.id);
  assert.ok(letto!.dati.equals(pdf));
  assert.deepEqual(await permesso("al-a", "allegati", r.id), { tripId: viaggio, seiCreatore: true });
  assert.equal(await permesso("al-c", "allegati", r.id), null);
});

test("niente file sbagliati, troppo grandi o nella prenotazione di un altro viaggio", async () => {
  const base = { nome: "x", tipo: "application/pdf", dati: pdf, bookingId: null };
  assert.equal(await salvaAllegato(viaggio, "al-a", { ...base, tipo: "text/html" }), "Si possono allegare solo PDF e foto");
  assert.equal(await salvaAllegato(viaggio, "al-a", { ...base, dati: Buffer.alloc(MASSIMO + 1) }), "Il file è troppo grande: massimo 4 MB");
  assert.equal(await salvaAllegato(viaggio, "al-a", { ...base, dati: Buffer.alloc(0) }), "Scegli un file");
  assert.equal(await salvaAllegato(viaggio, "al-a", { ...base, bookingId: voloAltrui }), "Prenotazione non trovata");
  assert.equal(await salvaAllegato(viaggio, "al-a", { ...base, bookingId: NaN }), "Prenotazione non trovata");
});

test("eliminare la prenotazione non elimina il suo file: torna nei Documenti", async () => {
  const r = await salvaAllegato(altro, "al-c", { nome: "b.jpg", tipo: "image/jpeg", dati: pdf, bookingId: voloAltrui });
  assert.ok(typeof r === "object");
  await esegui("DELETE FROM bookings WHERE id = ?", voloAltrui);
  assert.deepEqual(await una("SELECT booking_id FROM allegati WHERE id = ?", r.id), { booking_id: null });
  await esegui("DELETE FROM allegati WHERE id = ?", r.id);
});

test("un viaggio pieno non accetta altri documenti, l'altro sì", async () => {
  // Un file finto che dice di pesare quasi tutto lo spazio (la somma si fa su "dimensione")
  await esegui("INSERT INTO allegati (trip_id, nome, tipo, dimensione, dati, creato_da) VALUES (?, 'grosso.pdf', 'application/pdf', ?, ?, 'al-a')",
    viaggio, SPAZIO - 10, pdf);
  const base = { nome: "x", tipo: "application/pdf", dati: pdf, bookingId: null };
  assert.equal(await salvaAllegato(viaggio, "al-a", base), PIENO);
  assert.ok(typeof (await salvaAllegato(altro, "al-c", base)) === "object");
});

test("le letture delle mail si contano per persona e per giorno", async () => {
  for (let i = 1; i <= LETTURE_AL_GIORNO + 1; i++) assert.equal(await contaLettura("al-a", "1999-04-10"), i);
  assert.equal(await contaLettura("al-a", "1999-04-11"), 1);   // il giorno dopo si riparte
  assert.equal(await contaLettura("al-c", "1999-04-10"), 1);   // gli altri hanno il loro conto
  assert.equal(await lettureInTutto("1999-04-10"), LETTURE_AL_GIORNO + 2);   // il totale del giorno, di tutti
  assert.equal(await lettureInTutto("1999-04-12"), 0);
});
