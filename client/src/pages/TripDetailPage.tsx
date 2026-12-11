import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router";
import type { Member, Trip } from "../lib/types";
import { periodo, durata, giorni, contoAllaRovescia } from "../lib/date";
import { carica, elimina, invia, precarica, useModulo } from "../lib/api";
import Icona, { type NomeIcona } from "../components/Icona";
import CampiViaggio from "../components/CampiViaggio";
import Suggerimento from "../components/Suggerimento";
import { chiSono } from "../lib/firebase";
import { useChiudiFuori } from "../lib/chiudiFuori";
import { contiAperti } from "../lib/spese";
import "./TripDetailPage.css";

// Le cinque schede della barra in basso, con la mappa al centro.
// È anche l'ordine in cui si passa da una all'altra scorrendo col dito.
type Scheda = { path: string; nome: string; icona: NomeIcona };
const SCHEDE: Scheda[] = [
  { path: "panoramica", nome: "Panoramica", icona: "casa" },
  { path: "programma", nome: "Programma", icona: "calendario" },
  { path: "mappa", nome: "Mappa", icona: "mappa" },
  { path: "prenotazioni", nome: "Prenotazioni", icona: "altro" },
  { path: "altro", nome: "Altro", icona: "griglia" },
];
// Sul computer le voci di Altro stanno direttamente nella colonna di sinistra (e Altro sparisce)
const SOLO_COMPUTER: Scheda[] = [
  { path: "spese", nome: "Spese", icona: "soldi" },
  { path: "valigia", nome: "Valigia", icona: "valigia" },
  { path: "altro/documenti", nome: "Documenti", icona: "documento" },
];
const ORDINE = SCHEDE.map((s) => s.path);
// Spese e Valigia si aprono da Altro: mentre ci sei, la scheda accesa è Altro
const DENTRO_ALTRO = ["altro", "spese", "valigia"];
// Il nome della pagina, piccolo sotto al nome del viaggio nella barra sottile: così sai sempre dove sei
const TITOLI: Record<string, string> = {
  panoramica: "Panoramica", programma: "Programma", prenotazioni: "Prenotazioni",
  altro: "Altro", spese: "Spese", valigia: "Valigia", mappa: "Mappa",
};

