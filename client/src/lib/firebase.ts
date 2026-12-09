// Il collegamento a Firebase, che si occupa del login con Google e delle notifiche.
// I valori stanno in client/.env.local (vedi .env.example).
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from "firebase/auth";
import { dimenticaAspetto } from "./aspetto";

export const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,   // per le notifiche
});

export const auth = getAuth(app);

export const entra = () => signInWithPopup(auth, new GoogleAuthProvider());
// All'uscita torna anche l'aspetto predefinito: chi entra dopo non vede i tuoi colori
export const esci = () => {
  dimenticaAspetto();
  return signOut(auth);
};
