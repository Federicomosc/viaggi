// Le notifiche: permesso del telefono, indirizzo da Firebase, consegna al server.
import { getMessaging, getToken, isSupported } from "firebase/messaging";
import { app } from "./firebase";
import { invia } from "./api";

// Si possono ricevere notifiche qui? Su iPhone solo se Kippu è sulla schermata Home.
export const notificheSupportate = isSupported;

// Chiede il permesso, registra il postino (public/sw.js), prende da Firebase l'indirizzo
// di questo telefono e lo dà al server, che manda subito una notifica di prova.
export async function attivaNotifiche(): Promise<"attive" | "negate" | "errore"> {
  if ((await Notification.requestPermission()) !== "granted") return "negate";
  const postino = await navigator.serviceWorker.register("/sw.js");
  const token = await getToken(getMessaging(app), {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration: postino,
  });
  return (await invia("/api/me/notifiche", "POST", { token })) ? "attive" : "errore";
}
