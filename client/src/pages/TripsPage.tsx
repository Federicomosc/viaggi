import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Trip } from "../types";

function TripsPage() {
  // Stato: la lista dei viaggi, all'inizio vuota
  const [trips, setTrips] = useState<Trip[]>([]);
  const [nome, setNome] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  // useEffect con [] = "esegui questo UNA volta, appena il componente appare"
  useEffect(() => {
    fetch("/api/trips")                     // chiedo i viaggi al server
      .then((res) => res.json())            // trasformo la risposta in dati JS
      .then((data: Trip[]) => setTrips(data)); // li salvo nello stato → React ridisegna
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();                                 // niente ricaricamento

    const res = await fetch("/api/trips", {             // invio al server
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nome, start, end }),
    });

    if (!res.ok) {                                      // il server ha detto di no (es. 400)
      const err = await res.json();                     // { error: "..." }
      alert(err.error);                                 // mostro il motivo
      return;                                           // mi fermo: non aggiungo niente alla lista
    }

    const nuovoViaggio: Trip = await res.json();        // il server mi rimanda il viaggio con l'id
    setTrips([...trips, nuovoViaggio]);                 // lo aggiungo alla lista → React ridisegna

    setNome("");                                        // svuoto il modulo
    setStart("");
    setEnd("");
  }
  async function handleDelete(id: number) {
    await fetch(`/api/trips/${id}`, { method: "DELETE" });  // dico al server di eliminarlo
    setTrips(trips.filter((t) => t.id !== id));             // lo tolgo anche dallo schermo
  }

  return (
    <main>
      <h1>I miei viaggi</h1>
        <ul>
          {trips.map((trip) => (
            <li key={trip.id}>
            <Link to={`/trips/${trip.id}`}>{trip.name}</Link>: dal {trip.start} al {trip.end}
            <button onClick={() => handleDelete(trip.id)}>Elimina</button>
            </li>
          ))}
        </ul>
        {/* lista degli input */}
      <form className="trip-form" onSubmit={handleSubmit}>
        <label>
          Nome
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            required />
        </label>
        <label>
          Data inizio
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required />
        </label>
        <label>
          Data fine
          <input
            type="date"
            min={start}                              // il calendario non fa scegliere giorni prima dell'inizio
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required />
        </label>
        <button type="submit">Aggiungi</button>
      </form>

    </main>
  );
}

export default TripsPage;