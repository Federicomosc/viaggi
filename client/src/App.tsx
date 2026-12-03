import { useEffect, useState } from "react";
import "./App.css";

// La "forma" di un viaggio: deve corrispondere a quella del server
type Trip = { id: number; name: string; start: string; end: string };

function App() {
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
              {trip.name}: dal {trip.start} al {trip.end}
              <button onClick={() => handleDelete(trip.id)}>Elimina</button>
            </li>
          ))}
        </ul>
        {/* lista degli input */}
      <form className="trip-form" onSubmit={handleSubmit}>
        <label> name 
          <input 
            value={nome}                             
            onChange={(e) => setNome(e.target.value)}/>
        </label>
        <label> start date
          <input 
            type="date"
            value={start}                             
            onChange={(e) => setStart(e.target.value)}/>
        </label>
        <label> end date
          <input 
            type="date"
            value={end}                             
            onChange={(e) => setEnd(e.target.value)}/>
        </label>
        <button type="submit">Aggiungi</button>
      </form>

    </main>
  );
}

export default App;