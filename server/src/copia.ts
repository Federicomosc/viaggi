// Copia di sicurezza del database, tutte le tabelle, in un file sul Mac.
//   npm run copia:sito                  → il database del sito, in server/copie/<data>.gz (legge soltanto)
//   npm run copia                       → lo stesso per quello di prova del Mac (DATABASE_URL)
//   npm run ripristina -- <file.gz>     → la rimette in un database VUOTO; se c'è già qualcosa di Kippu si ferma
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

// Tutto o niente. Prima si legge tutto l'archivio, poi si guarda la destinazione, e solo allora si scrive
export async function ripristina(db: Client, testo: string) {
  const righe = testo.split("\n").filter(Boolean).map((riga) => {
    const spazio = riga.indexOf(" "), t = riga.slice(0, spazio), dati = riga.slice(spazio + 1);
    if (!TABELLE.includes(t)) throw new Error("Questo file non è una copia di Kippu, o è rovinato: non ho toccato niente.");
    return { t, dati, colonne: Object.keys(JSON.parse(dati)).map((c) => `"${c.replaceAll('"', '""')}"`).join(", ") };   // solo le colonne che la copia conosce: in quelle arrivate dopo resta il valore di partenza
  });
  if (!righe.length) throw new Error("La copia è vuota: non ho toccato niente.");
  await db.query("BEGIN");
  try {
    const piene: string[] = [];
    for (const t of TABELLE) if ((await db.query("SELECT to_regclass($1) AS c", [t])).rows[0].c && (await db.query(`SELECT 1 FROM "${t}" LIMIT 1`)).rowCount) piene.push(t);
    if (piene.length) throw new Error(`Questo database non è vuoto (${piene.join(", ")}): si ripristina solo in uno vuoto. Non ho toccato niente.`);
    await db.query(schema);
    for (const { t, dati, colonne } of righe) await db.query(`INSERT INTO "${t}" (${colonne}) SELECT ${colonne} FROM jsonb_populate_record(NULL::"${t}", $1::jsonb)`, [dati]);
    // I prossimi numeri partono dopo quelli ripristinati. Solo le tabelle di Kippu, e solo le colonne che hanno davvero un numeratore
    const { rows } = await db.query(`SELECT * FROM (SELECT table_name AS t, column_name AS c, pg_get_serial_sequence(quote_ident(table_name), column_name) AS s
      FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ANY($1)) x WHERE s IS NOT NULL`, [TABELLE]);
    for (const { t, c, s } of rows) await db.query(`SELECT setval($1::regclass, (SELECT max("${c}") FROM "${t}")) WHERE EXISTS (SELECT 1 FROM "${t}")`, [s]);
    await db.query("COMMIT");
  } catch (e) {
    await db.query("ROLLBACK").catch(() => {});   // collegamento caduto: annulla Postgres da solo, e l'errore da dire è il primo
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
