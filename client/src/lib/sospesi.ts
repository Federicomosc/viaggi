// Le modifiche non ancora arrivate al server, tenute sul telefono (IndexedDB): se chiudi l'app senza rete, alla prossima apertura ripartono.
// Una voce per persona e per viaggio. Se il telefono non lascia scrivere (es. navigazione privata) si va avanti come se non ci fosse.
import { del, get, keys, set } from "idb-keyval";
import type { Ripresa } from "./sincro.ts";

export type Sospeso = Ripresa & { versione: string };
const inizio = (uid: string) => `kippu-sospeso-${uid}-`;

export const tieni = (uid: string, id: string, s: Sospeso) => set(inizio(uid) + id, s).then(() => true, () => false);
export const riprendi = (uid: string, id: string) => get<Sospeso>(inizio(uid) + id).catch(() => undefined);
export const scorda = (uid: string, id: string) => del(inizio(uid) + id).catch(() => {});
export const viaggiSospesi = (uid: string) =>
  keys<string>().then((k) => k.filter((x) => x.startsWith(inizio(uid))).map((x) => x.slice(inizio(uid).length)), () => [] as string[]);
