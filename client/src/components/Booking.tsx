import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { Booking, BookingType, Trip } from "../types";
import Icona from "./Icona";
import { giornoBreve, oggi } from "../date";
import { copiaCodice } from "../copia";
import "./Booking.css";

// Le sezioni della pagina, nell'ordine in cui compaiono.
// Ogni tipo ha il suo colore del marchio, per il quadratino e il tagliando.
const TIPI: { tipo: BookingType; nome: string; uno: string; esempio: string; colore: string }[] = [
  { tipo: "volo", nome: "Voli", uno: "un volo", esempio: "ITA Airways AZ 784", colore: "nero" },
  { tipo: "hotel", nome: "Hotel", uno: "un hotel", esempio: "Hotel Gracery, Shinjuku", colore: "rosso" },
  { tipo: "treno", nome: "Treni", uno: "un treno", esempio: "Shinkansen Nozomi 21", colore: "cemento" },
  { tipo: "altro", nome: "Altro", uno: "un'altra prenotazione", esempio: "Museo Ghibli", colore: "grafite" },
];

function Bookings() {
  const trip = useOutletContext<Trip>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [aggiungo, setAggiungo] = useState<BookingType | null>(null);   // in quale sezione è aperto il modulo
  const [aperta, setAperta] = useState<number | null>(null);            // il biglietto aperto (id)
  const [copiato, setCopiato] = useState<number | null>(null);          // il codice appena copiato (id)
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(trip.start);
  const [code, setCode] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [departTime, setDepartTime] = useState("");
  const [arriveTime, setArriveTime] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/bookings`)
      .then((res) => res.json())
      .then((data: Booking[]) => setBookings(data));
  }, [trip.id]);

  // Apro il modulo nella sezione di quel tipo, vuoto
  function apriModulo(tipo: BookingType) {
    setAggiungo(tipo);
    setTitle("");
    setDate(trip.start);
    setCode("");
    setOrigin("");
    setDestination("");
    setDepartTime("");
    setArriveTime("");
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: aggiungo, title, date, code,
        origin, destination, depart_time: departTime, arrive_time: arriveTime,
      }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: Booking = await res.json();
    // aggiungo e riordino per data (e, nello stesso giorno, per ora di partenza)
    setBookings((prima) =>
      [...prima, nuova].sort((a, b) =>
        (a.date + (a.depart_time ?? "")).localeCompare(b.date + (b.depart_time ?? ""))
      )
    );
    setAggiungo(null);                    // chiudo il modulo
  }

  async function handleDelete(b: Booking) {
    if (!confirm(`Eliminare "${b.title}"?`)) return;
    const res = await fetch(`/api/bookings/${b.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("Non sono riuscito a eliminarla. Riprova.");
      return;
    }
    setBookings((prima) => prima.filter((x) => x.id !== b.id));
  }

  async function copia(b: Booking) {
    if (b.code && (await copiaCodice(b.code))) {
      setCopiato(b.id);
      setTimeout(() => setCopiato(null), 2000);   // dopo 2 secondi torna a dire "Codice"
    }
  }

  // La prima prenotazione da oggi in poi è "il prossimo"
  // (arrivano dal server già in ordine di data)
  const prossimo = bookings.find((b) => b.date >= oggi());

  return (
    <>
      {TIPI.map(({ tipo, nome, uno, esempio, colore }) => {
        const lista = bookings.filter((b) => b.type === tipo);

        return (
          <section key={tipo} className="sezione">
            <div className="sezione-testa">
              <span className={`quadratino colore-${colore}`}>
                <Icona nome={tipo} size={18} />
              </span>
              <h2>{nome}</h2>
              {lista.length > 0 && <span className="conteggio">{lista.length}</span>}
              <button className="aggiungi" aria-label={`Aggiungi ${uno}`} onClick={() => apriModulo(tipo)}>
                <Icona nome="piu" size={18} />
                Aggiungi
              </button>
            </div>

            {aggiungo === tipo && (
              <form className="trip-form modulo" onSubmit={handleAdd}>
                <label>
                  Cosa hai prenotato?
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={esempio} required autoFocus />
                </label>
                <label>
                  Data
                  <input type="date" min={trip.start} max={trip.end}
                    value={date} onChange={(e) => setDate(e.target.value)} required />
                </label>
                {/* Tratta e orari: solo per voli e treni */}
                {(tipo === "volo" || tipo === "treno") && (
                  <>
                    <div className="modulo-coppia">
                      <label>
                        Da
                        <input value={origin} onChange={(e) => setOrigin(e.target.value)}
                          placeholder={tipo === "volo" ? "FCO" : "Tokyo"} />
                      </label>
                      <label>
                        A
                        <input value={destination} onChange={(e) => setDestination(e.target.value)}
                          placeholder={tipo === "volo" ? "HND" : "Kyoto"} />
                      </label>
                    </div>
                    <div className="modulo-coppia">
                      <label>
                        Partenza
                        <input type="time" value={departTime} onChange={(e) => setDepartTime(e.target.value)} />
                      </label>
                      <label>
                        Arrivo
                        <input type="time" value={arriveTime} onChange={(e) => setArriveTime(e.target.value)} />
                      </label>
                    </div>
                  </>
                )}
                <label>
                  Codice (facoltativo)
                  <input value={code} onChange={(e) => setCode(e.target.value)} />
                </label>
                <div className="modulo-bottoni">
                  <button type="submit">Salva</button>
                  <button type="button" className="secondario" onClick={() => setAggiungo(null)}>Annulla</button>
                </div>
              </form>
            )}

            {lista.length === 0 && aggiungo !== tipo && (
              <button className="vuota" onClick={() => apriModulo(tipo)}>
                <Icona nome="piu" size={18} />
                Aggiungi {uno}
              </button>
            )}

            {lista.length > 0 && (
              <ul className="biglietti">
                {lista.map((b) => (
                  <li key={b.id}>
                    <Biglietto
                      b={b}
                      colore={colore}
                      prossimo={b.id === prossimo?.id}
                      aperto={aperta === b.id}
                      copiato={copiato === b.id}
                      onApri={() => setAperta(aperta === b.id ? null : b.id)}
                      onCopia={() => copia(b)}
                    />
                    {aperta === b.id && (
                      <div className="azioni">
                        <button onClick={() => handleDelete(b)}>Elimina prenotazione</button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </>
  );
}

// La tratta in una riga: "MXP 11:05 → HND 07:30".
// Unisce solo i pezzi che ci sono; se non c'è niente, restituisce "".
function tratta(b: Booking) {
  const partenza = [b.origin, b.depart_time].filter(Boolean).join(" ");
  const arrivo = [b.destination, b.arrive_time].filter(Boolean).join(" ");
  return [partenza, arrivo].filter(Boolean).join(" → ");
}

// Un biglietto: a sinistra cosa e quando, a destra il tagliando col codice
type BigliettoProps = {
  b: Booking;
  colore: string;
  prossimo: boolean;
  aperto: boolean;
  copiato: boolean;
  onApri: () => void;
  onCopia: () => void;
};

function Biglietto({ b, colore, prossimo, aperto, copiato, onApri, onCopia }: BigliettoProps) {
  return (
    <div className="biglietto">
      <button className="biglietto-corpo" aria-expanded={aperto} onClick={onApri}>
        <span className="biglietto-quando">
          {prossimo && <span className="etichetta">Il prossimo</span>}
          {giornoBreve(b.date)}
        </span>
        <span className="biglietto-titolo">{b.title}</span>
        {tratta(b) && <span className="biglietto-tratta">{tratta(b)}</span>}
      </button>

      <button
        className={`tagliando-codice colore-${colore}`}
        onClick={onCopia}
        disabled={!b.code}
        aria-label={b.code ? `Copia il codice ${b.code}` : "Nessun codice"}
      >
        <span className="piccolo">{copiato ? "Copiato!" : b.code ? "Codice" : "Nessun codice"}</span>
        {b.code && <span className="codice">{b.code}</span>}
      </button>

      {/* le due tacche dove il biglietto si strappa */}
      <span className="tacca tacca-sopra" aria-hidden="true" />
      <span className="tacca tacca-sotto" aria-hidden="true" />
    </div>
  );
}

export default Bookings;