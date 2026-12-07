// =============================================================
//  COPIA SU NEON (da usare una volta sola)
//  1. crea le tabelle di schema.sql nel database di DATABASE_URL
//  2. copia lì tutto quello che c'è in viaggi.db (che resta com'è)
//  Si lancia con: npm run copia-su-neon   (cartella server/)
//  Se su Neon ci sono già dei viaggi si ferma, così non copia due volte.
// =============================================================

import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { Client } from "pg";

// L'ordine conta: prima i viaggi, poi le cose che puntano ai viaggi
// (e members prima di checklist, che punta a members)
const TABELLE = ["trips", "members", "activities", "checklist", "bookings", "stops", "utenti"];

async function main() {
  const sqlite = new DatabaseSync("viaggi.db", { readOnly: true });
  const neon = new Client({ connectionString: process.env.DATABASE_URL });
  await neon.connect();

  try {
    await neon.query(readFileSync(`${__dirname}/schema.sql`, "utf8"));

    const { rows } = await neon.query("SELECT count(*)::int AS n FROM trips");
    if (rows[0].n > 0) {
      console.log(`Su Neon ci sono già ${rows[0].n} viaggi: non copio niente.`);
      return;
    }

    // Tutto o niente: se qualcosa va storto a metà, Neon resta vuoto
    await neon.query("BEGIN");
    for (const tabella of TABELLE) {
      const righe = sqlite.prepare(`SELECT * FROM ${tabella}`).all() as Record<string, unknown>[];
      for (const riga of righe) {
        const colonne = Object.keys(riga);
        await neon.query(
          `INSERT INTO ${tabella} (${colonne.map((c) => `"${c}"`).join(", ")})
           VALUES (${colonne.map((_, i) => `$${i + 1}`).join(", ")})`,
          Object.values(riga)
        );
      }
      // Gli id li ho copiati io: il contatore deve ripartire dal più alto
      if (tabella !== "utenti") {
        await neon.query(
          `SELECT setval(pg_get_serial_sequence('${tabella}', 'id'), (SELECT max(id) FROM ${tabella}))`
        );
      }
      console.log(`${tabella}: ${righe.length} righe`);
    }
    await neon.query("COMMIT");
    console.log("Fatto: i dati sono su Neon.");
  } catch (err) {
    await neon.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await neon.end();
  }
}

main();
