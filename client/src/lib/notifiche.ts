// Le notifiche: permesso del telefono, indirizzo da Firebase, consegna al server.
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { app } from "./firebase";
import { chiedi } from "./api";

// Chiede il permesso, registra il postino (public/sw.js), prende da Firebase l'indirizzo
// di questo telefono e lo dà al server, che manda subito una notifica di prova.
export async function attivaNotifiche(): Promise<string> {
  if (!(await isSupported())) return "Su iPhone aggiungi prima Kippu alla schermata Home (Condividi → Aggiungi alla schermata Home), poi aprila da lì";
  if ((await Notification.requestPermission()) !== "granted") return "Le notifiche sono bloccate: riattivale dalle impostazioni del browser o del telefono";
  const postino = await navigator.serviceWorker.register("/sw.js");
  const token = await getToken(getMessaging(app), {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: postino,
  });
  await chiedi("/api/me/notifiche", "POST", { token });
  return "Notifiche attive su questo dispositivo";
}
