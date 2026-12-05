import { useEffect, useState } from "react";
import type { Activity, Trip } from "../types";
import { useOutletContext } from "react-router";


function Activities() {
  const trip = useOutletContext<Trip>();   // il viaggio arriva dalla cornice
  const [activities, setActivities] = useState<Activity[]>([]);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(trip.start);   // parte dal primo giorno del viaggio
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/activities`)
      .then((res) => res.json())
      .then((data: Activity[]) => setActivities(data));
  }, [trip.id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, date, time, place }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: Activity = await res.json();
    // aggiungo e riordino per giorno + ora
    const lista = [...activities, nuova].sort((a, b) =>
      (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""))
    );
    setActivities(lista);

    setTitle("");
    setTime("");
    setPlace("");
  }

  async function handleDelete(id: number) {
    await fetch(`/api/activities/${id}`, { method: "DELETE" });
    setActivities(activities.filter((a) => a.id !== id));
  }

  return (
    <section>
      <h2>Programma</h2>

      {activities.length === 0 && <p>Nessuna attività: aggiungi la prima.</p>}

      <ul>
        {activities.map((a) => (
          <li key={a.id}>
            <strong>{a.date}{a.time && ` · ${a.time}`}</strong> {a.title}
            {a.place && ` (${a.place})`}
            <button onClick={() => handleDelete(a.id)}>Elimina</button>
          </li>
        ))}
      </ul>

      <form className="trip-form" onSubmit={handleAdd}>
        <label>
          Attività
          <input value={title} onChange={(e) => setTitle(e.target.value)} required />
        </label>
        <label>
          Giorno
          <input type="date" min={trip.start} max={trip.end}
            value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label>
          Ora (facoltativa)
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
        <label>
          Luogo (facoltativo)
          <input value={place} onChange={(e) => setPlace(e.target.value)} />
        </label>
        <button type="submit">Aggiungi attività</button>
      </form>
    </section>
  );
}

export default Activities;