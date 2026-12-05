import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { Booking, Stop, Trip } from "../types";
import Icona from "./Icona";
import { giorniTra, giornoLungo, oggi, periodo } from "../date";
import "./Percorso.css";

// Il percorso del viaggio, come una linea della metro: una città sotto l'altra.
// Tra due città, il treno o il volo che le collega (se è tra le prenotazioni).
function Percorso({ bookings }: { bookings: Booking[] }) {
  const trip = useOutletContext<Trip>();
  const [stops, setStops] = useState<Stop[]>([]);
  const [aggiungo, setAggiungo] = useState(false);
  const [aperta, setAperta] = useState<number | null>(null);   // la tappa aperta (id)
  const [city, setCity] = useState("");
  const [start, setStart] = useState(trip.start);
  const [end, setEnd] = useState(trip.end);

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/stops`)
      .then((res) => res.json())
      .then((data: Stop[]) => setStops(data));
  }, [trip.id]);

  // La nuova tappa comincia, di solito, il giorno in cui finisce l'ultima
  function apriModulo() {
    setAggiungo(true);
    setCity("");
    setStart(stops.length > 0 ? stops[stops.length - 1].end : trip.start);
    setEnd(trip.end);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/stops`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ city, start, end }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: Stop = await res.json();
    // aggiungo e riordino per data di arrivo
    setStops((prima) => [...prima, nuova].sort((a, b) => (a.start + a.end).localeCompare(b.start + b.end)));
    setAggiungo(false);
  }

  async function handleDelete(s: Stop) {
    if (!confirm(`Togliere ${s.city} dal percorso?`)) return;
    const res = await fetch(`/api/stops/${s.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("Non sono riuscito a toglierla. Riprova.");
      return;
    }
    setStops((prima) => prima.filter((x) => x.id !== s.id));
  }

  // Il pallino rosso: la tappa dove sei oggi, o la prossima (a viaggio finito, nessuna)
  const adesso = stops.find((s) => s.end >= oggi());

  // Il treno o il volo con cui arrivi in una città: quello del giorno in cui arrivi,
  // che nel titolo o nella destinazione ha il nome della città
  function viaggioVerso(s: Stop) {
    const citta = s.city.toLowerCase();
    return bookings.find(
      (b) =>
        (b.type === "treno" || b.type === "volo") &&
        b.date === s.start &&
        `${b.title} ${b.destination ?? ""}`.toLowerCase().includes(citta)
    );
  }

  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>Il percorso</h2>
        {stops.length > 0 && (
          <span className="conteggio">{stops.length === 1 ? "1 tappa" : `${stops.length} tappe`}</span>
        )}
        <button className="aggiungi" aria-label="Aggiungi una città al percorso" onClick={apriModulo}>
          <Icona nome="piu" size={18} />
          Aggiungi
        </button>
      </div>

      {aggiungo && (
        <form className="trip-form modulo" onSubmit={handleAdd}>
          <label>
            Città
            <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Kyoto" required autoFocus />
          </label>
          <div className="modulo-coppia">
            <label>
              Arrivo
              <input type="date" min={trip.start} max={trip.end}
                value={start} onChange={(e) => setStart(e.target.value)} required />
            </label>
            <label>
              Partenza
              <input type="date" min={start} max={trip.end}
                value={end} onChange={(e) => setEnd(e.target.value)} required />
            </label>
          </div>
          <div className="modulo-bottoni">
            <button type="submit">Salva</button>
            <button type="button" className="secondario" onClick={() => setAggiungo(false)}>Annulla</button>
          </div>
        </form>
      )}

      {stops.length === 0 && !aggiungo && (
        <button className="vuota" onClick={apriModulo}>
          <Icona nome="piu" size={18} />
          Aggiungi la prima città
        </button>
      )}

      {stops.length > 0 && (
        <ol className="percorso">
          {stops.map((s, i) => {
            const notti = giorniTra(s.start, s.end);
            const prossima = stops[i + 1];
            const viaggio = prossima && viaggioVerso(prossima);

            return (
              <li key={s.id} className="percorso-tappa">
                <button
                  className="percorso-riga"
                  aria-expanded={aperta === s.id}
                  onClick={() => setAperta(aperta === s.id ? null : s.id)}
                >
                  <span className={s.id === adesso?.id ? "fermata fermata-adesso" : "fermata"} aria-hidden="true" />
                  <span className="percorso-titolo">
                    <span className="percorso-citta">{s.city}</span>
                    <span className="percorso-notti">
                      {notti === 0 ? "in giornata" : notti === 1 ? "1 notte" : `${notti} notti`}
                    </span>
                  </span>
                  <span className="percorso-date">
                    {s.start === s.end ? giornoLungo(s.start) : periodo(s.start, s.end)}
                  </span>
                  {/* Come arrivi alla prossima città */}
                  {viaggio && (
                    <span className="percorso-viaggio">
                      <Icona nome={viaggio.type} size={14} />
                      {viaggio.depart_time && viaggio.arrive_time
                        ? `${viaggio.depart_time} → ${viaggio.arrive_time}`
                        : viaggio.title}
                    </span>
                  )}
                </button>
                {aperta === s.id && (
                  <div className="azioni">
                    <button onClick={() => handleDelete(s)}>Togli dal percorso</button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export default Percorso;
