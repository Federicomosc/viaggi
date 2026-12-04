import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import type { Trip } from "../types";

function TripDetailPage() {
  const { id } = useParams();                          // da "/trips/3" → id = "3"
  const [trip, setTrip] = useState<Trip | null>(null); // null = "non ancora caricato"

  useEffect(() => {
    fetch(`/api/trips/${id}`)
      .then((res) => res.json())
      .then((data: Trip) => setTrip(data));
  }, [id]);                                            // ricarica se cambia l'id

  if (!trip) return <p>Caricamento...</p>;             // finché aspetto il server

  return (
    <main>
      <Link to="/">← Tutti i viaggi</Link>
      <h1>{trip.name}</h1>
      <p>Dal {trip.start} al {trip.end}</p>
    </main>
  );
}

export default TripDetailPage;