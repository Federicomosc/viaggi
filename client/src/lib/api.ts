// Le richieste al server, scritte una volta sola.
import { auth, esci, utenteLocale } from "./firebase";
import { ErroreServer } from "./errore";
export { ErroreServer };

export const PERCHE_FUORI = "kippu-perche-fuori";   // perché sei stato fatto uscire: lo legge accesso.ts

async function richiesta(url: string, metodo: string, corpo?: object | Blob, codice?: string) {
  // si rinnova da solo quando scade; in locale il server non lo guarda.
  // Senza rete non si rinnova: si chiede lo stesso, e risponde la copia salvata (public/sw.js)
  const token = utenteLocale ? "locale" : await auth.currentUser?.getIdToken().catch(() => undefined);
  const file = corpo instanceof Blob;
  let res: Response;
  try {
    res = await fetch(url, {
      method: metodo,
      headers: { Authorization: `Bearer ${token}`, ...(corpo ? { "Content-Type": file ? corpo.type : "application/json" } : {}), ...(codice ? { "X-Richiesta": codice } : {}) },
      body: file ? corpo : corpo && JSON.stringify(corpo),
    });
  } catch {
    throw new ErroreServer("Sei offline: riprova quando torna la rete.", 0);
  }
  if (metodo === "GET") segnaArchivio(res);
  if (res.ok) return res;
  // .catch: se risponde Vercel invece del server (es. troppo lento) arriva una pagina, non un JSON
  const messaggio = (await res.json().catch(() => null))?.error ?? "Qualcosa è andato storto. Riprova tra poco.";
  if (res.status === 401 && token) {   // senza pass (rete assente) il 401 non vuol dire che devi uscire
    sessionStorage.setItem(PERCHE_FUORI, messaggio);
    await esci();
  }
  throw new ErroreServer(messaggio, res.status);
}

// Chiede o manda dei dati: chiedi("/api/trips"), chiedi("/api/stops/3", "PUT", {...}). Se va male lancia ErroreServer.
// `codice` distingue una riga nuova: se il server l'ha già salvata non la crea due volte (server/src/richieste.ts)
export async function chiedi<T = unknown>(url: string, metodo = "GET", corpo?: object | Blob, codice?: string): Promise<T> {
  const res = await richiesta(url, metodo, corpo, codice);
  return res.status === 204 ? (undefined as T) : res.json();
}

// Come chiedi, ma la copia salvata non va bene: serve quando si aggiorna un viaggio già sullo schermo
export async function chiediFresco<T>(url: string): Promise<T> {
  const res = await richiesta(url, "GET");
  if (res.headers.has("x-salvato")) throw new ErroreServer("Sei offline: riprova quando torna la rete.", 0);
  return res.json();
}

export const chiediFile = async (url: string) => (await richiesta(url, "GET")).blob();

// Se la risposta è la copia salvata (ha l'ora "x-salvato", vedi public/sw.js), la striscia "Sei offline" lo dice
function segnaArchivio(res: Response) {
  const quando = Number(res.headers.get("x-salvato"));
  const striscia = document.querySelector<HTMLElement>("#offline")!;
  striscia.hidden = !quando;
  if (quando) striscia.textContent = `Offline · dati ${new Date(quando).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
}
