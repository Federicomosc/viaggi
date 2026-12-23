// Una copia che non si è mai provato a ripristinare non è una copia. Svuota tutto: solo sul database in memoria di `npm run test:db`
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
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
    await assert.rejects(ripristina(db, prima), /non è vuoto/);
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

// Un'istanza nuova, vuota davvero (senza neanche le tabelle), solo per una prova
async function istanza(t: TestContext, preparazione = "") {
  const p = await PGlite.create(), s = new PGLiteSocketServer({ db: p, port: 0, host: "127.0.0.1", maxConnections: 5 });
  if (preparazione) await p.exec(preparazione);
  const porta = new Promise<number>((ok) => s.addEventListener("listening", (e) => ok((e as CustomEvent<{ port: number }>).detail.port)));
  await s.start();
  const url = `postgresql://postgres@127.0.0.1:${await porta}/postgres?sslmode=disable`;
  const aperti: Client[] = [];
  t.after(async () => { for (const c of aperti) await Promise.race([c.end().catch(() => {}), new Promise((ok) => setTimeout(ok, 200))]); await s.stop(); await p.close(); });   // anche se la prova fallisce
  return { p, collega: async () => { const c = new Client({ connectionString: url }); c.on("error", () => {}); await c.connect(); aperti.push(c); return c; } };
}
// Tutto quello che c'è: tabelle, righe, numeratori
async function tutto(p: PGlite) {
  const t = (await p.query<{ t: string }>("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1")).rows.map((r) => r.t), r: Record<string, unknown> = {};
  for (const x of t) r[x] = (await p.query(`SELECT to_jsonb(q)::text AS r FROM "${x}" q ORDER BY 1`)).rows;
  r.sequenze = (await p.query("SELECT sequencename, last_value FROM pg_sequences ORDER BY 1")).rows;
  return JSON.stringify(r);
}
const ARCHIVIO = [
  `utenti {"uid":"a","email":"a@test.it","nome":"Ada","cognome":"","parto_da":"","accento":"rosso","tema":"auto","sfondo":"nessuno","ammesso":true}`,
  `trips {"id":7,"name":"Prova","start":"2027-07-15","end":"2027-07-30","creato_da":"a","invito":"x","cambiato":"2026-12-23T10:00:00+00:00"}`,
  `members {"id":3,"trip_id":7,"uid":"a"}`,
  `allegati {"id":9,"trip_id":7,"nome":"b.pdf","tipo":"application/pdf","dimensione":4,"dati":"\\\\x00ff0a5c","creato_da":"a","creato_il":"2026-12-23T10:00:00+00:00","privato":false}`,
].join("\n");
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");

test("Q10: una destinazione che ha già qualcosa di Kippu si rifiuta, e resta com'era", { timeout: 60_000 }, async (t) => {
  const utente = "INSERT INTO utenti (uid, email, nome) VALUES ('b', 'b@test.it', 'Bea');";
  for (const [caso, sql] of [["solo utenti", utente], ["notifiche", utente + "INSERT INTO notifiche_token (token, uid) VALUES ('t', 'b');"], ["solo luoghi", "INSERT INTO luoghi (testo) VALUES ('Osaka');"],
    ["dati già esistenti", utente + `INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Suo', '2027-01-01', '2027-01-02', 'b', 'y');`]]) {
    const i = await istanza(t, schema + sql), c = await i.collega(), prima = await tutto(i.p);
    await assert.rejects(ripristina(c, ARCHIVIO), /non è vuoto/, caso);
    await c.end();
    assert.equal(await tutto(i.p), prima, caso);
  }
});

test("Q10: una tabella estranea non dà fastidio e non si tocca, neanche il suo numeratore", { timeout: 60_000 }, async (t) => {
  for (const estranea of ["CREATE TABLE altra (id SERIAL PRIMARY KEY, x TEXT); INSERT INTO altra (x) VALUES ('a'), ('b'); SELECT setval('altra_id_seq', 50);", "CREATE TABLE altra (id TEXT PRIMARY KEY); INSERT INTO altra VALUES ('zz');"]) {
    const i = await istanza(t, estranea), c = await i.collega();
    const di = async () => JSON.stringify([(await i.p.query("SELECT * FROM altra ORDER BY 1")).rows, (await i.p.query("SELECT last_value FROM pg_sequences WHERE sequencename = 'altra_id_seq'")).rows]), prima = await di();
    await ripristina(c, ARCHIVIO);
    assert.equal(await di(), prima);
    const { rows: [a] } = await c.query("SELECT a.dati, m.uid FROM allegati a JOIN trips v ON v.id = a.trip_id JOIN members m ON m.trip_id = v.id");
    assert.deepEqual([a.uid, a.dati.equals(Buffer.from([0, 255, 10, 92]))], ["a", true]);
    // I numeri ripartono dopo quelli ripristinati; una tabella rimasta vuota parte da 1
    assert.equal((await c.query("INSERT INTO members (trip_id, uid) VALUES (7, 'a') ON CONFLICT DO NOTHING RETURNING id")).rowCount, 0);
    assert.equal((await c.query(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Dopo', '2027-01-01', '2027-01-02', 'a', 'z') RETURNING id`)).rows[0].id, 8);
    assert.equal((await c.query("INSERT INTO stops (trip_id, city, start, \"end\") VALUES (7, 'Osaka', '2027-07-15', '2027-07-16') RETURNING id")).rows[0].id, 1);
    await c.end();
  }
});

test("Q10: archivio non valido o collegamento caduto a metà: niente resta scritto, e in un'altra istanza si riprende", { timeout: 60_000 }, async (t) => {
  const i = await istanza(t), prima = await tutto(i.p);
  for (const storto of ["", "non è una copia", ARCHIVIO + "\nsconosciuta {}", ARCHIVIO.slice(0, -20), ARCHIVIO.replace('"trip_id":7,"uid"', '"trip_id":99,"uid"')]) {
    const c = await i.collega();
    await assert.rejects(ripristina(c, storto));
    await c.end();
    assert.equal(await tutto(i.p), prima);
  }
  const c = await i.collega(), vera = c.query.bind(c);
  c.query = ((...a: unknown[]) => { if (String(a[0]).includes('INSERT INTO "allegati"')) (c as unknown as { connection: { stream: { destroy(): void } } }).connection.stream.destroy(); return (vera as (...x: unknown[]) => unknown)(...a); }) as typeof c.query;
  await assert.rejects(ripristina(c, ARCHIVIO));
  let dopo = "";
  for (let n = 0; n < 100 && dopo !== prima; n++) { dopo = await tutto(i.p).catch(() => ""); if (dopo !== prima) await new Promise((ok) => setTimeout(ok, 20)); }   // l'istanza se ne accorge appena cade il collegamento
  assert.equal(dopo, prima);
  const altra = await istanza(t), c2 = await altra.collega();
  await ripristina(c2, ARCHIVIO);
  assert.equal((await c2.query("SELECT count(*)::int AS n FROM trips")).rows[0].n, 1);
});
