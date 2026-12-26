// Le richieste al server, scritte una volta sola.
import { signOut } from "firebase/auth";
import { auth, esci, utenteLocale } from "./firebase";
import { svuotaCopie } from "./copie";
import { spegniDaFuori } from "./scollega";
import { ErroreServer } from "./errore";
export { ErroreServer };

export const PERCHE_FUORI = "kippu-perche-fuori";   // perché sei stato fatto uscire: lo legge accesso.ts

const OFFLINE = "Sei offline: riprova quando torna la rete.";
// Una connessione appesa (galleria, Wi-Fi che non naviga) vale come niente rete. I file hanno bisogno di più tempo,
// e Gemini ancora di più: il server si ferma da solo a 60 secondi (vercel.json)
const LIMITI = { leggere: 10_000, scrivere: 15_000, file: 45_000, gemini: 65_000 };
const limite = (url: string, metodo: string) =>
  LIMITI[/\/(leggi|video|prepara)$/.test(url) ? "gemini" : /\/allegati(\/\d+)?(\?|$)/.test(url) && ["GET", "POST"].includes(metodo) ? "file" : metodo === "GET" ? "leggere" : "scrivere"];

// Il pass si rinnova da solo quando scade; in locale il server non lo guarda.
// Senza rete non si rinnova: si chiede lo stesso, e risponde la copia salvata (public/sw.js)
const pass = async () => (utenteLocale ? "locale" : Promise.race([
  auth.authStateReady().then(() => auth.currentUser?.getIdToken()).catch(() => undefined),
  new Promise<undefined>((ok) => setTimeout(ok, LIMITI.leggere)),
]));

// Il server non riconosce il pass: se ne chiede uno nuovo. Solo se Firebase dice che la sessione è finita (uscita da un altro
// telefono, account eliminato) si esce e si svuotano le copie: un guasto di un momento non deve toglierti il viaggio offline
async function passNuovo() {
  try {
    return utenteLocale ? undefined : await auth.currentUser?.getIdToken(true);
  } catch (e) {
    if (["auth/user-token-expired", "auth/user-disabled", "auth/user-not-found", "auth/invalid-user-token"].includes((e as { code?: string }).code ?? "")) {
      sessionStorage.setItem(PERCHE_FUORI, "La sessione è finita: entra di nuovo");
      await svuotaCopie();   // le modifiche non ancora partite restano (sospesi.ts): sono di questa persona, e se rientra ripartono
      await spegniDaFuori();
      await esci();
    }
    throw new ErroreServer(OFFLINE, 0);
  }
}

// `uid`: chi c'era l'ultima volta, finché Firebase non ha risposto (main.ts)
export const intanto = { uid: undefined as string | undefined };
const chi = () => auth.currentUser?.uid ?? utenteLocale?.uid ?? intanto.uid;

async function richiesta(url: string, metodo: string, corpo?: object | Blob, codice?: string, nuovo?: string, ferma?: AbortSignal): Promise<Response> {
  const token = nuovo ?? await pass();
  const file = corpo instanceof Blob;
  let res: Response;
  try {
    res = await fetch(url, {
      method: metodo,
      cache: "no-store",   // il browser si tiene da solo un 404 o un 410 che non lo vieta (una pagina dell'hosting), e lo ripeterebbe a guasto finito
      signal: ferma && !("any" in AbortSignal) ? ferma : ferma ? AbortSignal.any([ferma, AbortSignal.timeout(limite(url, metodo))]) : AbortSignal.timeout(limite(url, metodo)),   // iOS prima del 17.4 non ha `any`
      headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": file ? corpo.type : "application/json" } : {}), ...(codice ? { "X-Richiesta": codice } : {}),
        ...(metodo === "GET" && chi() ? { "X-Utente": chi()! } : {}) },   // il postino mette la copia nella scatola di questa persona; al server non serve
      body: file ? corpo : corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new ErroreServer(OFFLINE, 0);
  }
  // Ogni risposta di Kippu è firmata (server/src/crea.ts), e la copia l'ha scritta l'app. Il resto è di qualcun altro (l'hosting, il Wi-Fi di un albergo):
  // né un sì né un no, vale come un guasto. La stessa regola la segue il postino (public/sw.js)
  const di = res.headers.get("x-kippu"), nostra = !!di || res.headers.has("x-salvato");
  if (!nostra && (res.ok || [403, 404, 410].includes(res.status))) throw new ErroreServer("Kippu non risponde: riprova tra poco.", 503);
  if (metodo === "GET") segnaArchivio(res);
  if (res.ok) return res;
  // .catch: se risponde Vercel invece del server (es. troppo lento) arriva una pagina, non un JSON
  const no = await res.json().catch(() => null), messaggio = no?.error ?? "Qualcosa è andato storto. Riprova tra poco.";
  if (res.status === 401 && token) {   // senza pass (rete assente) il 401 non vuol dire che devi uscire
    const altro = nuovo ? undefined : await passNuovo();
    if (altro) return richiesta(url, metodo, corpo, codice, altro, ferma);
    if (nuovo) {   // anche il pass nuovo non va: devi rientrare, ma le copie restano (main.ts le svuota se entra un altro)
      sessionStorage.setItem(PERCHE_FUORI, messaggio);
      await signOut(auth);
    }
  }
  throw new ErroreServer(messaggio, res.status, no?.conflitti, { riga: no?.riga, dopo: Number(res.headers.get("retry-after")) || undefined, fuori: di === "fuori" });
}

// Chiede o manda dei dati: chiedi("/api/trips"), chiedi("/api/stops/3", "PUT", {...}). Se va male lancia ErroreServer.
// `codice` distingue una riga nuova: se il server l'ha già salvata non la crea due volte (server/src/richieste.ts)
export async function chiedi<T = unknown>(url: string, metodo = "GET", corpo?: object | Blob, codice?: string, ferma?: AbortSignal): Promise<T> {
  const res = await richiesta(url, metodo, corpo, codice, undefined, ferma);
  return res.status === 204 ? (undefined as T) : leggi(() => res.json());
}

// Come chiedi, e dice anche se è la copia salvata, e di quando (0 = viene dal server)
export async function chiediConCopia<T>(url: string): Promise<{ dati: T; copia: number }> {
  const res = await richiesta(url, "GET");
  return { dati: await leggi(() => res.json()), copia: Number(res.headers.get("x-salvato")) };
}

// Come chiedi, ma la copia salvata non va bene: serve quando si aggiorna un viaggio già sullo schermo
// `tentativo`: un nome per questa richiesta, che il postino ripete quando ha finito di scriverne la copia (pronto.ts)
export async function chiediFresco<T>(url: string, tentativo?: string): Promise<T> {
  const res = await richiesta(url, "GET", undefined, tentativo);
  if (res.headers.has("x-salvato")) throw new ErroreServer(OFFLINE, 0);
  return leggi(() => res.json());
}

export async function chiediFile(url: string) {
  const res = await richiesta(url, "GET");
  return leggi(() => res.blob());
}

// La rete può cadere anche a metà della risposta
const leggi = <T>(corpo: () => Promise<T>) => corpo().catch(() => { throw new ErroreServer(OFFLINE, 0); });

// Di quando sono i dati sullo schermo, se vengono dalla copia salvata ("x-salvato", vedi public/sw.js); 0 = dal server. La striscia la scrive main.ts
export const copia = { quando: 0, cambiata: () => {} };
function segnaArchivio(res: Response) {
  copia.quando = Number(res.headers.get("x-salvato"));
  copia.cambiata();
}
