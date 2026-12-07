// La pagina che vedi se non sei entrato: logo e bottone "Entra con Google".
import { useState } from "react";
import Logo from "../components/Logo";
import { entra } from "../lib/firebase";
import "./LoginPage.css";

function LoginPage() {
  const [errore, setErrore] = useState("");

  async function handleClick() {
    setErrore("");
    try {
      await entra();   // se va bene, App se ne accorge da sola e mostra i viaggi
    } catch (err) {
      // Chiudere la finestra di Google non è un errore da mostrare
      if ((err as { code?: string }).code !== "auth/popup-closed-by-user") {
        setErrore("Non sono riuscito a farti entrare. Riprova.");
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
      <button className="login-bottone" onClick={handleClick}>
        Entra con Google
      </button>
      {errore && <p className="login-errore">{errore}</p>}
    </main>
  );
}

export default LoginPage;
