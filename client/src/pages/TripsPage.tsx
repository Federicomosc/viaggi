import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Profilo, Trip } from "../lib/types";
import Logo from "../components/Logo";
import Icona from "../components/Icona";
import ProssimoViaggio from "../components/ProssimoViaggio";
import CampiViaggio from "../components/CampiViaggio";
import { oggi, periodo, durata, giorni } from "../lib/date";
import { carica, invia, useModulo } from "../lib/api";
import Avatar from "../components/Avatar";
import "./TripsPage.css";

// profilo: null finché il server non ha risposto
function TripsPage({ profilo }: { profilo: Profilo | null }) {
  // Stato: la lista dei viaggi, all'inizio vuota
  const [trips, setTrips] = useState<Trip[]>([]);
  // Il modulo "nuovo viaggio" è aperto o chiuso?
  const [showForm, setShowForm] = useState(false);
  // code: la sigla della città, come sulle etichette dei bagagli
  const vuoto = { name: "", start: "", end: "", code: "" };
  const modulo = useModulo(vuoto);

  // useEffect con [] = "esegui questo UNA volta, appena il componente appare"
  useEffect(() => {
    carica("/api/trips").then(setTrips);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nuovoViaggio = await invia<Trip>("/api/trips", "POST", modulo.valori);
    if (!nuovoViaggio) return;
    setTrips([...trips, nuovoViaggio]);
    modulo.setValori(vuoto);
    setShowForm(false);                                 // chiudo il modulo
  }

  // Divido i viaggi in "da fare" e "già fatti".
  // Le date sono testi "AAAA-MM-GG": confrontarle come testo funziona,
  // perché l'ordine alfabetico coincide con l'ordine delle date.
  const today = oggi();
  const futuri = trips
    .filter((t) => t.end >= today)                      // non ancora finiti
    .sort((a, b) => a.start.localeCompare(b.start));    // il più vicino per primo
  const passati = trips
    .filter((t) => t.end < today)                       // già finiti
    .sort((a, b) => b.start.localeCompare(a.start));    // il più recente per primo

  // Il primo dei futuri va nel biglietto nero, gli altri in "Più avanti"
  const [prossimo, ...piuAvanti] = futuri;

  return (
    <main className="home">
      <header className="marchio">
        <Logo />
        <span className="marchio-nome">kippu</span>
        <button
          className="tondo"
          aria-label="Nuovo viaggio"
          aria-expanded={showForm}
          onClick={() => setShowForm(!showForm)}
        >
          <Icona nome="piu" size={22} />
        </button>
        <Link to="/account" className="foto-account" aria-label="Il tuo account">
          <Avatar nome={profilo?.nome ?? ""} size={36} />
        </Link>
      </header>

      {showForm && (
        <form className="trip-form modulo nuovo" onSubmit={handleSubmit}>
          <CampiViaggio modulo={modulo} />
          <button type="submit">Crea viaggio</button>
        </form>
      )}

      {profilo && <p className="saluto">Ciao {profilo.nome}</p>}
      <h1>I miei viaggi</h1>

      {trips.length === 0 && (
        <p className="nota">Nessun viaggio per ora. Tocca + per crearne uno.</p>
      )}

      {prossimo && <ProssimoViaggio trip={prossimo} />}

      {piuAvanti.length > 0 && (
        <>
          <h2 className="gruppo">Più avanti</h2>
          <ul className="lista">
            {piuAvanti.map((t) => <RigaViaggio key={t.id} trip={t} />)}
          </ul>
        </>
      )}

      {passati.length > 0 && (
        <>
          <h2 className="gruppo">Già fatti</h2>
          <ul className="lista">
            {passati.map((t) => <RigaViaggio key={t.id} trip={t} passato />)}
          </ul>
        </>
      )}
    </main>
  );
}

// Una riga della lista: nome, date e la freccetta a destra
function RigaViaggio({ trip, passato = false }: { trip: Trip; passato?: boolean }) {
  return (
    <li>
      <Link to={`/trips/${trip.id}`} className={passato ? "riga passato" : "riga"}>
        <span className="riga-testo">
          <span className="riga-nome">{trip.name}</span>
          <span className="riga-date">
            {periodo(trip.start, trip.end)}, {giorni(durata(trip.start, trip.end))}
          </span>
        </span>
        <Icona nome="avanti" size={18} />
      </Link>
    </li>
  );
}

export default TripsPage;