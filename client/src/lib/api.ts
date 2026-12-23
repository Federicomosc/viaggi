// Le richieste al server, scritte una volta sola.
import { signOut } from "firebase/auth";
import { auth, esci, utenteLocale } from "./firebase";
import { ErroreServer } from "./errore";
export { ErroreServer };

export const PERCHE_FUORI = "kippu-perche-fuori";   // perché sei stato fatto uscire: lo legge accesso.ts

const OFFLINE = "Sei offline: riprova quando torna la rete.";
// Una connessione appesa (galleria, Wi-Fi che non naviga) vale come niente rete. I file e Gemini hanno bisogno di più tempo
const LIMITE = 15_000, LIMITE_FILE = 90_000;

// Il pass si rinnova da solo quando scade; in locale il server non lo guarda.
// Senza rete non si rinnova: si chiede lo stesso, e risponde la copia salvata (public/sw.js)
const pass = async () => (utenteLocale ? "locale" : Promise.race([
  auth.currentUser?.getIdToken().catch(() => undefined),
  new Promise<undefined>((ok) => setTimeout(ok, LIMITE)),
]));

// Il server non riconosce il pass: se ne chiede uno nuovo. Solo se Firebase dice che la sessione è finita (uscita da un altro
// telefono, account eliminato) si esce e si svuotano le copie: un guasto di un momento non deve toglierti il viaggio offline
async function passNuovo() {
  try {
    return utenteLocale ? undefined : await auth.currentUser?.getIdToken(true);
  } catch (e) {
    if (["auth/user-token-expired", "auth/user-disabled", "auth/user-not-found", "auth/invalid-user-token"].includes((e as { code?: string }).code ?? "")) {
      sessionStorage.setItem(PERCHE_FUORI, "La sessione è finita: entra di nuovo");
      await esci();
    }
    throw new ErroreServer(OFFLINE, 0);
  }
}

async function richiesta(url: string, metodo: string, corpo?: object | Blob, codice?: string, nuovo?: string): Promise<Response> {
  const token = nuovo ?? await pass();
  const file = corpo instanceof Blob;
  let res: Response;
  try {
    res = await fetch(url, {
      method: metodo,
      signal: AbortSignal.timeout(file || /^\/api\/allegati\/|\/(leggi|video)$/.test(url) ? LIMITE_FILE : LIMITE),
      headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": file ? corpo.type : "application/json" } : {}), ...(codice ? { "X-Richiesta": codice } : {}) },
      body: file ? corpo : corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new ErroreServer(OFFLINE, 0);
  }
  if (metodo === "GET") segnaArchivio(res);
  if (res.ok) return res;
  // .catch: se risponde Vercel invece del server (es. troppo lento) arriva una pagina, non un JSON
  const no = await res.json().catch(() => null), messaggio = no?.error ?? "Qualcosa è andato storto. Riprova tra poco.";
  if (res.status === 401 && token) {   // senza pass (rete assente) il 401 non vuol dire che devi uscire
    const altro = nuovo ? undefined : await passNuovo();
    if (altro) return richiesta(url, metodo, corpo, codice, altro);
    if (nuovo) {   // anche il pass nuovo non va: devi rientrare, ma le copie restano (main.ts le svuota se entra un altro)
      sessionStorage.setItem(PERCHE_FUORI, messaggio);
      await signOut(auth);
    }
  }
  throw new ErroreServer(messaggio, res.status, no?.conflitti);
}

// Chiede o manda dei dati: chiedi("/api/trips"), chiedi("/api/stops/3", "PUT", {...}). Se va male lancia ErroreServer.
// `codice` distingue una riga nuova: se il server l'ha già salvata non la crea due volte (server/src/richieste.ts)
export async function chiedi<T = unknown>(url: string, metodo = "GET", corpo?: object | Blob, codice?: string): Promise<T> {
  const res = await richiesta(url, metodo, corpo, codice);
  return res.status === 204 ? (undefined as T) : leggi(() => res.json());
}

// Come chiedi, ma la copia salvata non va bene: serve quando si aggiorna un viaggio già sullo schermo
export async function chiediFresco<T>(url: string): Promise<T> {
  const res = await richiesta(url, "GET");
  if (res.headers.has("x-salvato")) throw new ErroreServer(OFFLINE, 0);
  return leggi(() => res.json());
}

export async function chiediFile(url: string) {
  const res = await richiesta(url, "GET");
  return leggi(() => res.blob());
}

// La rete può cadere anche a metà della risposta
const leggi = <T>(corpo: () => Promise<T>) => corpo().catch(() => { throw new ErroreServer(OFFLINE, 0); });

// La striscia in alto dice se guardi una copia salvata (ha l'ora "x-salvato", vedi public/sw.js) e quante modifiche aspettano la rete
let salvato = 0, sospese = 0;
function segnaArchivio(res: Response) {
  salvato = Number(res.headers.get("x-salvato"));
  striscia();
}
export function segnaSospese(quante: number) {
  if (quante === sospese) return;
  sospese = quante;
  striscia();
}
function striscia() {
  const el = document.querySelector<HTMLElement>("#offline")!;
  const quando = salvato && `dati ${new Date(salvato).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  el.hidden = !salvato && !sospese;
  if (!el.hidden) el.textContent = ["Offline", quando, sospese && (sospese === 1 ? "1 modifica da mandare" : `${sospese} modifiche da mandare`)].filter(Boolean).join(" · ");
}
