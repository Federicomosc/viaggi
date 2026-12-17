// Il collegamento a Firebase, che si occupa del login (Google o email e password) e delle notifiche.
// I valori stanno in client/.env.local (vedi .env.example).
import { initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword, getAuth, GoogleAuthProvider, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile, type User,
} from "firebase/auth";
import { dimenticaAspetto } from "./aspetto";

export const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,   // per le notifiche
});

export const auth = getAuth(app);
auth.languageCode = "it";   // le mail di Firebase (es. "cambia la password") in italiano

// Solo in sviluppo: con VITE_LOGIN_LOCALE=<il tuo uid> in client/.env.local entri senza Google
// (il server deve avere lo stesso uid in LOGIN_LOCALE). Online non vale: lì DEV è false.
const uidLocale = import.meta.env.DEV ? import.meta.env.VITE_LOGIN_LOCALE : undefined;
export const utenteLocale = uidLocale ? ({ uid: uidLocale } as User) : null;
// Chi sei: l'utente di Firebase, o quello finto in locale
export const chiSono = () => auth.currentUser ?? utenteLocale;

export const entra = () => signInWithPopup(auth, new GoogleAuthProvider());

// Con email e password, l'account interno di Kippu (lo custodisce Firebase, come quello Google)
export const entraConEmail = (email: string, password: string) => signInWithEmailAndPassword(auth, email.trim(), password);

// Un account nuovo: Firebase lo crea e ti fa già entrare; poi gli do il tuo nome
export async function creaAccount(nome: string, email: string, password: string) {
  const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
  await updateProfile(user, { displayName: nome.trim() });
}

// "Password dimenticata?": Firebase manda una mail con il link per sceglierne una nuova
export const recuperaPassword = (email: string) => sendPasswordResetEmail(auth, email.trim());

// Il messaggio da mostrare per un errore di Firebase (il codice è tipo "auth/wrong-password")
export function erroreAccesso(err: unknown): string {
  const codice = (err as { code?: string }).code ?? "";
  if (["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found"].includes(codice)) return "Email o password sbagliate.";
  if (codice === "auth/email-already-in-use") return "Esiste già un account con questa email: entra, oppure usa Password dimenticata.";
  if (codice === "auth/weak-password") return "La password deve avere almeno 6 caratteri.";
  if (codice === "auth/invalid-email" || codice === "auth/missing-email") return "Controlla l'email: non sembra scritta bene.";
  if (codice === "auth/missing-password") return "Scrivi la password.";
  if (codice === "auth/too-many-requests") return "Troppi tentativi: riprova tra qualche minuto.";
  if (codice === "auth/network-request-failed") return "Non c'è connessione: riprova.";
  if (codice === "auth/operation-not-allowed") return "L'accesso con email non è ancora attivo.";
  return "Non sono riuscito a farti entrare. Riprova.";
}
// All'uscita torna anche l'aspetto predefinito, e si svuota l'archivio dei dati salvati per quando non c'è rete
// (public/sw.js): chi entra dopo non vede i tuoi colori né i tuoi viaggi
export const esci = async () => {
  dimenticaAspetto();
  await globalThis.caches?.delete("kippu-dati");   // caches manca se la pagina non è https (es. dal telefono in sviluppo)
  return signOut(auth);
};
