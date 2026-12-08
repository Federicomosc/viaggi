// =============================================================
//  PASSA ALLA CONDIVISIONE (da usare una volta sola per database)
//  Trasforma le tabelle di prima nella forma dei viaggi condivisi
//  (vedi doc/design-condivisione-viaggi.md):
//    - ogni viaggio ha un creatore (creato_da) e un codice d'invito
//    - members collega un viaggio a un account (uid), non più a un nome
//  Tutti i viaggi di adesso diventano tuoi. Le persone "solo nome"
//  (Giulia, Marco...) finiscono nel testo delle loro voci della Valigia.
//
//  Si lancia con: npm run passa-a-condivisione -- tua@email.it   (cartella server/)
//  Tutto dentro una transazione: se qualcosa va storto, non cambia niente.
//  Se è già stato fatto se ne accorge e non fa niente.
// =============================================================

import { Client } from "pg";
import { nuovoCodice } from "./invito";

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) {
    console.error("Manca la tua email: npm run passa-a-condivisione -- tua@email.it");
    process.exitCode = 1;
    return;
  }

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();

  try {
    const fatto = await db.query(
      "SELECT 1 FROM information_schema.columns WHERE table_name = 'members' AND column_name = 'uid'"
    );
    if (fatto.rowCount) {
      console.log("Già fatto: le tabelle sono già nella forma nuova.");
      return;
    }

    await db.query("BEGIN");

    // 1. Le colonne nuove, per ora vuote (i NOT NULL arrivano alla fine, quando sono piene)
    await db.query("ALTER TABLE utenti ADD COLUMN foto TEXT");
    await db.query("ALTER TABLE trips ADD COLUMN creato_da TEXT REFERENCES utenti(uid), ADD COLUMN invito TEXT");
    await db.query("ALTER TABLE members ADD COLUMN uid TEXT REFERENCES utenti(uid)");

    // 2. Chi sei tu: il profilo nasce la prima volta che entri nell'app
    const io = (await db.query("SELECT uid FROM utenti WHERE lower(email) = $1", [email])).rows[0];
    if (!io) throw new Error(`Nessun profilo con ${email}: entra almeno una volta nell'app con questa email.`);

    // 3. Ogni viaggio: creato da te, con il suo codice d'invito
    for (const { id } of (await db.query("SELECT id FROM trips")).rows) {
      await db.query("UPDATE trips SET creato_da = $1, invito = $2 WHERE id = $3", [io.uid, nuovoCodice(), id]);
    }

    // 4. Il "Tu" di ogni viaggio diventa il tuo account (le voci della Valigia assegnate a te restano tue).
    //    Se in un viaggio ci fossero due "Tu", prendo il primo. Dove manca, ti aggiungo.
    await db.query(
      "UPDATE members SET uid = $1 WHERE id IN (SELECT min(id) FROM members WHERE is_me = 1 GROUP BY trip_id)",
      [io.uid]
    );
    await db.query(
      `INSERT INTO members (trip_id, name, is_me, uid)
       SELECT t.id, '', 1, $1 FROM trips t
       WHERE NOT EXISTS (SELECT 1 FROM members m WHERE m.trip_id = t.id AND m.uid = $1)`,
      [io.uid]
    );

    // 5. Le persone "solo nome": il nome va nella voce ("Scarpe comode (Marco)"), poi la riga sparisce
    await db.query(
      `UPDATE checklist c SET text = c.text || ' (' || m.name || ')', member_id = NULL
       FROM members m WHERE c.member_id = m.id AND m.uid IS NULL`
    );
    await db.query("DELETE FROM members WHERE uid IS NULL");

    // 6. La forma finale
    await db.query(
      "ALTER TABLE members DROP COLUMN name, DROP COLUMN is_me, ALTER COLUMN uid SET NOT NULL, ADD UNIQUE (trip_id, uid)"
    );
    await db.query(
      "ALTER TABLE trips ALTER COLUMN creato_da SET NOT NULL, ALTER COLUMN invito SET NOT NULL, ADD UNIQUE (invito)"
    );

    await db.query("COMMIT");

    const { rows } = await db.query(
      `SELECT t.name AS viaggio, u.email AS creatore, count(m.id)::int AS persone
       FROM trips t JOIN utenti u ON u.uid = t.creato_da LEFT JOIN members m ON m.trip_id = t.id
       GROUP BY t.id, u.email ORDER BY t.start`
    );
    console.log("Fatto. I viaggi adesso:");
    console.table(rows);
  } catch (err) {
    await db.query("ROLLBACK").catch(() => {});   // se la transazione non era ancora partita, pazienza
    throw err;
  } finally {
    await db.end();
  }
}

main().catch((err) => {
  console.error("Non ho cambiato niente:", err.message);
  process.exitCode = 1;
});
