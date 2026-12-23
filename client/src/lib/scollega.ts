// Uscendo, questo telefono non deve più ricevere le notifiche di chi c'era. Sta a parte: non serve la libreria di Firebase
import { chiedi } from "./api";
import { ricorda } from "./ricorda";

export const INDIRIZZO = "kippu-notifiche";
// Non si è riusciti a spegnerle né di qua né di là: potrebbero ancora arrivare. Si ricorda solo questo, senza dire di chi erano
export const INCERTE = "kippu-notifiche-incerte";
// Uscire non deve aspettare una rete che non risponde
export const entro = <T>(p: Promise<T>, senno: T, ms = 5_000) => Promise.race([p.catch(() => senno), new Promise<T>((ok) => setTimeout(() => ok(senno), ms))]);

// true = questo dispositivo non è più iscritto, o non lo è mai stato
const spegniQui = () => entro((async () => {
  const postino = await navigator.serviceWorker?.getRegistration(), iscrizione = await postino?.pushManager?.getSubscription();
  return !iscrizione || (await iscrizione.unsubscribe()) || !(await postino!.pushManager.getSubscription());
})(), false);
function segna(spente: boolean) {
  if (spente) for (const k of [INDIRIZZO, INCERTE]) localStorage.removeItem(k);
  else ricorda(INCERTE, "1");
  return spente;
}
// Senza passare dal server: chi c'era non è più dentro
export const spegniDaFuori = async () => segna(await spegniQui());

// Basta una delle due: il server che non manda più a questo indirizzo, o il telefono che non riceve più.
// `gia`: il server l'ha già fatto per conto suo (esci da tutti i dispositivi, account eliminato)
export async function scollegaNotifiche(gia = false) {
  const token = localStorage.getItem(INDIRIZZO);
  const [server, telefono] = await Promise.all([gia || (!!token && entro(chiedi("/api/me/notifiche", "DELETE", { token }).then(() => true), false)), spegniQui()]);
  segna(server || telefono);
  return { server, telefono };
}
