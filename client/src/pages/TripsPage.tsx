import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Trip } from "../types";
import Logo from "../components/Logo";
import ProssimoViaggio from "../components/ProssimoViaggio";
import { oggi, periodo, durata, giorni } from "../date";
import "./TripsPage.css";

function TripsPage() {
  // Stato: la lista dei viaggi, all'inizio vuota
  const [trips, setTrips] = useState<Trip[]>([]);
  // Il modulo "nuovo viaggio" è aperto o chiuso?
  const [showForm, setShowForm] = useState(false);
  const [nome, setNome] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  // useEffect con [] = "esegui questo UNA volta, appena il componente appare"
  useEffect(() => {
    fetch("/api/trips")
      .then((res) => res.json())
      .then((data: Trip[]) => setTrips(data));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch("/api/trips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nome, start, end }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuovoViaggio: Trip = await res.json();
    setTrips([...trips, nuovoViaggio]);

    setNome("");
    setStart("");
    setEnd("");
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
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M9 2 V16 M2 9 H16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </button>
      </header>

      {showForm && (
        <form className="trip-form nuovo" onSubmit={handleSubmit}>
          <label>
            Dove vai?
            <input value={nome} onChange={(e) => setNome(e.target.value)} required />
          </label>
          <label>
            Partenza
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label>
            Ritorno
            <input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} required />
          </label>
          <button type="submit">Crea viaggio</button>
        </form>
      )}

      <h1>I miei viaggi</h1>

      {trips.length === 0 && (
        <p className="vuoto">Nessun viaggio per ora. Tocca + per crearne uno.</p>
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
        <svg width="10" height="16" viewBox="0 0 10 16" aria-hidden="true">
          <path d="M2 2 L8 8 L2 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </Link>
    </li>
  );
}

export default TripsPage;