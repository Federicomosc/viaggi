// Le stesse prove del database, più quelle con due connessioni indipendenti, su un PostgreSQL completo di questo computer.
//   POSTGRES_PROVA=postgresql://postgres:prova@127.0.0.1:5432/prova npm run test:postgres
// PGlite (npm run test:db) ha una connessione sola: lì due richieste insieme si mettono in fila e non si aspettano mai davvero.
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { Client } from "pg";

const DATABASE_URL = process.env.POSTGRES_PROVA;
if (!DATABASE_URL) { console.error("Manca POSTGRES_PROVA: un database vuoto e da buttare, su questo computer. Prove NON eseguite."); process.exit(2); }
if (!["127.0.0.1", "localhost"].includes(new URL(DATABASE_URL).hostname)) { console.error("Solo un database di questo computer."); process.exit(2); }
const c = new Client({ connectionString: DATABASE_URL });
await c.connect();
const { rows: [{ n }] } = await c.query("SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'");
if (n) { console.error(`Questo database ha già ${n} tabelle: ne serve uno vuoto.`); await c.end(); process.exit(2); }
console.log((await c.query("SELECT version()")).rows[0].version);
await c.query(readFileSync(new URL("../src/schema.sql", import.meta.url), "utf8"));
await c.end();
const prove = readdirSync(new URL("../src/", import.meta.url)).filter((f) => /\.(dbtest|pgtest)\.ts$/.test(f)).map((f) => `src/${f}`);
process.exit(spawnSync("tsx", ["--test", "--test-concurrency=1", ...prove], { stdio: "inherit", env: { ...process.env, DATABASE_URL } }).status ?? 1);
