import { useEffect, useState } from "react";
import type { Booking, BookingType, Trip } from "../types";
import { useOutletContext } from "react-router";

// Dizionario: dal tipo salvato ("hotel") al testo da mostrare ("🏨 Hotel")
const LABELS: Record<BookingType, string> = {
  volo: "✈️ Volo",
  hotel: "🏨 Hotel",
  treno: "🚆 Treno",
  altro: "📌 Altro",
};

function Bookings() {
  const trip = useOutletContext<Trip>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [type, setType] = useState<BookingType>("volo");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(trip.start);
  const [code, setCode] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/bookings`)
      .then((res) => res.json())
      .then((data: Booking[]) => setBookings(data));
  }, [trip.id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, title, date, code }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: Booking = await res.json();
    // aggiungo e riordino per data
    const lista = [...bookings, nuova].sort((a, b) => a.date.localeCompare(b.date));
    setBookings(lista);

    setTitle("");
    setCode("");
  }

  async function handleDelete(id: number) {
    await fetch(`/api/bookings/${id}`, { method: "DELETE" });
    setBookings(bookings.filter((b) => b.id !== id));
  }

  return (
    <section>
      <h2>Prenotazioni</h2>

      {bookings.length === 0 && <p>Nessuna prenotazione.</p>}

      <ul>
        {bookings.map((b) => (
          <li key={b.id}>
            <strong>{LABELS[b.type]}</strong> · {b.date} · {b.title}
            {b.code && ` — Codice: ${b.code}`}
            <button onClick={() => handleDelete(b.id)}>Elimina</button>
          </li>
        ))}
      </ul>

      <form className="trip-form" onSubmit={handleAdd}>
        <label>
          Tipo
          <select value={type} onChange={(e) => setType(e.target.value as BookingType)}>
            <option value="volo">✈️ Volo</option>
            <option value="hotel">🏨 Hotel</option>
            <option value="treno">🚆 Treno</option>
            <option value="altro">📌 Altro</option>
          </select>
        </label>
        <label>
          Descrizione
          <input value={title} onChange={(e) => setTitle(e.target.value)}
            placeholder="Ryanair FR1234" required />
        </label>
        <label>
          Data
          <input type="date" min={trip.start} max={trip.end}
            value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Codice (facoltativo)
          <input value={code} onChange={(e) => setCode(e.target.value)} />
        </label>
        <button type="submit">Aggiungi prenotazione</button>
      </form>
    </section>
  );
}

export default Bookings;