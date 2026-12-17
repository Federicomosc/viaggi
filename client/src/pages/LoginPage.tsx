// La pagina che vedi se non sei entrato: con email e password, oppure con Google.
// Tre modi: entra, crea un account nuovo, password dimenticata.
import { useEffect, useState } from "react";
import Logo from "../components/Logo";
import { creaAccount, entra, entraConEmail, erroreAccesso, recuperaPassword } from "../lib/firebase";
import { carica, invia, PERCHE_FUORI } from "../lib/api";
import type { Profilo } from "../lib/types";
import "./LoginPage.css";

type Modo = "entra" | "crea" | "recupera";

const TITOLI: Record<Modo, string> = { entra: "Entra", crea: "Crea un account", recupera: "Password dimenticata" };

function LoginPage() {
  const [modo, setModo] = useState<Modo>("entra");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errore, setErrore] = useState("");
  // es. "Ti ho mandato una mail", o perché sei stato fatto uscire ("La sessione è scaduta: entra di nuovo", lib/api.ts)
  const [avviso, setAvviso] = useState(() => sessionStorage.getItem(PERCHE_FUORI) ?? "");
  useEffect(() => sessionStorage.removeItem(PERCHE_FUORI), []);   // detto una volta: ricaricando non torna
  const [attendi, setAttendi] = useState(false);

  function cambiaModo(m: Modo) {
    setModo(m);
    setErrore("");
    setAvviso("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrore("");
    setAvviso("");
    setAttendi(true);
    try {
      if (modo === "entra") {
        await entraConEmail(email, password);   // se va bene, App se ne accorge da sola e mostra i viaggi
      } else if (modo === "crea") {
        await creaAccount(nome, email, password);
        await salvaNome(nome);
      } else {
        await recuperaPassword(email);
        setAvviso(`Ti ho mandato una mail a ${email.trim()} per scegliere una nuova password. Guarda anche nella posta indesiderata.`);
      }
    } catch (err) {
      setErrore(erroreAccesso(err));
    } finally {
      setAttendi(false);
    }
  }

  async function handleGoogle() {
    setErrore("");
    try {
      await entra();
    } catch (err) {
      // Chiudere la finestra di Google non è un errore da mostrare
      if ((err as { code?: string }).code !== "auth/popup-closed-by-user") {
        setErrore("Non sono riuscito a farti entrare con Google. Riprova.");
      }
    }
  }

  return (
    <main className="login">
      <header className="marchio">
        <Logo size={40} />
        <span className="marchio-nome">kippu</span>
      </header>
      <p className="nota">I tuoi viaggi, in un posto solo.</p>

      <form className="trip-form login-modulo" onSubmit={handleSubmit}>
        <h1>{TITOLI[modo]}</h1>
        {modo === "recupera" && <p className="nota">Scrivi la tua email: ti mando un link per sceglierne una nuova.</p>}

        {modo === "crea" && (
          <label>
            Come ti chiami?
            <input value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" maxLength={40} required />
          </label>
        )}
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </label>
        {modo !== "recupera" && (
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={modo === "crea" ? "new-password" : "current-password"}
              minLength={modo === "crea" ? 6 : undefined}
              required
            />
            {modo === "crea" && <span className="login-aiuto">Almeno 6 caratteri</span>}
          </label>
        )}

        {errore && <p className="login-errore" role="alert">{errore}</p>}
        {avviso && <p className="login-avviso" role="status">{avviso}</p>}

        <button type="submit" disabled={attendi}>
          {attendi ? "Un attimo…" : modo === "entra" ? "Entra" : modo === "crea" ? "Crea account" : "Mandami la mail"}
        </button>

        {/* I collegamenti per passare da un modo all'altro */}
        {modo === "entra" && (
          <>
            <button type="button" className="login-link" onClick={() => cambiaModo("recupera")}>Password dimenticata?</button>
            <p className="login-cambia">
              Non hai un account? <button type="button" className="login-link" onClick={() => cambiaModo("crea")}>Creane uno</button>
            </p>
          </>
        )}
        {modo !== "entra" && (
          <p className="login-cambia">
            {modo === "crea" ? "Hai già un account? " : ""}
            <button type="button" className="login-link" onClick={() => cambiaModo("entra")}>
              {modo === "crea" ? "Entra" : "‹ Torna ad Entra"}
            </button>
          </p>
        )}
      </form>

      <p className="login-oppure"><span>oppure</span></p>
      <button className="login-bottone" onClick={handleGoogle}>
        Entra con Google
      </button>
    </main>
  );
}

// Appena creato l'account, l'app ha già chiesto il profilo al server, prima che il nome ci fosse
// (avrebbe preso il nome dall'email). Lo salvo io, poi ricarico: così la Home dice "Ciao Mario".
async function salvaNome(nomeScritto: string) {
  const profilo: Profilo = await carica("/api/me");   // c'è sempre: GET /api/me lo crea se manca
  const [primo, ...resto] = nomeScritto.trim().split(/\s+/);
  await invia("/api/me", "PUT", { ...profilo, nome: primo, cognome: resto.join(" ") });
  window.location.reload();
}

export default LoginPage;
