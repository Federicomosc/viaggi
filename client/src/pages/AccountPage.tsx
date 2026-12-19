// La pagina Account: chi sei (foto, nome, numeri dei viaggi), il profilo e l'aspetto dell'app.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Profilo, Trip } from "../lib/types";
import Avatar from "../components/Avatar";
import Icona from "../components/Icona";
import { carica, useFallisce, invia, useModulo, elimina, PERCHE_FUORI } from "../lib/api";
import { oggi } from "../lib/date";
import { statistiche, testoStatistiche } from "../lib/statistiche";
import { ACCENTI, TEMI, applicaAspetto, type Aspetto } from "../lib/aspetto";
import { esci } from "../lib/firebase";
import { attivaNotifiche, notificheSupportate } from "../lib/notifiche";
import { Apre } from "../components/Scende";
import "./AccountPage.css";

type Props = {
  profilo: Profilo;
  onCambia: (p: Profilo) => void;   // App aggiorna il profilo e riapplica l'aspetto
};

function AccountPage({ profilo, onCambia }: Props) {
  const [trips, setTrips] = useState<Trip[]>([]);
  // Le notifiche su questo telefono. "spente" = c'è il bottone per attivarle
  const [notifiche, setNotifiche] = useState<"spente" | "attendo" | "attive" | "negate" | "errore" | "no">("spente");
  useEffect(() => {
    notificheSupportate().then((si) => {
      if (!si) setNotifiche("no");
      else if (Notification.permission === "denied") setNotifiche("negate");
    });
  }, []);
  async function attiva() {
    setNotifiche("attendo");
    setNotifiche(await attivaNotifiche().catch((e) => { console.error(e); return "errore" as const; }));
  }
  const fallisce = useFallisce();
  useEffect(() => {
    carica("/api/trips").then(setTrips).catch(fallisce);
  }, [fallisce]);

  // Eliminare l'account: prima si apre la spiegazione, poi "Elimina per sempre"
  const [chiedeConferma, setChiedeConferma] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  async function eliminaAccount() {
    setEliminando(true);
    if (await elimina("/api/me", "Non sono riuscito a eliminare l'account. Riprova.")) {
      sessionStorage.setItem(PERCHE_FUORI, "Il tuo account è stato eliminato. Grazie per aver viaggiato con Kippu.");
      await esci();
    } else {
      setEliminando(false);
    }
  }

  const modulo = useModulo({ nome: profilo.nome, cognome: profilo.cognome, parto_da: profilo.parto_da });
  const [salvato, setSalvato] = useState(false);

  // L'ultima versione del profilo, anche se il server non ha ancora risposto:
  // con due tocchi veloci (Blu, poi Scuro) il secondo parte dal primo, non dal profilo vecchio.
  const ultimo = useRef(profilo);
  const richieste = useRef(0);   // conta i salvataggi: vale solo la risposta all'ultimo

  // Manda il profilo intero al server. Se dice di no, api.ts mostra il motivo e restituisce null.
  async function salva(cambio: Partial<Profilo>) {
    const prima = ultimo.current;
    ultimo.current = { ...prima, ...cambio };
    const numero = ++richieste.current;

    const risposta = await invia<Profilo>("/api/me", "PUT", ultimo.current);
    if (numero !== richieste.current) return risposta;   // è già partito un salvataggio più nuovo
    if (risposta) {
      ultimo.current = risposta;
      onCambia(risposta);
    } else {
      ultimo.current = prima;      // il server ha detto di no: torna com'era
      applicaAspetto(prima);
    }
    return risposta;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (await salva(modulo.valori)) setSalvato(true);
  }

  // Un tocco su colore o tema: si vede subito, poi si salva
  function scegli(cambio: Partial<Aspetto>) {
    applicaAspetto({ ...ultimo.current, ...cambio });
    salva(cambio);
  }

  return (
    <main className="account">
      <header className="account-barra">
        <Link to="/" className="indietro">
          <Icona nome="indietro" size={22} />
          Viaggi
        </Link>
      </header>

      <section className="account-chi">
        <Avatar nome={profilo.nome} size={72} />
        <h1>{profilo.nome} {profilo.cognome}</h1>
        <p className="nota">{profilo.email}</p>
        <p className="account-numeri">{testoStatistiche(statistiche(trips, oggi()))}</p>
      </section>

      <section className="sezione">
        <h2>Profilo</h2>
        <form className="trip-form" onSubmit={handleSubmit} onChange={() => setSalvato(false)}>
          <label>
            Nome
            <input {...modulo.campo("nome")} required maxLength={40} autoComplete="given-name" />
          </label>
          <label>
            Cognome
            <input {...modulo.campo("cognome")} maxLength={40} autoComplete="family-name" />
          </label>
          <label>
            Parto da
            <input {...modulo.campo("parto_da")} maxLength={40} placeholder="Milano · MXP" />
          </label>
          <button type="submit">{salvato ? "Salvato ✓" : "Salva"}</button>
        </form>
      </section>

      <section className="sezione">
        <h2>Aspetto</h2>

        <h3 className="account-titoletto">Colore</h3>
        <div className="scelte">
          {ACCENTI.map((a) => (
            <button key={a.valore} type="button" className="scelta-colore" data-accento={a.valore}
              aria-label={a.etichetta} aria-pressed={profilo.accento === a.valore}
              onClick={() => scegli({ accento: a.valore })} />
          ))}
        </div>

        <h3 className="account-titoletto">Tema</h3>
        <div className="scelte">
          {TEMI.map((t) => (
            <button key={t.valore} type="button" className="filtro" aria-pressed={profilo.tema === t.valore}
              onClick={() => scegli({ tema: t.valore })}>
              {t.etichetta}
            </button>
          ))}
        </div>

      </section>

      <section className="sezione">
        <h2>Notifiche</h2>
        {notifiche === "no" && <p className="nota">Su iPhone le notifiche arrivano solo se aggiungi Kippu alla schermata Home: in Safari tocca Condividi → Aggiungi alla schermata Home, poi apri Kippu da lì.</p>}
        {notifiche === "negate" && <p className="nota">Le notifiche sono bloccate: riattivale dalle impostazioni del browser o del telefono.</p>}
        {notifiche === "attive" && <p className="nota">Attive su questo dispositivo: ti è appena arrivata una notifica di prova.</p>}
        {notifiche === "errore" && <p className="nota">Non sono riuscito ad attivarle. Riprova tra poco.</p>}
        {(notifiche === "spente" || notifiche === "errore" || notifiche === "attendo") && (
          <button type="button" className="filtro" disabled={notifiche === "attendo"} onClick={attiva}>
            {notifiche === "attendo" ? "Attivo..." : "Attiva notifiche"}
          </button>
        )}
      </section>

      <section className="sezione">
        <button type="button" className="account-esci" onClick={esci}>Esci</button>
        <button type="button" className="account-elimina" aria-expanded={chiedeConferma} onClick={() => setChiedeConferma(!chiedeConferma)}>
          Elimina il mio account
        </button>
        <Apre aperta={chiedeConferma}>
          <div className="account-conferma">
            <p><b>Non si può tornare indietro.</b></p>
            <ul>
              <li>Esci da tutti i viaggi. Quelli che hai creato passano a chi c'è con te; se ci sei solo tu, si eliminano.</li>
              <li>Spariscono nome, email, foto e le notifiche sui tuoi telefoni.</li>
              <li>Nelle spese già divise resti come "Utente eliminato", così i conti degli altri tornano.</li>
            </ul>
            <button type="button" className="account-elimina-si" disabled={eliminando} onClick={eliminaAccount}>
              {eliminando ? "Elimino…" : "Elimina per sempre"}
            </button>
            <button type="button" className="account-annulla" onClick={() => setChiedeConferma(false)}>Annulla</button>
          </div>
        </Apre>
      </section>
    </main>
  );
}

// Al posto della pagina, finché il profilo non c'è: mai una pagina vuota senza via d'uscita
export function ProfiloMancante({ inArrivo }: { inArrivo: boolean }) {
  return (
    <main className="account">
      <header className="account-barra">
        <Link to="/" className="indietro">
          <Icona nome="indietro" size={22} />
          Viaggi
        </Link>
      </header>
      <p className="nota account-mancante">
        {inArrivo ? "Carico il tuo profilo…" : "Non riesco a caricare il tuo profilo: il server non risponde. Riprova tra poco."}
      </p>
    </main>
  );
}

export default AccountPage;
