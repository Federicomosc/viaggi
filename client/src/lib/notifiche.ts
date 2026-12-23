// Le notifiche: permesso del telefono, indirizzo da Firebase, consegna al server.
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { app } from "./firebase";
import { chiedi } from "./api";
import { ricorda } from "./ricorda";
import { INCERTE, INDIRIZZO } from "./scollega";

// Chiede il permesso, registra il postino (public/sw.js), prende da Firebase l'indirizzo
// di questo telefono e lo dà al server, che manda subito una notifica di prova.
// `dettagli`: sullo schermo bloccato si legge anche che cosa è cambiato
export async function attivaNotifiche(dettagli = false): Promise<string> {
  if (!(await isSupported())) return "Su iPhone aggiungi prima Kippu alla schermata Home (Condividi → Aggiungi alla schermata Home), poi aprila da lì";
  if ((await Notification.requestPermission()) !== "granted") return "Le notifiche sono bloccate: riattivale dalle impostazioni del browser o del telefono";
  const postino = await navigator.serviceWorker.register("/sw.js");
  const token = await getToken(getMessaging(app), {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: postino,
  });
  await chiedi("/api/me/notifiche", "POST", { token, dettagli });
  ricorda(INDIRIZZO, token);   // serve per scollegarlo quando esci
  localStorage.removeItem(INCERTE);   // l'indirizzo adesso è di chi è dentro
  return "Notifiche attive su questo dispositivo";
}
