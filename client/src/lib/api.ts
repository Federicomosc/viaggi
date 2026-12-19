// Le richieste al server, scritte una volta sola.
import { useState } from "react";
import { auth, esci, utenteLocale } from "./firebase";
import { avvisa } from "./avvisi";

// fetch con il "pass" del login. Se il server dice che il pass non va (401),
// mostra il motivo e ti fa uscire. Un 403 invece è "questo non puoi farlo"
// (es. eliminare un viaggio non tuo): ci pensa chi ha fatto la richiesta.
async function chiedi(url: string, init: RequestInit = {}) {
  // Una modifica (salva, elimina, carica un file): i dati ricordati potrebbero essere vecchi
  if (init.method && init.method !== "GET") memoria.clear();
  // si rinnova da solo quando scade; in locale il server non lo guarda.
  // Senza rete non si rinnova: si chiede lo stesso, e risponde la copia salvata (public/sw.js)
  const token = utenteLocale ? "locale" : await auth.currentUser?.getIdToken().catch(() => undefined);
  let res: Response;
  try {
    res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  } catch (err) {
    // Niente rete. Una modifica risponde "sei offline" come farebbe il server (la mostra chi l'ha chiesta);
    // una lettura senza copia salvata resta un errore, come prima
    if (init.method && init.method !== "GET") return new Response(JSON.stringify({ error: SEI_OFFLINE }), { status: 503 });
    throw err;
  }
  segnaArchivio(res);
  if (res.status === 401 && token) {   // senza pass (rete assente) il 401 non vuol dire che devi uscire
    // Il motivo (es. "La sessione è scaduta: entra di nuovo") lo mostra la pagina di accesso, nel suo riquadro rosso
    sessionStorage.setItem(PERCHE_FUORI, (await res.clone().json().catch(() => null))?.error ?? "Entra di nuovo per continuare.");
    await esci();
  }
  return res;
}

export const PERCHE_FUORI = "kippu-perche-fuori";   // perché sei stato fatto uscire: lo legge LoginPage
const SEI_OFFLINE = "Sei offline: riprova quando torna la rete.";

// Se la risposta è la copia salvata (ha l'ora "x-salvato", vedi public/sw.js), la striscia "Sei offline" lo dice
// (components/Avvisi.tsx ascolta "kippu-archivio"). Con l'ora della copia più vecchia vista; una risposta fresca la toglie.
let salvatoAlle: number | null = null;
function segnaArchivio(res: Response) {
  const salvato = Number(res.headers.get("x-salvato")) || null;
  const prima = salvatoAlle;
  salvatoAlle = salvato && salvatoAlle ? Math.min(salvato, salvatoAlle) : salvato;
  if (salvatoAlle !== prima) window.dispatchEvent(new CustomEvent("kippu-archivio", { detail: salvatoAlle }));
}
export const archivioAlle = () => salvatoAlle;

// Le risposte già chieste, ricordate per 30 secondi: tornando su una scheda i dati ci sono subito,
// e la stessa richiesta fatta da due parti della pagina parte una volta sola.
// Ogni modifica le dimentica tutte (vedi chiedi), così dopo un salvataggio si vede il dato nuovo.
const memoria = new Map<string, { quando: number; risposta: Promise<unknown> }>();
const RICORDA_PER = 30_000;

// Chiede dei dati al server: carica(`/api/trips/5/bookings`).then(setBookings)
export function carica(url: string): Promise<any> {
  const gia = memoria.get(url);
  if (gia && Date.now() - gia.quando < RICORDA_PER) return gia.risposta.then(structuredClone);   // una copia: chi la cambia non tocca le altre

  const risposta = chiedi(url).then(async (res) => {
    if (!res.ok) memoria.delete(url);   // un errore non si ricorda: la prossima volta si riprova
    return res.json();
  });
  risposta.catch(() => memoria.delete(url));
  memoria.set(url, { quando: Date.now(), risposta });
  return risposta.then(structuredClone);
}

// Per una scheda: carica(url).then(setX).catch(fallisce). Se i dati non arrivano (niente rete e niente copia salvata),
// la scheda si "rompe" apposta e components/Protezione mostra al suo posto "Non riesco a caricare" con Riprova.
export function useFallisce() {
  const [errore, setErrore] = useState<unknown>(null);
  if (errore) throw errore;
  return setErrore;
}

// Dimentica tutte le risposte ricordate: qualcun altro ha cambiato il viaggio
export function dimentica() {
  memoria.clear();
}

// Come carica, ma sempre fresco dal server (es. la mappa, che si riempie un po' alla volta)
export function caricaFresco(url: string): Promise<any> {
  return chiedi(url).then((res) => res.json());
}

// Fa partire subito le richieste di una pagina, tutte insieme: quando le schede le chiedono, sono già in arrivo
export function precarica(urls: string[]) {
  for (const u of urls) carica(u).catch(() => {});
}

// Manda dei dati al server (POST, PUT, PATCH) e restituisce la sua risposta.
// Se il server dice di no, mostra il suo messaggio e restituisce null.
export async function invia<T>(url: string, method: string, dati: object): Promise<T | null> {
  const res = await chiedi(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dati),
  });
  // .catch: se risponde Vercel invece del server (es. troppo lento) arriva una pagina, non un JSON
  const risposta = await res.json().catch(() => ({ error: "Qualcosa è andato storto. Riprova tra poco." }));
  if (!res.ok) {
    avvisa(risposta.error);
    return null;
  }
  return risposta;
}

// Manda un file così com'è (un PDF, una foto). Se il server dice di no, mostra il motivo e restituisce null.
export async function inviaFile<T>(url: string, file: Blob): Promise<T | null> {
  const res = await chiedi(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  const risposta = await res.json().catch(() => ({ error: "Non sono riuscito a caricarlo. Riprova." }));
  if (!res.ok) {
    avvisa(risposta.error);
    return null;
  }
  return risposta;
}

// Apre un file del server in una nuova scheda. La scheda si apre subito
// (dopo un'attesa il telefono la bloccherebbe), il file ci arriva quando è scaricato.
export async function apriFile(url: string) {
  const scheda = window.open("", "_blank");
  const res = await chiedi(url).catch(() => null);   // null: niente rete e il documento non è salvato sul telefono
  if (!res?.ok) {
    scheda?.close();
    avvisa(res ? "Non sono riuscito ad aprirlo. Riprova." : "Sei offline: questo documento non l'hai ancora aperto con la rete, non è salvato sul telefono.");
    return;
  }
  const indirizzo = URL.createObjectURL(await res.blob());
  if (scheda) scheda.location.href = indirizzo;
  else location.href = indirizzo;
}

// Elimina qualcosa sul server. Se non ci riesce mostra il motivo del server
// (es. "Solo chi ha creato il viaggio può eliminarlo") o, se non c'è, `errore`.
export async function elimina(url: string, errore = "Non sono riuscito a eliminarla. Riprova.") {
  const res = await chiedi(url, { method: "DELETE" });
  if (!res.ok) avvisa((await res.json().catch(() => null))?.error ?? errore);
  return res.ok;
}

// Lo stato di un modulo, tutto in un oggetto: { title: "", date: "" ... }.
// campo("title") collega un input al suo valore: <input {...campo("title")} />
export function useModulo<T extends Record<string, string>>(vuoto: T) {
  const [valori, setValori] = useState(vuoto);
  const campo = (nome: keyof T) => ({
    value: valori[nome],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValori({ ...valori, [nome]: e.target.value }),
  });
  return { valori, setValori, campo };
}
