import { useEffect, useState } from "react";

// La "forma" di un viaggio: deve corrispondere a quella del server
type Trip = { id: number; name: string; start: string; end: string };

function App() {
  // Stato: la lista dei viaggi, all'inizio vuota
  const [trips, setTrips] = useState<Trip[]>([]);

  // useEffect con [] = "esegui questo UNA volta, appena il componente appare"
  useEffect(() => {
    fetch("/api/trips")                     // chiedo i viaggi al server
      .then((res) => res.json())            // trasformo la risposta in dati JS
      .then((data: Trip[]) => setTrips(data)); // li salvo nello stato → React ridisegna
  }, []);

  return (
    <main>
      <h1>I miei viaggi</h1>
      <ul>
        {/* .map trasforma ogni viaggio in un elemento <li> */}
        {trips.map((trip) => (
          <li key={trip.id}>
            {trip.name}: dal {trip.start} al {trip.end}
          </li>
        ))}
      </ul>
    </main>
  );
}

export default App;