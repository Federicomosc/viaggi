// Il collegamento a Firebase, che si occupa del login con Google e delle notifiche.
// I valori stanno in client/.env.local (vedi .env.example).
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, type User } from "firebase/auth";
import { dimenticaAspetto } from "./aspetto";

export const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,   // per le notifiche
});

export const auth = getAuth(app);

// Solo in sviluppo: con VITE_LOGIN_LOCALE=<il tuo uid> in client/.env.local entri senza Google
// (il server deve avere lo stesso uid in LOGIN_LOCALE). Online non vale: lì DEV è false.
const uidLocale = import.meta.env.DEV ? import.meta.env.VITE_LOGIN_LOCALE : undefined;
export const utenteLocale = uidLocale ? ({ uid: uidLocale } as User) : null;
// Chi sei: l'utente di Firebase, o quello finto in locale
export const chiSono = () => auth.currentUser ?? utenteLocale;

export const entra = () => signInWithPopup(auth, new GoogleAuthProvider());
// All'uscita torna anche l'aspetto predefinito: chi entra dopo non vede i tuoi colori
export const esci = () => {
  dimenticaAspetto();
  return signOut(auth);
};
