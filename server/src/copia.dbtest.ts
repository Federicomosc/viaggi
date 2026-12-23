// Una copia che non si è mai provato a ripristinare non è una copia. Svuota tutto: solo sul database in memoria di `npm run test:db`
import { test } from "node:test";
import assert from "node:assert/strict";
import { Client } from "pg";
import { copia, ripristina, TABELLE } from "./copia";

test("copia, svuota, ripristina: torna tutto uguale", async () => {
  const url = process.env.DATABASE_URL!;
  assert.equal(new URL(url).hostname, "127.0.0.1", "mai su un database vero");
  const db = new Client({ connectionString: url });
  await db.connect();
  try {
    await db.query("INSERT INTO utenti (uid, email, nome) VALUES ('copia-a', 'a@test.it', 'Ada 日本')");
    const { rows: [t] } = await db.query(`INSERT INTO trips (name, start, "end", creato_da, invito, budget) VALUES ('Prova "x"\nnuova riga', '2027-07-15', '2027-07-30', 'copia-a', 'copia-1', 1234567890.12) RETURNING id`);
    await db.query("INSERT INTO allegati (trip_id, nome, tipo, dimensione, dati, creato_da) VALUES ($1, 'b.pdf', 'application/pdf', 4, $2, 'copia-a')", [t.id, Buffer.from([0, 255, 10, 92])]);
    const prima = await copia(db);
    await assert.rejects(ripristina(db, prima), /già dei viaggi/);
    await db.query(`TRUNCATE ${TABELLE.map((x) => `"${x}"`).join(", ")} CASCADE`);
    await ripristina(db, prima);
    assert.equal(await copia(db), prima);
    // Una copia fatta prima che ci fossero le ultime colonne si ripristina lo stesso
    await db.query(`TRUNCATE ${TABELLE.map((x) => `"${x}"`).join(", ")} CASCADE`);
    await ripristina(db, prima.replace(/, "(eliminazione|invito_scade)": (null|"[^"]*")/g, ""));
    assert.equal((await db.query("SELECT eliminazione FROM utenti WHERE uid = 'copia-a'")).rows[0].eliminazione, null);
    const { rows: [n] } = await db.query(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Dopo', '2027-07-15', '2027-07-30', 'copia-a', 'copia-2') RETURNING id`);
    assert.ok(n.id > t.id);
    // Il database del sito, prima di aggiungi-tabelle: una tabella nuova manca, la copia si fa lo stesso
    await db.query("ALTER TABLE richieste RENAME TO richieste_via");
    try { assert.match(await copia(db), /^trips /m); } finally { await db.query("ALTER TABLE richieste_via RENAME TO richieste"); }
    await db.query("DELETE FROM trips WHERE creato_da = 'copia-a'");
    await db.query("DELETE FROM utenti WHERE uid = 'copia-a'");
  } finally {
    await db.end();
  }
});
