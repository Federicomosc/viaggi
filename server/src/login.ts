// =============================================================
//  LOGIN
//  Ogni richiesta a /api deve portare il "pass" di Firebase:
//    Authorization: Bearer <token>
//  Il client lo prende quando entri con Google (client/src/lib/firebase.ts).
//  Qui controllo solo che il pass sia vero: Kippu è aperta a tutti
//  (come un'app dell'App Store). Chi vede cosa lo decide viaggio.ts:
//  ognuno vede solo i viaggi in cui è.
// =============================================================

import { initializeApp, applicationDefault, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import type { Request, Response, NextFunction } from "express";
import { guasto } from "./guasto";

// La chiave del progetto Firebase:
// - su Vercel non ci sono file, quindi il contenuto del JSON sta in FIREBASE_CHIAVE
// - sul Mac la legge dal file indicato in GOOGLE_APPLICATION_CREDENTIALS (vedi .env.example)
const chiave = process.env.FIREBASE_CHIAVE;
initializeApp({ credential: chiave ? cert(JSON.parse(chiave)) : applicationDefault() });

// Solo sul Mac: con LOGIN_LOCALE=<il tuo uid> in server/.env entri come te senza Google.
// Su Vercel mai (lì VERCEL c'è sempre): altrimenti chiunque entrerebbe come te.
const uidLocale = !process.env.VERCEL && process.env.LOGIN_LOCALE;
let utenteLocale: ReturnType<ReturnType<typeof getAuth>["getUser"]> | undefined;   // chiesto a Firebase una volta sola

// Per controllare il pass servono le chiavi pubbliche di Google. Se non si scaricano, firebase-admin usa lo stesso codice
// di un pass falso: si distinguono solo dal messaggio (login.test.ts lo prova con la libreria vera)
export const googleNonRisponde = (err: unknown) =>
  (err as { code?: string }).code === "auth/argument-error" && /Error while making request|Error fetching public keys|timeout|timed out/i.test((err as Error).message);

export async function richiediLogin(req: Request, res: Response, next: NextFunction) {
  // Solo per richieste dal Mac stesso: il server ascolta anche sul Wi-Fi, e chi sta lì non deve entrare come te
  if (uidLocale && ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "")) {
    const u = await (utenteLocale ??= getAuth().getUser(uidLocale));   // nome, email e foto veri, così il profilo non cambia
    res.locals.utente = { uid: u.uid, email: u.email!.toLowerCase(), name: u.displayName, foto: u.photoURL ?? null };
    next();
    return;
  }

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
    // Pass scaduto o falso → 401. Altri errori (chiave sbagliata) → 500
    if (googleNonRisponde(err)) {
      console.error("Chiavi di Google:", guasto(err));
      res.status(503).json({ error: "Non riesco a controllare il tuo accesso: riprova tra poco." });
      return;
    }
    if ((err as { code?: string }).code?.startsWith("auth/")) {
      res.status(401).json({ error: "La sessione è scaduta: entra di nuovo" });
      return;
    }
    throw err;
  }

  // Il profilo ha bisogno di un'email (con Google c'è sempre)
  const email = utente.email?.toLowerCase();
  if (!email) {
    res.status(401).json({ error: "Serve un account con un'email" });
    return;
  }

  // Chi è entrato: le rotte lo leggono da res.locals.utente (es. routes/me.ts).
  // picture = la foto di Google, che gli altri del viaggio vedono accanto al tuo nome
  res.locals.utente = { uid: utente.uid, email, name: utente.name, foto: utente.picture ?? null };
  next();
}
