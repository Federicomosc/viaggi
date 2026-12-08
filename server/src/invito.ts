// =============================================================
//  IL CODICE D'INVITO
//  Sta nel link che mandi agli amici: kippu…/invito/<codice>.
//  9 byte casuali → 12 caratteri "da link" (base64url: lettere, numeri, - e _).
//  Sono 2^72 combinazioni: impossibile indovinarne uno.
// =============================================================

import { randomBytes } from "node:crypto";

export function nuovoCodice() {
  return randomBytes(9).toString("base64url");
}
