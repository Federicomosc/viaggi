// Al posto di src/lib/firebase.ts nelle prove della versione finale: un accesso finto, col pass che si può far scadere
type Utente = { uid: string; getIdToken(nuovo?: boolean): Promise<string> };
let ascolta: ((u: Utente | null) => void)[] = [];
const utente: Utente = {
  uid: "io",
  async getIdToken(nuovo) {
    if (nuovo && localStorage.getItem("prova-revocato")) throw Object.assign(new Error("finita"), { code: "auth/user-token-expired" });
    return nuovo ? "nuovo" : "vecchio";
  },
};
export const auth = {
  currentUser: (localStorage.getItem("prova-uscito") ? null : utente) as Utente | null,
  onAuthStateChanged(f: (u: Utente | null) => void) {
    ascolta.push(f);
    queueMicrotask(() => f(auth.currentUser));
    return () => { ascolta = ascolta.filter((x) => x !== f); };
  },
  async signOut() {
    localStorage.setItem("prova-uscito", "1");
    auth.currentUser = null;
    for (const f of ascolta) f(null);
  },
};
export const app = {}, utenteLocale = null;
export const esci = async () => { await caches.delete("kippu-dati"); return auth.signOut(); };
const niente = async () => {};
export const entra = niente, entraConEmail = niente, creaAccount = niente, recuperaPassword = niente, erroreAccesso = () => "";
