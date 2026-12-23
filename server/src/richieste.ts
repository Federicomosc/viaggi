// =============================================================
//  NIENTE DOPPIONI
//  Se la rete cade mentre il server risponde, il telefono non sa se la riga nuova è stata salvata e la rimanda.
//  Ogni riga nuova porta un codice suo (X-Richiesta): se è già arrivata, qui si ridà l'id di prima senza crearla di nuovo.
//  I test stanno in richieste.dbtest.ts.
// =============================================================
import type { Request, Response, NextFunction } from "express";
import { esegui, una } from "./db";

export async function nienteDoppioni(req: Request, res: Response, next: NextFunction) {
  const codice = req.get("X-Richiesta"), viaggio = res.locals.viaggio?.id;
  if (req.method !== "POST" || !codice || !viaggio) return next();
  if (!/^[\w:-]{1,100}$/.test(codice)) {
    res.status(400).json({ error: "Codice della richiesta non valido" });
    return;
  }
  const chiave = `${res.locals.utente.uid}:${codice}`;
  let presa;
  try {
    // La prende chi arriva primo. Una rimasta a metà (il server si è spento) si può riprendere dopo 2 minuti
    presa = await una(
      `INSERT INTO richieste (chiave, trip_id) VALUES (?, ?)
       ON CONFLICT (chiave, trip_id) DO UPDATE SET creata_il = now()
       WHERE richieste.riga IS NULL AND richieste.creata_il < now() - interval '2 minutes' RETURNING chiave`, chiave, viaggio);
  } catch (e) {
    if ((e as { code?: string }).code === "42P01") return next();   // la tabella non c'è ancora (npm run aggiungi-tabelle): si salva come prima
    throw e;
  }
  if (!presa) {
    const prima = await una<{ riga: number | null }>("SELECT riga FROM richieste WHERE chiave = ? AND trip_id = ?", chiave, viaggio);
    if (prima?.riga) res.json({ id: prima.riga });
    else res.status(503).json({ error: "Sto ancora salvando: riprova tra poco." });
    return;
  }
  const rispondi = res.json.bind(res);
  res.json = (corpo) => {
    const fatta = res.statusCode < 400 && Number.isInteger(corpo?.id);
    (fatta ? esegui("UPDATE richieste SET riga = ? WHERE chiave = ? AND trip_id = ?", corpo.id, chiave, viaggio)
      : esegui("DELETE FROM richieste WHERE chiave = ? AND trip_id = ?", chiave, viaggio))
      .catch((e) => console.error("Richiesta non segnata:", e))
      .finally(() => rispondi(corpo));
    return res;
  };
  next();
}
