// =============================================================
//  NOTIFICHE: avvisare gli altri del viaggio
//  Es. Anna aggiunge una spesa → a Bruno arriva "Tokyo · Anna ha aggiunto "Cena" · 84,00 €".
//  Chi ha fatto la cosa non riceve niente. Gli indirizzi dei telefoni stanno in notifiche_token.
// =============================================================

import { getMessaging } from "firebase-admin/messaging";
import { tutte, esegui } from "./db";

// I telefoni degli altri del viaggio, con il nome del viaggio e di chi ha fatto la cosa
export function destinatari(tripId: number, autore: string) {
  return tutte<{ token: string; viaggio: string; autore: string }>(
    `SELECT n.token, t.name AS viaggio, u.nome AS autore
     FROM notifiche_token n
     JOIN members m ON m.uid = n.uid AND m.trip_id = ?
     JOIN trips t ON t.id = m.trip_id
     JOIN utenti u ON u.uid = ?
     WHERE n.uid <> ?`,
    tripId, autore, autore
  );
}

// "ha aggiunto ..." → la notifica parte. Tocchi la notifica e si apre `link`.
// Una notifica che non parte non deve mai bloccare il salvataggio: gli errori finiscono solo nel log.
export async function avvisaViaggio(tripId: number, autore: string, cosa: string, link: string) {
  try {
    const righe = await destinatari(tripId, autore);
    if (righe.length === 0) return;
    const { viaggio, autore: nome } = righe[0];
    const tokens = righe.map((r) => r.token);
    const esito = await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title: viaggio, body: `${nome} ${cosa}` },
      data: { link },
    });
    // Telefoni che non esistono più (app disinstallata, permesso tolto): li tolgo
    const morti = tokens.filter((_, i) => {
      const codice = esito.responses[i].error?.code;
      return codice === "messaging/registration-token-not-registered" || codice === "messaging/invalid-registration-token";
    });
    if (morti.length) await esegui("DELETE FROM notifiche_token WHERE token = ANY(?::text[])", morti);
  } catch (err) {
    console.error("Notifica non partita:", err);
  }
}

// 84 EUR → "84,00 €"
export const prezzo = (importo: number, valuta: string) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: valuta }).format(importo);
