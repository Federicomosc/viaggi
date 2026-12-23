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

// ---- L'app stessa. Dei suoi pezzi si occupa solo il postino (public/sw.js): qui gli si chiede, e lui rilegge con le stesse regole con cui la aprirà senza rete.
//   controlla: si apre? · prepara: prendi la versione di adesso, con la mappa · riordina: tieni i pezzi già usati, e butta quelli vecchi
type App = { esito?: "pronta" | "rete" | "spazio"; avvio: boolean; mappa: boolean };
export async function chiediApp(app: "controlla" | "prepara" | "riordina", usati?: string[]): Promise<App> {
  const postino = (await navigator.serviceWorker?.getRegistration())?.active;
  if (!postino) return { esito: "rete", avvio: false, mappa: false };
  const { port1, port2 } = new MessageChannel();
  return new Promise((ok, no) => {
    setTimeout(() => no(new Error("Il postino non risponde")), app === "controlla" ? SCADE : 60_000);
    port1.onmessage = (e) => ok(e.data);
    postino.postMessage({ app, usati }, [port2]);
  });
}

// ---- Pronto senza rete: una voce per ogni cosa che serve a riaprire l'app su questo viaggio, rilette una per una
export type Voce = { stato: "disponibile" | "vecchia" | "manca" | "ignoto"; quando?: number; perche?: App["esito"] };
export type Prontezza = Record<"app" | "profilo" | "elenco" | "dettaglio" | "mappa", Voce>;
// `versione`: quella che il server ci ha dato per ultima. `falliti`: gli indirizzi che si è appena provato ad aggiornare, senza riuscirci. `preparata`: com'è andata con l'app
export async function prontezza(uid: string, id: string, versione = "", falliti = new Set<string>(), preparata?: App): Promise<Prontezza> {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const dato = async (u: string, buona: (d: any) => boolean, recente: (d: any) => boolean = () => true): Promise<Voce> => {
    const r = await leggiCopia(uid, u), d = await r?.json().catch(() => null);
    if (!r || !d || !buona(d)) return { stato: "manca" };
    return { stato: falliti.has(u) || !recente(d) ? "vecchia" : "disponibile", quando: Number(r.headers.get("x-salvato")) || undefined };
  };
  const sicura = (v: Promise<Voce>) => v.catch((): Voce => ({ stato: "ignoto" }));
  const postino = preparata ? Promise.resolve(preparata) : chiediApp("controlla");
  const pezzi = async (quali: "avvio" | "mappa"): Promise<Voce> => {
    const { esito, ...ci } = await postino, incompleta = quali === "avvio" && !!esito && esito !== "pronta";
    return { stato: !ci[quali] ? "manca" : incompleta ? "vecchia" : "disponibile", perche: esito };
  };
  const [app, profilo, elenco, dettaglio, mappa] = await Promise.all([
    pezzi("avvio"), dato("/api/me", (d) => typeof d.email === "string"),
    dato("/api/trips", (d) => Array.isArray(d) && d.some((t) => String(t.id) === id)),
    dato(`/api/trips/${id}/tutto`, (d) => String(d.trip?.id) === id && Array.isArray(d.bookings), (d) => String(d.trip.cambiato) >= versione),
    pezzi("mappa"),
  ].map(sicura));
  return { app, profilo, elenco, dettaglio, mappa };
}
