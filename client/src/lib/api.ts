// Le richieste al server, scritte una volta sola.
import { useState } from "react";
import { auth, esci, utenteLocale } from "./firebase";

// fetch con il "pass" del login. Se il server dice che il pass non va (401),
// mostra il motivo e ti fa uscire. Un 403 invece è "questo non puoi farlo"
// (es. eliminare un viaggio non tuo): ci pensa chi ha fatto la richiesta.
async function chiedi(url: string, init: RequestInit = {}) {
  // si rinnova da solo quando scade; in locale il server non lo guarda
  const token = utenteLocale ? "locale" : await auth.currentUser?.getIdToken();
  const res = await fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    alert((await res.clone().json()).error);
    await esci();
  }
  return res;
}

// Chiede dei dati al server: carica(`/api/trips/5/bookings`).then(setBookings)
export function carica(url: string) {
  return chiedi(url).then((res) => res.json());
}

// Manda dei dati al server (POST, PUT, PATCH) e restituisce la sua risposta.
// Se il server dice di no, mostra il suo messaggio e restituisce null.
export async function invia<T>(url: string, method: string, dati: object): Promise<T | null> {
  const res = await chiedi(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dati),
  });
  const risposta = await res.json();
  if (!res.ok) {
    alert(risposta.error);
    return null;
  }
  return risposta;
}

// Manda un file così com'è (un PDF, una foto). Se il server dice di no, mostra il motivo e restituisce null.
export async function inviaFile<T>(url: string, file: Blob): Promise<T | null> {
  const res = await chiedi(url, { method: "POST", headers: { "Content-Type": file.type }, body: file });
  const risposta = await res.json().catch(() => ({ error: "Non sono riuscito a caricarlo. Riprova." }));
  if (!res.ok) {
    alert(risposta.error);
    return null;
  }
  return risposta;
}

// Apre un file del server in una nuova scheda. La scheda si apre subito
// (dopo un'attesa il telefono la bloccherebbe), il file ci arriva quando è scaricato.
export async function apriFile(url: string) {
  const scheda = window.open("", "_blank");
  const res = await chiedi(url);
  if (!res.ok) {
    scheda?.close();
    alert("Non sono riuscito ad aprirlo. Riprova.");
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
  if (!res.ok) alert((await res.json().catch(() => null))?.error ?? errore);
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
