// =============================================================
//  IL CODICE D'INVITO
//  Sta nel link che mandi agli amici: kippu…/invito/<codice>.
//  9 byte casuali → 12 caratteri "da link" (base64url: lettere, numeri, - e _).
//  Sono 2^72 combinazioni: impossibile indovinarne uno. Vale 30 giorni (trips.invito_scade), poi se ne fa un altro.
// =============================================================

import { randomBytes } from "node:crypto";
import { una } from "./db";

export function nuovoCodice() {
  return randomBytes(9).toString("base64url");
}

// Il link di prima smette di valere subito
export const nuovoInvito = async (tripId: number) =>
  (await una<{ invito: string; scade: Date }>("UPDATE trips SET invito = ?, invito_scade = now() + interval '30 days' WHERE id = ? RETURNING invito, invito_scade AS scade", nuovoCodice(), tripId))!;
