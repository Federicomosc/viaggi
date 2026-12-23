// =============================================================
//  DATABASE
//  Si collega a Postgres (su Neon) con l'indirizzo DATABASE_URL del file .env
//  (su Vercel lo mette Neon da solo). Le tabelle stanno in schema.sql.
//  Gli altri file usano tre aiuti:
//    tutte(sql, ...valori)  → tutte le righe trovate
//    una(sql, ...valori)    → la prima riga, o undefined
//    esegui(sql, ...valori) → quante righe ha cambiato
//  Le query si scrivono con i ? come prima: qui diventano $1, $2...
//  Il database è su un altro computer: ogni risposta va aspettata con await.
// =============================================================

import { Pool } from "pg";
import type { Request, Response } from "express";

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL manca nel file .env: il server non può leggere i dati.");
}

// Un gruppo di collegamenti aperti, riusati da una richiesta all'altra
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 10_000, query_timeout: 20_000,   // un database bloccato dà un errore, non un'attesa infinita
  allowExitOnIdle: true,                                    // finiti i test si esce subito; il server resta acceso per conto suo
});
// Neon chiude ogni tanto i collegamenti fermi: senza questo, l'errore spegnerebbe tutto il server.
// Il collegamento rotto lo butta via il pool da solo, e la prossima richiesta ne apre uno nuovo
pool.on("error", (e) => console.warn("Collegamento al database caduto (ne apro un altro):", e.message));

// "... WHERE a = ? AND b = ?" → "... WHERE a = $1 AND b = $2" (Postgres li numera)
function numera(sql: string) {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

export async function tutte<T = any>(sql: string, ...valori: unknown[]): Promise<T[]> {
  return (await pool.query(numera(sql), valori)).rows;
}

export async function una<T = any>(sql: string, ...valori: unknown[]): Promise<T | undefined> {
  return (await tutte<T>(sql, ...valori))[0];
}

export async function esegui(sql: string, ...valori: unknown[]): Promise<number> {
  return (await pool.query(numera(sql), valori)).rowCount ?? 0;
}

// Più comandi che valgono come uno: o vanno tutti, o nessuno (es. una spesa con chi ha pagato e le parti).
// fn riceve gli stessi tre aiuti, ma su un collegamento solo. Se fn lancia un errore, si annulla tutto.
export async function transazione<T>(fn: (q: { tutte: typeof tutte; una: typeof una; esegui: typeof esegui }) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  const t = async (sql: string, ...valori: unknown[]) => (await c.query(numera(sql), valori)).rows;
  try {
    await c.query("BEGIN");
    const risultato = await fn({
      tutte: t,
      una: async (sql, ...valori) => (await t(sql, ...valori))[0],
      esegui: async (sql, ...valori) => (await c.query(numera(sql), valori)).rowCount ?? 0,
    });
    await c.query("COMMIT");
    return risultato;
  } catch (e) {
    await c.query("ROLLBACK");
    throw e;
  } finally {
    c.release();
  }
}

// -------------------------------------------------------------
//  AIUTI PER LE ROTTE
// -------------------------------------------------------------

// Il viaggio con quell'id, o undefined se non esiste.
export function trovaViaggio(id: number) {
  return una<{ start: string; end: string }>("SELECT * FROM trips WHERE id = ?", id);
}

// Cambia una riga e la restituisce. Con `soli` scrive solo quelle colonne (vedi unione.ts).
// I nomi delle colonne li scrive la rotta, mai chi manda la richiesta
export function aggiorna(tabella: string, id: number, valori: Record<string, unknown>, soli?: string[]) {
  const colonne = Object.keys(valori).filter((c) => !soli || soli.includes(c));
  if (!colonne.length) return una(`SELECT * FROM ${tabella} WHERE id = ?`, id);
  return una(`UPDATE ${tabella} SET ${colonne.map((c) => `"${c}" = ?`).join(", ")} WHERE id = ? RETURNING *`, ...colonne.map((c) => valori[c]), id);
}

// La rotta DELETE di una tabella: elimina la riga con l'id dell'indirizzo.
// Nessuna riga eliminata = non esisteva: risponde 404 con il messaggio.
export function rottaElimina(tabella: string, nonTrovato: string) {
  return async (req: Request, res: Response) => {
    if ((await esegui(`DELETE FROM ${tabella} WHERE id = ?`, Number(req.params.id))) === 0) {
      res.status(404).json({ error: nonTrovato });
      return;
    }
    res.status(204).end();   // 204 = fatto, nessun contenuto da rimandare
  };
}
