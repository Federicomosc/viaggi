// Test col database delle spese: `npm run test:db`, SOLO sul branch "sviluppo" di Neon.
// A e B sono nel viaggio, C no. I cambi dei giorni di prova si mettono a mano: il servizio non serve.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { una, esegui } from "./db";
import { nuovoCodice } from "./invito";
import { permesso } from "./viaggio";
import { salvaSpesa, leggiSpese } from "./routes/spese";
import { destinatari } from "./notifiche";
import type { DatiSpesa } from "./conti";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  throw new Error("Non sul database vero: metti in .env l'indirizzo del branch sviluppo");
}

const oggi = new Date().toISOString().slice(0, 10);
let viaggio: number;
let altro: number;

const cena = (cambia: Partial<DatiSpesa> = {}): DatiSpesa => ({
  titolo: "Cena", categoria: "cibo", data: "1999-04-12", importo: 90, valuta: "EUR", divisione: "uguale",
  pagatori: [{ uid: "sp-a", importo: 90 }], quote: [{ uid: "sp-a", valore: 1 }, { uid: "sp-b", valore: 1 }], ...cambia,
});

async function pulisci() {
  await esegui("DELETE FROM trips WHERE creato_da IN ('sp-a', 'sp-c')");
  await esegui("DELETE FROM members WHERE uid IN ('sp-a', 'sp-b', 'sp-c')");
  await esegui("DELETE FROM utenti WHERE uid IN ('sp-a', 'sp-b', 'sp-c')");
  await esegui("DELETE FROM cambi WHERE data = '1999-04-12'");
}

before(async () => {
  await pulisci();
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('sp-a', 'a@t.it', 'Anna'), ('sp-b', 'b@t.it', 'Bruno'), ('sp-c', 'c@t.it', 'Carla')");
  await esegui("INSERT INTO cambi (data, valuta, per_euro) VALUES ('1999-04-12', 'EUR', 1), ('1999-04-12', 'JPY', 150), (?, 'EUR', 1) ON CONFLICT DO NOTHING", oggi);
  const crea = async (chi: string) => (await una<{ id: number }>(
    `INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Prova', '1999-04-10', '1999-04-20', ?, ?) RETURNING id`, chi, nuovoCodice()))!.id;
  viaggio = await crea("sp-a");
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, 'sp-a'), (?, 'sp-b')", viaggio, viaggio);
  altro = await crea("sp-c");
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, 'sp-c')", altro);
});
after(pulisci);

test("una spesa si salva con le parti, e si rilegge con numeri veri", async () => {
  const id = await salvaSpesa(viaggio, "sp-a", cena());
  assert.equal(typeof id, "number");
  const { spese, persone } = await leggiSpese(viaggio);
  const s = spese.find((x) => x.id === id)!;
  assert.equal(s.importo, 90);
  assert.equal(s.cambio_del, "1999-04-12");
  assert.deepEqual(s.quote.map((q: any) => q.importo), [45, 45]);
  assert.deepEqual(persone.map((p: any) => p.uid).sort(), ["sp-a", "sp-b"]);
});

test("chi non è nel viaggio non entra in una spesa, e non si salva niente a metà", async () => {
  const prima = (await leggiSpese(viaggio)).spese.length;
  assert.equal(await salvaSpesa(viaggio, "sp-a", cena({ quote: [{ uid: "sp-c", valore: 1 }] })), "Questa persona non è nel viaggio");
  assert.equal((await leggiSpese(viaggio)).spese.length, prima);
});

test("chi è uscito resta nelle spese che lo contenevano, ma non ci si aggiunge nessuno da fuori", async () => {
  const id = (await salvaSpesa(viaggio, "sp-a", cena())) as number;
  await esegui("DELETE FROM members WHERE trip_id = ? AND uid = 'sp-b'", viaggio);
  assert.equal(await salvaSpesa(viaggio, "sp-a", cena({ titolo: "Cena giusta" }), id), id);
  assert.equal(await salvaSpesa(viaggio, "sp-a", cena({ quote: [{ uid: "sp-a", valore: 1 }, { uid: "sp-c", valore: 1 }] }), id), "Questa persona non è nel viaggio");
  assert.equal(await salvaSpesa(viaggio, "sp-a", cena()), "Questa persona non è nel viaggio");   // spesa nuova con B
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, 'sp-b')", viaggio);
});

test("una spesa di un altro viaggio non si tocca, e chi è fuori non la vede", async () => {
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, 'sp-a')", altro);
  const sua = (await salvaSpesa(altro, "sp-c", cena({ pagatori: [{ uid: "sp-c", importo: 90 }], quote: [{ uid: "sp-c", valore: 1 }] }))) as number;
  assert.equal(await salvaSpesa(viaggio, "sp-a", cena(), sua), "Spesa non trovata");
  assert.equal((await leggiSpese(altro)).spese[0].titolo, "Cena");
  assert.equal(await permesso("sp-b", "spese", sua), null);
});

test("la notifica va solo agli altri del viaggio, non a chi ha aggiunto né a chi è fuori", async () => {
  await esegui("INSERT INTO notifiche_token (token, uid) VALUES ('tok-sp-a', 'sp-a'), ('tok-sp-b', 'sp-b'), ('tok-sp-c', 'sp-c')");
  assert.deepEqual(await destinatari(viaggio, "sp-a"), [{ token: "tok-sp-b", dettagli: false, viaggio: "Prova", autore: "Anna" }]);
});

test("un pagamento: la notifica va solo all'altra persona, e mai a chi è fuori dal viaggio", async () => {
  assert.deepEqual(await destinatari(viaggio, "sp-a", "sp-b"), [{ token: "tok-sp-b", dettagli: false, viaggio: "Prova", autore: "Anna" }]);
  assert.deepEqual(await destinatari(viaggio, "sp-a", "sp-c"), []);
});
