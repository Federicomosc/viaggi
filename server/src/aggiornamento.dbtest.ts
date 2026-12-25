// Test col database: `aggiungi-tabelle` su un database di prima. Si può rifare, non perde righe, e parte da qualsiasi cartella.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { esegui, tutte, una } from "./db";

const NUOVE = [["trips", "invito_scade"], ["notifiche_token", "dettagli"], ["utenti", "eliminazione"], ["richieste", "impronta"]];
const lancia = () => execFileSync(process.execPath, ["--import", require.resolve("tsx"), fileURLToPath(new URL("./aggiungi-tabelle.ts", import.meta.url))], { cwd: tmpdir(), env: process.env, encoding: "utf8" });
const colonne = async () => (await tutte("SELECT table_name AS t, column_name AS c, data_type AS d FROM information_schema.columns WHERE table_schema = 'public' ORDER BY 1, 2")).map((r) => `${r.t}.${r.c} ${r.d}`);
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da = 'agg-a'"); await esegui("DELETE FROM utenti WHERE uid = 'agg-a'"); };
let id = 0;

before(async () => {
  await pulisci();
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('agg-a', 'a@test.it', 'Anna')");
  id = (await una<{ id: number }>(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Vecchio', '2027-01-01', '2027-01-02', 'agg-a', 'invito-agg') RETURNING id`))!.id;
});
after(pulisci);

test("dallo schema di prima a quello nuovo, due volte di fila, senza perdere niente", async () => {
  const atteso = await colonne();
  for (const [t, c] of NUOVE) await esegui(`ALTER TABLE ${t} DROP COLUMN ${c}`);
  await esegui("DROP TABLE richieste, mappa_copie");
  assert.notDeepEqual(await colonne(), atteso);
  lancia();
  assert.deepEqual(await colonne(), atteso);
  const scade = (await una<{ invito_scade: Date }>("SELECT invito_scade FROM trips WHERE id = ?", id))!.invito_scade;
  assert.ok(scade > new Date(Date.now() + 29 * 86_400_000));   // i link già mandati valgono ancora 30 giorni
  lancia();
  assert.deepEqual(await colonne(), atteso);
  assert.deepEqual(await una("SELECT name, invito, invito_scade FROM trips WHERE id = ?", id), { name: "Vecchio", invito: "invito-agg", invito_scade: scade });
});

test("l'app di prima continua a scrivere anche col database nuovo", async () => {
  // Le richieste della versione precedente, che non conosce le colonne nuove
  await esegui("INSERT INTO richieste (chiave, trip_id) VALUES ('agg-a:x', ?)", id);
  await esegui("INSERT INTO notifiche_token (token, uid) VALUES ('token-agg', 'agg-a')");
  await esegui("UPDATE trips SET invito = 'altro-agg' WHERE id = ?", id);
  assert.equal((await una("SELECT dettagli FROM notifiche_token WHERE token = 'token-agg'"))!.dettagli, false);
});
