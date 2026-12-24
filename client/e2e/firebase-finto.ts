// Al posto di src/lib/firebase.ts nelle prove della versione finale: un accesso finto, col pass che si può far scadere
type Utente = { uid: string; getIdToken(nuovo?: boolean): Promise<string> };
let ascolta: ((u: Utente | null) => void)[] = [];
const utente: Utente = {
  uid: localStorage.getItem("prova-chi") ?? "io",
  async getIdToken(nuovo) {
    if (nuovo && localStorage.getItem("prova-revocato")) throw Object.assign(new Error("finita"), { code: "auth/user-token-expired" });
    return `${utente.uid}|${nuovo ? "nuovo" : "vecchio"}`;
  },
};
export const auth = {
  currentUser: (localStorage.getItem("prova-uscito") ? null : utente) as Utente | null,
  onAuthStateChanged(f: (u: Utente | null) => void) {
    ascolta.push(f);
    queueMicrotask(() => f(auth.currentUser));
    return () => { ascolta = ascolta.filter((x) => x !== f); };
  },
  authStateReady: async () => {},
  async signOut() {
    localStorage.setItem("prova-uscito", "1");
    auth.currentUser = null;
    for (const f of ascolta) f(null);
  },
};
export const app = {}, utenteLocale = null;
export const esci = () => auth.signOut();
const niente = async () => {};
const dentro = async () => { localStorage.removeItem("prova-uscito"); auth.currentUser = utente; };
export const entra = dentro, entraConEmail = dentro, creaAccount = dentro, recuperaPassword = niente, erroreAccesso = () => "";
