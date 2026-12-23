// Una copia per quando non c'è rete è buona solo se: la risposta viene dal server adesso, il postino dice di averla scritta, e riletta è quella.
import { chiediFresco } from "./api";
import { leggiCopia } from "./copie";
import type { ErroreServer } from "./errore";

const SCADE = 8_000;   // quanto si aspetta la conferma di una scrittura
const esiti = new Map<string, (scritta: boolean) => void>();
globalThis.navigator?.serviceWorker?.addEventListener("message", (e) => { if (e.data?.tentativo) esiti.get(e.data.tentativo)?.(!!e.data.salvata); });

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- le risposte del server */
export type Aggiornamento = { stato: "aggiornata" | "non scritta" | "rete" | "senza postino"; dati?: any; fuori?: boolean };
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export async function aggiornaCopia(uid: string, url: string, buona = (copia: any, dati: any) => JSON.stringify(copia) === JSON.stringify(dati)): Promise<Aggiornamento> {
  if (!navigator.serviceWorker?.controller) return { stato: "senza postino" };
  const tentativo = crypto.randomUUID(), scritta = new Promise<boolean>((ok) => { esiti.set(tentativo, ok); });
  try {
    const dati = await chiediFresco(url, tentativo);
    if (!(await Promise.race([scritta, new Promise<boolean>((ok) => setTimeout(() => ok(false), SCADE))]))) return { stato: "non scritta", dati };
    const copia = await (await leggiCopia(uid, url))?.json().catch(() => null);
    return { stato: copia && buona(copia, dati) ? "aggiornata" : "non scritta", dati };
  } catch (e) {
    return { stato: "rete", fuori: (e as ErroreServer).fuori };
  } finally {
    esiti.delete(tentativo);
  }
}
// Il viaggio giusto, e non più vecchio di quello appena letto: un'altra scheda può averne già scritto uno più nuovo
/* eslint-disable-next-line @typescript-eslint/no-explicit-any */
export const viaggioBuono = (copia: any, dati: any) => copia.trip?.id === dati.trip?.id && String(copia.trip.cambiato) >= String(dati.trip.cambiato);
