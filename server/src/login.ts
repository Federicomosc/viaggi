// =============================================================
//  LOGIN
//  Ogni richiesta a /api deve portare il "pass" di Firebase:
//    Authorization: Bearer <token>
//  Il client lo prende quando entri con Google (client/src/lib/firebase.ts).
//  Qui controllo che il pass sia vero e che l'email sia tra quelle
//  ammesse (ALLOWED_EMAILS nel file .env): così l'app la usate solo
//  tu e gli amici che hai scelto, anche se è raggiungibile dalla rete.
// =============================================================

import { initializeApp, applicationDefault, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { Request, Response, NextFunction } from "express";

// La chiave del progetto Firebase:
// - su Vercel non ci sono file, quindi il contenuto del JSON sta in FIREBASE_CHIAVE
// - sul Mac la legge dal file indicato in GOOGLE_APPLICATION_CREDENTIALS (vedi .env.example)
const chiave = process.env.FIREBASE_CHIAVE;
initializeApp({ credential: chiave ? cert(JSON.parse(chiave)) : applicationDefault() });

// "a@gmail.com, b@gmail.com" → ["a@gmail.com", "b@gmail.com"]
const ammessi = (process.env.ALLOWED_EMAILS ?? "")
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

if (ammessi.length === 0) {
  console.warn("ALLOWED_EMAILS è vuoto nel file .env: nessuno potrà entrare.");
}

export async function richiediLogin(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) {
    res.status(401).json({ error: "Entra con il tuo account per continuare" });
    return;
  }

  let utente;
  try {
    utente = await getAuth().verifyIdToken(token);
  } catch (err) {
    // Pass scaduto o falso → 401. Altri errori (chiave sbagliata, niente rete) → 500
    if ((err as { code?: string }).code?.startsWith("auth/")) {
      res.status(401).json({ error: "La sessione è scaduta: entra di nuovo" });
      return;
    }
    throw err;
  }

  // email_verified: con Google è sempre vera; impedisce di "prendere in prestito" un'email altrui
  const email = utente.email?.toLowerCase();
  if (!email || !utente.email_verified || !ammessi.includes(email)) {
    res.status(403).json({ error: `L'account ${utente.email ?? ""} non è tra quelli ammessi` });
    return;
  }

  // Chi è entrato: le rotte lo leggono da res.locals.utente (es. routes/me.ts)
  res.locals.utente = { uid: utente.uid, email, name: utente.name };
  next();
}
