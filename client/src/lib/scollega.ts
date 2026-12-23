// Uscendo, questo telefono non deve più ricevere le notifiche di chi c'era. Sta a parte: non serve la libreria di Firebase
import { chiedi } from "./api";

export const INDIRIZZO = "kippu-notifiche";
export async function scollegaNotifiche() {
  const token = localStorage.getItem(INDIRIZZO);
  if (token) await chiedi("/api/me/notifiche", "DELETE", { token }).catch(() => {});   // senza rete ci pensa la riga sotto: l'indirizzo non vale più
  const postino = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  await postino?.pushManager?.getSubscription().then((s) => s?.unsubscribe()).catch(() => {});
  localStorage.removeItem(INDIRIZZO);
}
