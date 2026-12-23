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

import { AsyncLocalStorage } from "node:async_hooks";
import { Pool, type PoolClient } from "pg";
import type { Request, Response } from "express";
import { guasto } from "./guasto";

if (!process.env.DATABASE_URL) {
  console.warn("DATABASE_URL manca nel file .env: il server non può leggere i dati.");
}

// Le prove scrivono e cancellano: solo sul database usa e getta di questo computer (strumenti/db-prova.mts), mai su uno vero
if (process.env.NODE_TEST_CONTEXT && process.env.DATABASE_URL && !["127.0.0.1", "localhost"].includes(new URL(process.env.DATABASE_URL).hostname)) {
  throw new Error("Le prove si lanciano con `npm run test:db`, che crea un database apposta");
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

// La transazione in corso, se c'è: tutte(), una() ed esegui() ci passano da soli, anche dentro le rotte
type InCorso = { c: PoolClient; dopo: (() => Promise<unknown>)[] };
const inCorso = new AsyncLocalStorage<InCorso>();
const chi = () => inCorso.getStore()?.c ?? pool;

// Una riga senza un tipo suo: le colonne ci sono, ma chi le usa deve dire che cosa sono
export type Riga = Record<string, unknown>;
export async function tutte<T = Riga>(sql: string, ...valori: unknown[]): Promise<T[]> {
  return (await chi().query(numera(sql), valori)).rows;
}

export async function una<T = Riga>(sql: string, ...valori: unknown[]): Promise<T | undefined> {
  return (await tutte<T>(sql, ...valori))[0];
}

export async function esegui(sql: string, ...valori: unknown[]): Promise<number> {
  return (await chi().query(numera(sql), valori)).rowCount ?? 0;
}

// Apre una transazione: `dentro` esegue qualcosa che ne fa parte, `chiudi` la conferma o la annulla.
// Le cose messe da parte con dopo() (le notifiche) partono solo se è confermata
export async function apri() {
  const c = await pool.connect(), t: InCorso = { c, dopo: [] };
  let aperta = true;
  await c.query("BEGIN").catch((e) => { c.release(e); throw e; });
  return {
    dentro: <T>(fn: () => T) => inCorso.run(t, fn),
    async chiudi(bene: boolean) {
      if (!aperta) return;
      aperta = false;
      try {
        await c.query(bene ? "COMMIT" : "ROLLBACK");
        c.release();
      } catch (e) {
        c.release(e as Error);   // un collegamento a metà non si riusa
        if (bene) throw e;
        return;
      }
      if (bene) for (const fn of t.dopo) await fn().catch((e) => console.error("Dopo il salvataggio:", guasto(e)));
    },
  };
}

// Da fare a modifica confermata; fuori da una transazione, subito
export async function dopo(fn: () => Promise<unknown>) {
  const t = inCorso.getStore();
  if (t) t.dopo.push(fn);
  else await fn();
}

// Più comandi che valgono come uno: o vanno tutti, o nessuno (es. una spesa con chi ha pagato e le parti).
// Dentro una richiesta che ha già la sua transazione, ne fa parte. Se fn lancia un errore, si annulla tutto.
export async function transazione<T>(fn: (q: { tutte: typeof tutte; una: typeof una; esegui: typeof esegui }) => Promise<T>): Promise<T> {
  if (inCorso.getStore()) return fn({ tutte, una, esegui });
  const t = await apri();
  try {
    const risultato = await t.dentro(() => fn({ tutte, una, esegui }));
    await t.chiudi(true);
    return risultato;
  } catch (e) {
    await t.chiudi(false);
    throw e;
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
