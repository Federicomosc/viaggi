// Copia di sicurezza del database, tutte le tabelle, in un file sul Mac.
//   npm run copia:sito                  → il database del sito, in server/copie/<data>.gz (legge soltanto)
//   npm run copia                       → lo stesso per quello di prova del Mac (DATABASE_URL)
//   npm run ripristina -- <file.gz>     → la rimette in un database VUOTO; se ci sono già viaggi si ferma
// Nel file ci sono dati e documenti veri: la cartella copie/ non va su GitHub.
// Una riga per riga del database, scritta da Postgres stesso, così date, soldi e file tornano identici.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { Client } from "pg";

const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
// Nell'ordine di schema.sql: prima i viaggi, poi quello che ci sta dentro
export const TABELLE = [...schema.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((m) => m[1]);

export async function copia(db: Client): Promise<string> {
  const righe: string[] = [];
  await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");   // tutte le tabelle allo stesso istante, senza poter scrivere
  try {
    for (const t of TABELLE) {
      // la copia si fa prima di aggiungi-tabelle: le tabelle nuove possono non esserci ancora
      if (!(await db.query("SELECT to_regclass($1) AS c", [t])).rows[0].c) continue;
      const { rows } = await db.query(`SELECT to_jsonb(t)::text AS riga FROM "${t}" t`);
      for (const r of rows) righe.push(`${t} ${r.riga}`);
    }
  } finally {
    await db.query("ROLLBACK");
  }
  return righe.join("\n");
}

export async function ripristina(db: Client, testo: string) {
  await db.query("BEGIN");
  try {
    await db.query(schema);
    if ((await db.query("SELECT 1 FROM trips LIMIT 1")).rowCount) throw new Error("Questo database ha già dei viaggi: si ripristina solo in uno vuoto.");
    for (const riga of testo.split("\n").filter(Boolean)) {
      const spazio = riga.indexOf(" "), t = riga.slice(0, spazio);
      if (!TABELLE.includes(t)) throw new Error(`Tabella sconosciuta nella copia: ${t}`);
      // Solo le colonne che la copia conosce: in quelle arrivate dopo resta il valore di partenza
      const colonne = Object.keys(JSON.parse(riga.slice(spazio + 1))).map((c) => `"${c.replaceAll('"', '""')}"`).join(", ");
      await db.query(`INSERT INTO "${t}" (${colonne}) SELECT ${colonne} FROM jsonb_populate_record(NULL::"${t}", $1::jsonb)`, [riga.slice(spazio + 1)]);
    }
    // I prossimi numeri partono dopo quelli ripristinati
    const { rows } = await db.query("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'id'");
    for (const { t } of rows) await db.query(`SELECT setval(pg_get_serial_sequence('"${t}"', 'id'), (SELECT max(id) FROM "${t}")) WHERE EXISTS (SELECT 1 FROM "${t}")`);
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  }
}

async function avvia() {
  const file = process.argv[2], db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    if (file) {
      await ripristina(db, gunzipSync(readFileSync(file)).toString());
      return console.log("Ripristinato.");
    }
    const testo = await copia(db), nome = `copie/${new Date().toISOString().slice(0, 23).replace(/[:.]/g, "-")}.gz`;
    mkdirSync("copie", { recursive: true });
    writeFileSync(nome, gzipSync(testo), { mode: 0o600, flag: "wx" });   // "wx": mai sopra a un'altra copia
    if (gunzipSync(readFileSync(nome)).toString() !== testo) throw new Error("La copia non si rilegge uguale");
    console.log(`Copiate ${testo ? testo.split("\n").length : 0} righe in server/${nome}`);
  } finally {
    await db.end();
  }
}
if (require.main === module) avvia().catch((e) => { console.error(e.message); process.exit(1); });
