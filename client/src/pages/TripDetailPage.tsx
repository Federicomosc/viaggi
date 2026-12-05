import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router";
import type { Trip } from "../types";
import { periodo, durata, giorni, contoAllaRovescia } from "../date";
import "./TripDetailPage.css";

// Le quattro schede: l'indirizzo e il nome da mostrare
const SCHEDE = [
  { path: "panoramica", nome: "Panoramica" },
  { path: "programma", nome: "Programma" },
  { path: "prenotazioni", nome: "Prenotazioni" },
  { path: "valigia", nome: "Valigia" },
];

function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [menuAperto, setMenuAperto] = useState(false);   // il menu ··· è aperto?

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
    setMenuAperto(false);                 // chiudo il menu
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

  async function handleDelete() {
    const ok = confirm(`Eliminare "${trip?.name}"? Si perdono anche prenotazioni, programma e valigia.`);
    if (!ok) return;

    const res = await fetch(`/api/trips/${id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("Non sono riuscito a eliminare il viaggio. Riprova.");
      return;
    }
    navigate("/");                        // torno alla Home
  }

  if (!trip) return <p className="caricamento">Caricamento...</p>;

  const conto = contoAllaRovescia(trip.start, trip.end);

  return (
    <main className="viaggio">
      {/* ---------- La parte nera ---------- */}
      <header className="testata">
        <div className="testata-barra">
          <Link to="/" className="indietro">
            <svg width="10" height="16" viewBox="0 0 11 18" aria-hidden="true">
              <path d="M9 2 L2 9 L9 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Viaggi
          </Link>
          <button
            className="icona"
            aria-label="Altre azioni"
            aria-expanded={menuAperto}
            onClick={() => setMenuAperto(!menuAperto)}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12 H5.01 M12 12 H12.01 M19 12 H19.01" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        {menuAperto && (
          <div className="menu">
            <button onClick={startEditing}>Modifica viaggio</button>
            <button onClick={handleDelete}>Elimina viaggio</button>
          </div>
        )}

        <div className="testata-corpo">
          <div className="testata-titolo">
            <h1>{trip.name}</h1>
            <p>{periodo(trip.start, trip.end)}, {giorni(durata(trip.start, trip.end))}</p>
          </div>
          {/* il tagliando: dopo i puntini, il conto alla rovescia */}
          <div className="tagliando">
            <span className="tagliando-numero">{conto.numero}</span>
            <span className="tagliando-testo">{conto.testo}</span>
          </div>
        </div>
      </header>

      {/* ---------- Le schede ---------- */}
      <nav className="schede" aria-label="Sezioni del viaggio">
        {SCHEDE.map((s) => (
          <NavLink key={s.path} to={s.path}>{s.nome}</NavLink>
        ))}
      </nav>

      {/* ---------- Il modulo di modifica, solo se l'hai aperto dal menu ---------- */}
      {editing && (
        <section className="sezione">
          <form className="trip-form" onSubmit={handleSave}>
            <label>
              Dove vai?
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
            <label>
              Partenza
              <input type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
            </label>
            <label>
              Ritorno
              <input type="date" min={start} value={end} onChange={(e) => setEnd(e.target.value)} required />
            </label>
            <button type="submit">Salva</button>
            <button type="button" onClick={() => setEditing(false)}>Annulla</button>
          </form>
        </section>
      )}

      {/* ---------- Qui React Router mette la scheda scelta ---------- */}
      <section className="sezione">
        <Outlet context={trip} />
      </section>
    </main>
  );
}

export default TripDetailPage;