// Il dito parte da qualcosa che scorre già di lato (es. il percorso) o da un campo?
// Allora lo scorrimento è suo, non un cambio di scheda.
function scorreDaSolo(el: Element | null): boolean {
  if (el?.closest("input, textarea, select, .leaflet-container")) return true;   // sulla cartina il dito la sposta
  for (; el; el = el.parentElement) {
    const x = getComputedStyle(el).overflowX;
    if ((x === "auto" || x === "scroll") && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

function TripDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const inizioDito = useRef<{ x: number; y: number } | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [errore, setErrore] = useState("");   // es. "Viaggio non trovato": non ci sei (più) dentro
  const [menuAperto, setMenuAperto] = useState(false);   // il menu ··· è aperto?
  const zonaMenu = useRef<HTMLSpanElement>(null);        // il bottone ··· e il suo menu: toccando fuori si chiude
  useChiudiFuori(zonaMenu, menuAperto, () => setMenuAperto(false));
  // true quando hai scorso oltre il titolo: in alto compare la barra sottile col nome
  const [compatta, setCompatta] = useState(false);
  const titolo = useRef<HTMLDivElement>(null);

  // Modalità modifica: false = guardo, true = modifico
  const [editing, setEditing] = useState(false);
  const modulo = useModulo({ name: "", start: "", end: "", code: "" });

  useEffect(() => {
    carica(`/api/trips/${id}`).then((r: Trip | { error: string }) => ("error" in r ? setErrore(r.error) : setTrip(r)));
    // Intanto partono anche i dati delle schede: senza aspettare il viaggio, e già pronti quando cambi scheda
    precarica(["bookings", "activities", "checklist", "stops", "members", "allegati", "spese", "mappa?cerca=0"].map((c) => `/api/trips/${id}/${c}`));
  }, [id]);

  // Guarda il titolo grande: quando esce dallo schermo, la barra sottile prende il suo posto
  useEffect(() => {
    if (!titolo.current) return;
    const guarda = new IntersectionObserver(([t]) => setCompatta(!t.isIntersecting));
    guarda.observe(titolo.current);
    return () => guarda.disconnect();
  }, [trip]);

  // Scorrimento col dito: verso sinistra la scheda dopo, verso destra quella prima.
  // Solo sulle schede (/trips/7/programma), non dentro una spesa o in Documenti.
  function ditoGiu(e: React.TouchEvent) {
    const t = e.touches[0];
    inizioDito.current = scorreDaSolo(e.target as Element) ? null : { x: t.clientX, y: t.clientY };
  }
  function ditoSu(e: React.TouchEvent) {
    const da = inizioDito.current;
    inizioDito.current = null;
    if (!da) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - da.x;
    const dy = t.clientY - da.y;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 2) return;   // troppo corto, o era uno scorrimento in su/giù
    const pezzi = location.pathname.split("/");   // ["", "trips", "7", "programma"]
    const i = ORDINE.indexOf(pezzi[3]);
    const prossima = ORDINE[i + (dx < 0 ? 1 : -1)];
    if (pezzi.length === 4 && i >= 0 && prossima) navigate(prossima);
  }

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
    const aperti = contiAperti(await carica(`/api/trips/${id}/spese`), chiSono()?.uid ?? "").replaceAll("deve", "devi");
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

  // Una scheda della barra: icona sopra, nome sotto. Altro resta accesa anche in Spese e Valigia.
  const pezzi = location.pathname.split("/");   // ["", "trips", "7", "programma"]
  const aperta = pezzi[3];
  // Solo sulle pagine principali: dentro una spesa o in Documenti c'è già il loro titolo
  const nomePagina = pezzi.length === 4 ? TITOLI[aperta] : undefined;
  // Dove sta l'onda: sotto la scheda aperta (Spese e Valigia contano come Altro)
  const posto = ORDINE.indexOf(DENTRO_ALTRO.includes(aperta) ? "altro" : aperta);
  const scheda = (s: Scheda) => (
    <NavLink
      key={s.path}
      to={s.path}
      className={({ isActive }) => [isActive || (s.path === "altro" && DENTRO_ALTRO.includes(aperta)) ? "active" : "", s.path === "altro" ? "solo-telefono" : "", SOLO_COMPUTER.includes(s) ? "solo-computer" : ""].join(" ")}
    >
      <Icona nome={s.icona} size={24} />
      <span>{s.nome}</span>
    </NavLink>
  );

  // Invita e ···: uguali nella testata grande e nella barra sottile
  const azioni = (
    <>
      {/* Invitare porta alla Panoramica, alla sezione "In viaggio insieme" */}
      <Link to="panoramica" state={{ invita: true }} className="icona a-destra" aria-label="Invita amici">
        <Icona nome="invita" size={22} />
      </Link>
      <span className="zona-menu" ref={zonaMenu}>
        <button
          className="icona"
          aria-label="Altre azioni"
          aria-expanded={menuAperto}
          onClick={() => setMenuAperto(!menuAperto)}
        >
          <Icona nome="menu" size={22} />
        </button>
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
      </span>
    </>
  );

  return (
    <main className={`viaggio in-${aperta}`} onTouchStart={ditoGiu} onTouchEnd={ditoSu}>
      {/* Sul telefono non conta (display: contents); sul computer è la colonna di sinistra */}
      <aside className="viaggio-lato">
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
          {!compatta && azioni}
        </div>

        <div className="testata-corpo">
          <div className="testata-titolo" ref={titolo}>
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

      {/* ---------- La barra sottile, quando il titolo grande è scorso via ---------- */}
      {/* Sulla mappa la barra sottile c'è sempre: la mappa riempie lo schermo e la testata grande resta sotto */}
      <div className={compatta || aperta === "mappa" ? "barra-piccola visibile" : "barra-piccola"} aria-hidden={!compatta && aperta !== "mappa"}>
        <Link to="/" className="icona" aria-label="I miei viaggi" tabIndex={compatta ? 0 : -1}>
          <Icona nome="indietro" size={22} />
        </Link>
        <span className="barra-piccola-nome">
          {trip.name}
          {nomePagina && <span className="barra-piccola-pagina">{nomePagina}</span>}
        </span>
        {compatta && azioni}
      </div>

      {/* ---------- Le schede, fisse in basso, con la mappa al centro ---------- */}
      <nav className="schede" aria-label="Sezioni del viaggio">
        {/* L'onda: il bordo della barra si alza sotto la scheda aperta, e scivola quando cambi */}
        {posto >= 0 && (
          <span className="schede-binario" style={{ "--posto": posto } as React.CSSProperties} aria-hidden="true">
            <svg className="schede-onda" width="160" height="26" viewBox="0 0 160 26">
              <path className="onda-pieno" d="M0 24 C44 24 46 2 80 2 C114 2 116 24 160 24 V26 H0 Z" />
              <path className="onda-bordo" d="M0 24 C44 24 46 2 80 2 C114 2 116 24 160 24" />
            </svg>
          </span>
        )}
        {SCHEDE.map(scheda)}
        {SOLO_COMPUTER.map(scheda)}
      </nav>
      </aside>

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
      {/* Da Spese e Valigia, la strada per tornare ad Altro (dove sei lo dice già l'onda in basso) */}
      {nomePagina && DENTRO_ALTRO.includes(aperta) && aperta !== "altro" && (
        <Link to="altro" className="pagina-indietro">
          <Icona nome="indietro" size={18} />
          Altro
        </Link>
      )}

      <Outlet context={trip} />

      {/* La prima volta che apri una scheda: a cosa serve (key: ogni scheda ha il suo) */}
      {pezzi.length === 4 && <Suggerimento key={aperta} scheda={aperta} />}
    </main>
  );
}

export default TripDetailPage;