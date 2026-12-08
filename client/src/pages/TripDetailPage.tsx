import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useNavigate, useParams } from "react-router";
import type { Member, Trip } from "../lib/types";
import { periodo, durata, giorni, contoAllaRovescia } from "../lib/date";
import { carica, elimina, invia, useModulo } from "../lib/api";
import Icona from "../components/Icona";
import CampiViaggio from "../components/CampiViaggio";
import { auth } from "../lib/firebase";
import { contiAperti } from "../lib/spese";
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
  const [errore, setErrore] = useState("");   // es. "Viaggio non trovato": non ci sei (più) dentro
  const [menuAperto, setMenuAperto] = useState(false);   // il menu ··· è aperto?

  // Modalità modifica: false = guardo, true = modifico
  const [editing, setEditing] = useState(false);
  const modulo = useModulo({ name: "", start: "", end: "", code: "" });

  useEffect(() => {
    carica(`/api/trips/${id}`).then((r: Trip | { error: string }) => ("error" in r ? setErrore(r.error) : setTrip(r)));
  }, [id]);

  // Entro in modifica: riempio il modulo con i dati attuali
  function startEditing() {
    if (!trip) return;
    modulo.setValori({ name: trip.name, start: trip.start, end: trip.end, code: trip.code ?? "" });
    setEditing(true);
    setMenuAperto(false);                 // chiudo il menu
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();

    const updated = await invia<Trip>(`/api/trips/${id}`, "PUT", modulo.valori);
    if (!updated) return;                 // il server ha detto di no
    setTrip(updated);                     // mostro i dati nuovi
    setEditing(false);                    // torno in modalità "guardo"
  }

  async function handleDelete() {
    const ok = confirm(`Eliminare "${trip?.name}"? Si perdono anche prenotazioni, programma e valigia.`);
    if (!ok) return;

    if (!(await elimina(`/api/trips/${id}`, "Non sono riuscito a eliminare il viaggio. Riprova."))) return;
    navigate("/");                        // torno alla Home
  }

  // Chi non ha creato il viaggio non lo elimina: ne esce (il viaggio resta agli altri)
  async function handleEsci() {
    const aperti = contiAperti(await carica(`/api/trips/${id}/spese`), auth.currentUser?.uid ?? "").replaceAll("deve", "devi");
    const avviso = aperti ? `\n\nAttenzione: nelle spese ${aperti}. Gli altri vedranno ancora i conti, tu no.` : "";
    if (!confirm(`Uscire da "${trip?.name}"? Per rientrare ti servirà di nuovo il link d'invito.${avviso}`)) return;
    const members: Member[] = await carica(`/api/trips/${id}/members`);
    const io = members.find((m) => m.is_me);
    if (!io || !(await elimina(`/api/members/${io.id}`, "Non sono riuscito a farti uscire. Riprova."))) return;
    navigate("/");
  }

  if (errore) {
    return (
      <main className="caricamento">
        <p>{errore}</p>
        <Link to="/">Torna ai tuoi viaggi</Link>
      </main>
    );
  }
  if (!trip) return <p className="caricamento">Caricamento...</p>;

  const conto = contoAllaRovescia(trip.start, trip.end);

  return (
    <main className="viaggio">
      {/* ---------- La parte nera ---------- */}
      <header className="testata">
        {/* La sigla gigante sullo sfondo, come sulle etichette dei bagagli.
            Senza sigla, le prime tre lettere del nome. */}
        <div className="testata-sfondo" aria-hidden="true">
          <span className="testata-sigla">{trip.code ?? trip.name.slice(0, 3).toUpperCase()}</span>
        </div>
        <div className="testata-barra">
          <Link to="/" className="indietro">
            <Icona nome="indietro" size={22} />
            Viaggi
          </Link>
          {/* Invitare porta alla Panoramica, alla sezione "In viaggio insieme" */}
          <Link to="panoramica" state={{ invita: true }} className="icona a-destra" aria-label="Invita amici">
            <Icona nome="invita" size={22} />
          </Link>
          <button
            className="icona"
            aria-label="Altre azioni"
            aria-expanded={menuAperto}
            onClick={() => setMenuAperto(!menuAperto)}
          >
            <Icona nome="menu" size={22} />
          </button>
        </div>

        {menuAperto && (
          <div className="menu">
            <button onClick={startEditing}>Modifica viaggio</button>
            {trip.sei_creatore ? (
              <button onClick={handleDelete}>Elimina viaggio</button>
            ) : (
              <button onClick={handleEsci}>Esci dal viaggio</button>
            )}
          </div>
        )}

        <div className="testata-corpo">
          <div className="testata-titolo">
            <h1>{trip.name}</h1>
            <p>{periodo(trip.start, trip.end, false)}, {giorni(durata(trip.start, trip.end))}</p>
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
        <NavLink to="spese" className="scheda-icona" aria-label="Spese"><Icona nome="soldi" size={20} /></NavLink>
      </nav>

      {/* ---------- Il modulo di modifica, solo se l'hai aperto dal menu ---------- */}
      {editing && (
        <section className="sezione">
          <form className="trip-form" onSubmit={handleSave}>
            <CampiViaggio modulo={modulo} />
            <button type="submit">Salva</button>
            <button type="button" onClick={() => setEditing(false)}>Annulla</button>
          </form>
        </section>
      )}

      {/* ---------- Qui React Router mette la scheda scelta ---------- */}
      <Outlet context={trip} />
    </main>
  );
}

export default TripDetailPage;