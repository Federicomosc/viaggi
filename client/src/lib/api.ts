// Le richieste al server, scritte una volta sola.
import { useState } from "react";

// Chiede dei dati al server: carica(`/api/trips/5/bookings`).then(setBookings)
export function carica(url: string) {
  return fetch(url).then((res) => res.json());
}

// Manda dei dati al server (POST, PUT, PATCH) e restituisce la sua risposta.
// Se il server dice di no, mostra il suo messaggio e restituisce null.
export async function invia<T>(url: string, method: string, dati: object): Promise<T | null> {
  const res = await fetch(url, {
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

// Elimina qualcosa sul server. Se non ci riesce mostra `errore` e restituisce false.
export async function elimina(url: string, errore = "Non sono riuscito a eliminarla. Riprova.") {
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok) alert(errore);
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
