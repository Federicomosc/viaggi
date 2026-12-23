// Test col database dell'eliminazione dell'account:
// `npm run test:db`, SOLO sul branch "sviluppo" di Neon. Utenti finti acc-a, acc-b, acc-c.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { una, esegui, tutte } from "./db";
import { nuovoCodice } from "./invito";
import { eliminaAccount, esciOvunque } from "./routes/me";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  throw new Error("Non sul database vero: metti in .env l'indirizzo del branch sviluppo");
}

const GIORNO = "1999-04-10";
let condiviso: number, solo: number, diCarla: number;

async function pulisci() {
  await esegui("DELETE FROM trips WHERE creato_da IN ('acc-a', 'acc-b', 'acc-c')");
  await esegui("DELETE FROM members WHERE uid IN ('acc-a', 'acc-b', 'acc-c')");
  await esegui("DELETE FROM utenti WHERE uid IN ('acc-a', 'acc-b', 'acc-c')");
}

async function viaggio(chi: string, persone: string[]) {
  const id = (await una<{ id: number }>(
    `INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Prova', '1999-04-10', '1999-04-20', ?, ?) RETURNING id`, chi, nuovoCodice()))!.id;
  for (const p of [chi, ...persone]) await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", id, p);
  return id;
}

before(async () => {
  await pulisci();
  await esegui(`INSERT INTO utenti (uid, email, nome, foto, ammesso) VALUES
    ('acc-a', 'a@t.it', 'Anna', 'https://foto/a', TRUE), ('acc-b', 'b@t.it', 'Bruno', NULL, TRUE), ('acc-c', 'c@t.it', 'Carla', NULL, TRUE)`);
  condiviso = await viaggio("acc-a", ["acc-b"]);
  solo = await viaggio("acc-a", []);
  diCarla = await viaggio("acc-c", ["acc-a", "acc-b"]);
  // Una cena da 1.000 ¥ pagata da Anna, divisa a metà con Bruno
  const spesa = (await una<{ id: number }>(
    `INSERT INTO spese (trip_id, titolo, categoria, data, importo, valuta, divisione, cambio_del, creata_da)
     VALUES (?, 'Cena', 'cibo', ?, 1000, 'JPY', 'uguale', ?, 'acc-a') RETURNING id`, diCarla, GIORNO, GIORNO))!.id;
  await esegui("INSERT INTO spese_pagatori (spesa_id, uid, importo) VALUES (?, 'acc-a', 1000)", spesa);
  await esegui("INSERT INTO spese_quote (spesa_id, uid, valore, importo) VALUES (?, 'acc-a', 1, 500), (?, 'acc-b', 1, 500)", spesa, spesa);
});
after(pulisci);

test("eliminando l'account: i viaggi passano agli altri, quelli da solo spariscono, le spese restano", async () => {
  await eliminaAccount("acc-a");
  assert.equal((await una<{ creato_da: string }>("SELECT creato_da FROM trips WHERE id = ?", condiviso))?.creato_da, "acc-b");
  assert.equal(await una("SELECT 1 FROM trips WHERE id = ?", solo), undefined);
  assert.equal(await una("SELECT 1 FROM members WHERE uid = 'acc-a'"), undefined);
  assert.deepEqual(await una("SELECT nome, email, foto, ammesso FROM utenti WHERE uid = 'acc-a'"),
    { nome: "Utente eliminato", email: "", foto: null, ammesso: false });
  assert.ok(await una("SELECT 1 FROM spese_quote WHERE uid = 'acc-a'"));   // i conti di Bruno tornano ancora
});

test("esci da tutti i dispositivi: prima la revoca; se non riesce non si tocca niente, se riesce nessun telefono riceve più", async () => {
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('acc-o', 'o@test.it', 'O') ON CONFLICT DO NOTHING");
  await esegui("INSERT INTO notifiche_token (token, uid) VALUES ('acc-telefono-1', 'acc-o'), ('acc-telefono-2', 'acc-o')");
  const telefoni = async () => (await tutte("SELECT token FROM notifiche_token WHERE uid = 'acc-o'")).length;
  await assert.rejects(esciOvunque("acc-o", () => Promise.reject(new Error("Firebase non risponde"))));
  assert.equal(await telefoni(), 2);
  assert.deepEqual(await esciOvunque("acc-o", async () => {}), { revocato: true, notifiche: true });
  assert.equal(await telefoni(), 0);
  await esegui("DELETE FROM utenti WHERE uid = 'acc-o'");
});
