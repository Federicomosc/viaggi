// =============================================================
//  NOTIFICHE: avvisare gli altri del viaggio
//  Es. Anna aggiunge una spesa → a Bruno arriva "Tokyo · Anna ha aggiunto "Cena" · 84,00 €".
//  Chi ha fatto la cosa non riceve niente. Gli indirizzi dei telefoni stanno in notifiche_token.
//  Sullo schermo bloccato di base si legge solo "C'è una novità in un tuo viaggio": i dettagli li accende la persona (notifiche_token.dettagli).
//  E ogni mattina i promemoria: "Domani si parte", "Dai un'occhiata alla valigia" (mandaPromemoria).
//  Senza un numero: le spunte "a testa" e quelle automatiche le conosce solo l'app.
// =============================================================

import { getMessaging } from "firebase-admin/messaging";
import { dopo, tutte, esegui } from "./db";
import { guasto } from "./guasto";

// I telefoni degli altri del viaggio, con il nome del viaggio e di chi ha fatto la cosa.
// `solo`: solo i telefoni di quella persona (es. chi ha ricevuto un pagamento)
export function destinatari(tripId: number, autore: string, solo: string | null = null) {
  return tutte<{ token: string; viaggio: string; autore: string; dettagli: boolean }>(
    `SELECT n.token, n.dettagli, t.name AS viaggio, u.nome AS autore
     FROM notifiche_token n
     JOIN members m ON m.uid = n.uid AND m.trip_id = ?
     JOIN trips t ON t.id = m.trip_id
     JOIN utenti u ON u.uid = ?
     WHERE n.uid <> ? AND (?::text IS NULL OR n.uid = ?)`,
    tripId, autore, autore, solo, solo
  );
}

// "ha aggiunto ..." → la notifica parte. Tocchi la notifica e si apre `link`.
// Una notifica che non parte non deve mai bloccare il salvataggio: gli errori finiscono solo nel log.
export async function avvisaViaggio(tripId: number, autore: string, cosa: string, link: string, solo: string | null = null) {
  try {
    const righe = await destinatari(tripId, autore, solo);
    if (righe.length) await dopo(() => manda(righe, righe[0].viaggio, `${righe[0].autore} ${cosa}`, link, "C'è una novità in un tuo viaggio"));
  } catch (err) {
    console.error("Notifica non partita:", guasto(err));
  }
}

// Il promemoria di un viaggio per oggi, o null se oggi non c'è niente da dire.
// giorni = quanti giorni mancano alla partenza, mancano = cose della valigia non ancora spuntate
export function promemoria(t: { id: number; name: string; giorni: number; mancano: number }) {
  if (t.giorni === 1) {
    return { titolo: `Domani si parte per ${t.name}!`, corpo: "Controlla biglietti e documenti.", link: `/trips/${t.id}/panoramica` };
  }
  if (t.giorni === 3 && t.mancano > 0) {
    return { titolo: `${t.name}: si parte tra 3 giorni`, corpo: "Dai un'occhiata alla valigia: c'è ancora qualcosa da spuntare.", link: `/trips/${t.id}/valigia` };
  }
  return null;
}

// Ogni mattina (Vercel Cron, vedi index.ts): i viaggi che partono domani o tra 3 giorni,
// con i telefoni di tutti quelli che ci sono dentro. Restituisce quanti viaggi ha avvisato.
export async function mandaPromemoria(oggi: string) {
  const tra = (n: number) => new Date(Date.parse(oggi) + n * 86_400_000).toISOString().slice(0, 10);
  const righe = await tutte<{ token: string; dettagli: boolean; id: number; name: string; giorni: number; mancano: number }>(
    `SELECT n.token, n.dettagli, t.id, t.name, CASE WHEN t.start = ? THEN 1 ELSE 3 END AS giorni,
            (SELECT count(*) FROM checklist c WHERE c.trip_id = t.id AND c.done = 0)::int AS mancano
     FROM trips t
     JOIN members m ON m.trip_id = t.id
     JOIN notifiche_token n ON n.uid = m.uid
     WHERE t.start IN (?, ?)`,
    tra(1), tra(1), tra(3)
  );
  // Una notifica per viaggio, a tutti i suoi telefoni insieme
  const perViaggio = new Map<number, typeof righe>();
  for (const r of righe) perViaggio.set(r.id, [...(perViaggio.get(r.id) ?? []), r]);
  let avvisati = 0;
  for (const telefoni of perViaggio.values()) {
    const p = promemoria(telefoni[0]);
    if (!p) continue;
    try {
      await manda(telefoni, p.titolo, p.corpo, p.link, "Hai un promemoria per un viaggio vicino");
      avvisati++;
    } catch (err) {
      console.error("Promemoria non partito:", guasto(err));   // un viaggio che fallisce non ferma gli altri
    }
  }
  return avvisati;
}

// Manda la stessa notifica a più telefoni: coi dettagli a chi li ha accesi, `discreta` agli altri
async function manda(telefoni: { token: string; dettagli: boolean }[], titolo: string, corpo: string, link: string, discreta: string) {
  for (const dettagli of [true, false]) {
    const tokens = telefoni.filter((t) => t.dettagli === dettagli).map((t) => t.token);
    if (!tokens.length) continue;
    const esito = await getMessaging().sendEachForMulticast({ tokens, notification: dettagli ? { title: titolo, body: corpo } : { title: "Kippu", body: discreta }, data: { link } });
    // Telefoni che non esistono più (app disinstallata, permesso tolto): li tolgo
    const morti = tokens.filter((_, i) => ["messaging/registration-token-not-registered", "messaging/invalid-registration-token"].includes(esito.responses[i].error?.code ?? ""));
    if (morti.length) await esegui("DELETE FROM notifiche_token WHERE token = ANY(?::text[])", morti);
  }
}

// "2027-07-17" e "10:30" → "17 luglio alle 10:30"
export function quando(data: string, ora: string | null) {
  const giorno = new Date(`${data}T12:00:00Z`).toLocaleDateString("it-IT", { day: "numeric", month: "long", timeZone: "UTC" });
  return ora ? `${giorno} alle ${ora}` : giorno;
}

// 84 EUR → "84,00 €"
export const prezzo = (importo: number, valuta: string) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: valuta }).format(importo);
