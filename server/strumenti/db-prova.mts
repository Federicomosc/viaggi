// Un database Postgres di prova, sul Mac e da buttare: quello vero non si tocca mai.
//   npm run test:db    → database vuoto in memoria, tutti i *.dbtest.ts, e sparisce
//   npm run dev:prova  → il server su un database che resta in server/.db-prova, con un viaggio inventato
import { existsSync, readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const [cartella, comando, ...resto] = process.argv.slice(2);
const nuovo = cartella === "memoria" || !existsSync(cartella);
const db = await PGlite.create(cartella === "memoria" ? undefined : cartella);
await db.exec(readFileSync(new URL("../src/schema.sql", import.meta.url), "utf8"));
if (nuovo && cartella !== "memoria") {
  const uid = process.env.LOGIN_LOCALE || "prova";
  await db.query("INSERT INTO utenti (uid, email, nome, ammesso) VALUES ($1, 'prova@esempio.it', 'Prova', TRUE)", [uid]);
  await db.query(`WITH t AS (INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Giappone di prova', '2027-07-15', '2027-07-22', $1, 'invito-di-prova') RETURNING id),
    m AS (INSERT INTO members (trip_id, uid) SELECT id, $1 FROM t),
    s AS (INSERT INTO stops (trip_id, city, start, "end", lat, lng) SELECT id, 'Osaka', '2027-07-16', '2027-07-22', 34.69, 135.5 FROM t)
    INSERT INTO activities (trip_id, date, time, title, category) SELECT id, '2027-07-17', '10:00', 'Castello di Osaka', 'visita' FROM t`, [uid]);
}
const server = new PGLiteSocketServer({ db, port: 0, host: "127.0.0.1", maxConnections: 20 });
const porta = new Promise<number>((ok) => server.addEventListener("listening", (e) => ok((e as CustomEvent<{ port: number }>).detail.port)));
await server.start();
const DATABASE_URL = `postgresql://postgres@127.0.0.1:${await porta}/postgres?sslmode=disable`;   // quello di .env non passa: qui vince questo
const figlio = spawn(comando, resto, { stdio: "inherit", env: { ...process.env, DATABASE_URL } });
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => figlio.kill(s));
figlio.on("exit", async (codice) => {
  await server.stop();
  await db.close();
  process.exit(codice ?? 1);
});
