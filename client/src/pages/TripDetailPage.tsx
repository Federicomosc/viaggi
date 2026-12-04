import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { Trip } from "../types";
import Activities from "../components/Activities";
import Checklist from "../components/Checklist";
import Bookings from "../components/Booking";

function TripDetailPage() {
  const { id } = useParams();
  const [trip, setTrip] = useState<Trip | null>(null);

  // Modalità modifica: false = guardo, true = modifico
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${id}`)
      .then((res) => res.json())
      .then((data: Trip) => setTrip(data));
  }, [id]);

  // Entro in modifica: riempio il modulo con i dati attuali
  function startEditing() {
    if (!trip) return;
    setName(trip.name);
    setStart(trip.start);
    setEnd(trip.end);
    setEditing(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, start, end }),
    });

    if (!res.ok) {                        // il server ha detto di no
      const err = await res.json();
      alert(err.error);
      return;
    }

    const updated: Trip = await res.json();
    setTrip(updated);                     // mostro i dati nuovi
    setEditing(false);                    // torno in modalità "guardo"
  }

  if (!trip) return <p>Caricamento...</p>;

  return (
    <main>
      <Link to="/">← Tutti i viaggi</Link>

      {editing ? (
        <form className="trip-form" onSubmit={handleSave}>
          <label>
            Nome
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Data inizio
            <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label>
            Data fine
            <input type="date" value={end} onChange={(e) => setEnd(e.target.value)} required />
          </label>
          <button type="submit">Salva</button>
          <button type="button" onClick={() => setEditing(false)}>Annulla</button>
        </form>
      ) : (
        <>
          <h1>{trip.name}</h1>
          <p>Dal {trip.start} al {trip.end}</p>
          <button onClick={startEditing}>Modifica</button>
        </>
      )}
      <Bookings trip={trip} />   
      <Activities trip={trip} />
      <Checklist trip={trip} />
    </main>
  );
}

export default TripDetailPage;