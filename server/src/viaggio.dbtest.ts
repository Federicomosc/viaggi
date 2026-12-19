// Test col database: chi può entrare in quale viaggio.
// Si lanciano con `npm run test:db` (cartella server/), SOLO sul branch "sviluppo" di Neon:
// creano due utenti finti (test-a, test-b) e un viaggio, e alla fine li cancellano.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { una, esegui } from "./db";
import { nuovoCodice } from "./invito";
import { permesso } from "./viaggio";
import { creaViaggio } from "./routes/trips";
import { trovaInvito, unisciti } from "./routes/inviti";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  throw new Error("Non sul database vero: metti in .env l'indirizzo del branch sviluppo");
}

let viaggio: number;
let attivita: number;
let invito: string;

before(async () => {
  await pulisci();
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('test-a', 'a@test.it', 'Anna'), ('test-b', 'b@test.it', 'Bruno')");
  viaggio = (await una<{ id: number }>(
    `INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Prova', '2027-01-01', '2027-01-02', 'test-a', ?) RETURNING id`,
    (invito = nuovoCodice())
  ))!.id;
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, 'test-a')", viaggio);
  attivita = (await una<{ id: number }>(
    "INSERT INTO activities (trip_id, date, title) VALUES (?, '2027-01-01', 'Museo') RETURNING id", viaggio
  ))!.id;
});

after(pulisci);

// Cancellando il viaggio se ne vanno anche attività e persone (ON DELETE CASCADE)
async function pulisci() {
  await esegui("DELETE FROM trips WHERE creato_da IN ('test-a', 'test-b')");
  await esegui("DELETE FROM members WHERE uid IN ('test-a', 'test-b')");
  await esegui("DELETE FROM utenti WHERE uid IN ('test-a', 'test-b')");
}

test("chi ha creato il viaggio ci entra, da creatore", async () => {
  assert.deepEqual(await permesso("test-a", "trips", viaggio), { tripId: viaggio, seiCreatore: true });
});

test("si entra anche dalla riga di un'attività del viaggio", async () => {
  assert.deepEqual(await permesso("test-a", "activities", attivita), { tripId: viaggio, seiCreatore: true });
});

test("chi non è nel viaggio non entra, né dal viaggio né dall'attività", async () => {
  assert.equal(await permesso("test-b", "trips", viaggio), null);
  assert.equal(await permesso("test-b", "activities", attivita), null);
});

test("una riga che non esiste vale come un viaggio in cui non sei", async () => {
  assert.equal(await permesso("test-a", "activities", 999999), null);
});

test("chi crea un viaggio ne è il creatore, ha un invito e ci è dentro", async () => {
  const nuovo = (await creaViaggio("test-b", { name: "Nuovo", start: "2027-02-01", end: "2027-02-03", code: null })) as { id: number; creato_da: string; invito: string };
  assert.equal(nuovo.creato_da, "test-b");
  assert.match(nuovo.invito, /^[A-Za-z0-9_-]{12}$/);
  assert.deepEqual(await permesso("test-b", "trips", nuovo.id), { tripId: nuovo.id, seiCreatore: true });
});

// Da qui B entra nel viaggio di A col link: questi test vanno dopo quelli su "chi non è nel viaggio"
test("l'invito mostra il viaggio a chi non c'è ancora", async () => {
  const trovato = await trovaInvito(invito, "test-b");
  assert.equal(trovato?.ci_sei, false);
  assert.equal(trovato?.trip.id, viaggio);
  assert.deepEqual(trovato?.persone, [{ name: "Anna", foto: null }]);
});

test("col link si entra nel viaggio, e da lì si possono creare viaggi", async () => {
  const ammesso = async () => (await una<{ ammesso: boolean }>("SELECT ammesso FROM utenti WHERE uid = 'test-b'"))?.ammesso;
  assert.equal(await ammesso(), false);
  assert.equal(await unisciti("test-b", invito), viaggio);
  assert.equal(await ammesso(), true);
  assert.notEqual(await permesso("test-b", "trips", viaggio), null);
  assert.equal((await trovaInvito(invito, "test-b"))?.ci_sei, true);
});

test("aprire il link due volte non ti mette dentro due volte", async () => {
  assert.equal(await unisciti("test-b", invito), viaggio);
  const righe = await una<{ n: number }>("SELECT count(*)::int AS n FROM members WHERE trip_id = ? AND uid = 'test-b'", viaggio);
  assert.equal(righe?.n, 1);
});

test("dopo un nuovo link quello vecchio non vale più", async () => {
  await esegui("UPDATE trips SET invito = ? WHERE id = ?", nuovoCodice(), viaggio);
  assert.equal(await trovaInvito(invito, "test-b"), null);
  assert.equal(await unisciti("test-b", invito), null);
});
