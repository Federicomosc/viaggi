import { createElement, lazy, memo, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router";
import type { Member, Trip } from "../lib/types";
import { periodo, durata, giorni, contoAllaRovescia } from "../lib/date";
import { carica, caricaFresco, dimentica, elimina, invia, precarica, useModulo } from "../lib/api";
import Icona, { type NomeIcona } from "../components/Icona";
import { Apre } from "../components/Scende";
import CampiViaggio from "../components/CampiViaggio";
import Suggerimento from "../components/Suggerimento";
import { chiSono } from "../lib/firebase";
import { useChiudiFuori } from "../lib/chiudiFuori";
import { contiAperti } from "../lib/spese";
import { ViaggioContext } from "../lib/viaggio";
import { useTelefono } from "../lib/useLargo";
import Panoramica from "../schede/Panoramica";
import Activities from "../schede/Activities";
import Bookings from "../schede/Booking";
import Altro from "../schede/Altro";
import Protezione from "../components/Protezione";
import "./TripDetailPage.css";
import { avvisa, conferma } from "../lib/avvisi";
import Sagome from "../components/Sagome";

const Mappa = lazy(() => import("../schede/Mappa"));

// Le cinque schede della barra in basso, con la mappa al centro.
// È anche l'ordine in cui si passa da una all'altra scorrendo col dito.
type Scheda = { path: string; nome: string; icona: NomeIcona };
const SCHEDE: Scheda[] = [
  { path: "panoramica", nome: "Home", icona: "casa" },   // l'indirizzo resta /panoramica: i link già salvati funzionano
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
// La pagina di ogni scheda, per il carosello del telefono
const PAGINE: Record<string, React.ComponentType> = { panoramica: Panoramica, programma: Activities, mappa: Mappa, prenotazioni: Bookings, altro: Altro };
// Una scheda del carosello. memo: cambiando scheda non si ridisegnano tutte, solo quelle che cambiano davvero
const SchedaCarosello = memo(function SchedaCarosello({ path }: { path: string }) {
  // Protezione: se la scheda si rompe o i suoi dati non arrivano, un riquadro con Riprova al suo posto (le altre restano)
  return <Protezione><Suspense fallback={null}>{createElement(PAGINE[path])}</Suspense></Protezione>;
});
// Spese e Valigia si aprono da Altro: mentre ci sei, la scheda accesa è Altro
const DENTRO_ALTRO = ["altro", "spese", "valigia"];
// Il nome della pagina, piccolo sotto al nome del viaggio nella barra sottile: così sai sempre dove sei
const TITOLI: Record<string, string> = {
  panoramica: "Home", programma: "Programma", prenotazioni: "Prenotazioni",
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

  // ---------- Le modifiche degli altri, da sole ----------
  // Ogni 10 secondi (e quando torni sull'app) chiedo al server quando è cambiato il viaggio.
  // Se è cambiato: dimentico i dati ricordati e prendo il viaggio nuovo; il suo `cambiato` nuovo
  // fa ricaricare le schede (lo hanno tra le dipendenze). Se l'ha cambiato un altro, lo dico in basso.
  // shortcut: chiede ogni 10 secondi invece di ricevere un messaggio dal server (servirebbe un servizio
  // sempre acceso, Vercel non lo è); con tanti utenti meglio Firebase Realtime o simili.
  useEffect(() => {
    let visto: string | null = null;
    let via = false;
    async function guarda() {
      if (document.hidden) return;
      const r = await caricaFresco(`/api/trips/${id}/cambiato`).catch(() => null);
      if (via || !r?.cambiato || r.cambiato === visto) return;
      const prima = visto;
      visto = r.cambiato;
      if (!prima) return;   // la prima volta: solo per sapere da dove parto
      dimentica();
      const nuovo = await carica(`/api/trips/${id}`);
      if (via || "error" in nuovo) return;
      setTrip(nuovo);
      if (!r.tu) avvisa(`${r.nome ?? "Qualcuno"} ha aggiornato il viaggio`);
    }
    guarda();
    const ogni = window.setInterval(guarda, 10_000);
    document.addEventListener("visibilitychange", guarda);
    return () => {
      via = true;
      clearInterval(ogni);
      document.removeEventListener("visibilitychange", guarda);
    };
  }, [id]);

  // Guarda il titolo grande: quando esce dallo schermo, la barra sottile prende il suo posto
  useEffect(() => {
    if (!titolo.current) return;
    const guarda = new IntersectionObserver(([t]) => setCompatta(!t.isIntersecting));
    guarda.observe(titolo.current);
    return () => guarda.disconnect();
  }, [trip]);

  // ---------- Scorrimento col dito tra le schede, come Telegram ----------
  // Sul telefono le schede stanno una accanto all'altra (il "carosello"):
  // quella aperta e le vicine già pronte. Trascinando, tutta la fila segue il dito
  // e la scheda vicina entra davvero. Lasciando: se l'hai portata oltre un terzo
  // dello schermo (o con un colpo veloce) diventa lei quella aperta, altrimenti torna tutto a posto.
  const carosello = useRef<HTMLDivElement>(null);
  const dito = useRef<{ x: number; y: number; dx: number; verso: "x" | "y" | null; ultimaX: number; ultimaT: number; velocita: number; meta: number } | null>(null);
  const telefono = useTelefono();
  const [montate, setMontate] = useState<string[]>([]);   // le schede del carosello già pronte (restano pronte)
  const [chiavi, setChiavi] = useState<Record<string, string>>({});   // per ricominciare una scheda aperta con un "messaggio" (es. Aggiungi)
  const fine = useRef(0);                      // il timer di fine animazione
  const arrivo = useRef<number | null>(null);  // cambio di scheda in corso: a che altezza mostrare la nuova

  // Sposta la fila di `px`; con `ms` scivola invece di seguire il dito (regole in TripDetailPage.css, .trascino).
  // L'onda della barra in basso va insieme: se la fila si è spostata di mezza scheda, anche l'onda
  const barra = useRef<HTMLElement>(null);
  function sposta(px: number, ms = 0) {
    const c = carosello.current;
    if (!c) return;
    clearTimeout(fine.current);
    c.classList.add("trascino");
    c.style.setProperty("--dito", `${px}px`);
    c.style.setProperty("--dito-ms", `${ms}ms`);
    const onda = barra.current?.querySelector<HTMLElement>(".schede-binario");
    onda?.style.setProperty("--scorre", `${-px / c.clientWidth}`);
    onda?.style.setProperty("--onda-ms", `${ms}ms`);
  }
  // Finita l'animazione tolgo lo spostamento: le parti fisse (es. la mappa) tornano ferme sullo schermo.
  // L'onda torna a seguire solo --posto (che intanto React ha già aggiornato: non si muove di un pixel)
  function ferma() {
    clearTimeout(fine.current);
    carosello.current?.classList.remove("trascino");
    const onda = barra.current?.querySelector<HTMLElement>(".schede-binario");
    onda?.style.removeProperty("--scorre");
    onda?.style.removeProperty("--onda-ms");
    barra.current?.querySelectorAll("a").forEach((a) => a.classList.remove("parte", "arriva"));
  }

  // La scheda vicina: +1 quella dopo, -1 quella prima (undefined se non c'è)
  function vicina(passo: number) {
    return ORDINE[ORDINE.indexOf(window.location.pathname.split("/")[3]) + passo];
  }

  // Un tocco vale solo se il dito è rimasto quasi fermo: scorrendo sopra un bottone non si apre niente.
  // (Fermare la pagina che scivola veloce lo gestisce già il telefono.)
  // tocco.annulla: questo dito non è un tocco; nonCliccare: fino a quando ignoro il "click" che arriva dopo
  const tocco = useRef({ x: 0, y: 0, annulla: false, nonCliccare: 0 });
  function nonUnTocco(e: React.MouseEvent) {
    if (performance.now() > tocco.current.nonCliccare) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function ditoGiu(e: React.TouchEvent) {
    const t = e.touches[0];
    tocco.current = { x: t.clientX, y: t.clientY, annulla: false, nonCliccare: 0 };
    const si = carosello.current && arrivo.current === null && e.touches.length === 1 && !scorreDaSolo(e.target as Element);
    dito.current = si ? { x: t.clientX, y: t.clientY, dx: 0, verso: null, ultimaX: t.clientX, ultimaT: e.timeStamp, velocita: 0, meta: 0 } : null;
  }
  function ditoMuove(e: TouchEvent) {
    const mosso = e.touches[0];
    if (mosso && Math.hypot(mosso.clientX - tocco.current.x, mosso.clientY - tocco.current.y) > 10) tocco.current.annulla = true;
    const d = dito.current;
    const c = carosello.current;
    if (!d || !c) return;
    const t = e.touches[0];
    const dx = t.clientX - d.x;
    const dy = t.clientY - d.y;
    // Prima di decidere aspetto 12 pixel: un dito che trema non sposta niente.
    // Poi vince la direzione: se è più in su/giù che di lato, è uno scorrimento normale.
    if (!d.verso) {
      if (Math.hypot(dx, dy) < 12) return;
      d.verso = Math.abs(dx) > Math.abs(dy) * 1.5 ? "x" : "y";
      if (d.verso === "y") { dito.current = null; return; }   // su e giù: lo fa il telefono, noi non tocchiamo niente
      // Le schede vicine si mostrano dall'inizio, subito sotto la parte nera
      // (o sotto la barra sottile, se hai già scorso giù): d.meta è l'altezza a cui arriverai
      const cima = c.getBoundingClientRect().top + window.scrollY;   // dove comincia la fila nella pagina
      d.meta = Math.max(0, Math.min(window.scrollY, cima - 52));
      c.style.setProperty("--allinea", `${window.scrollY - d.meta}px`);
      c.style.setProperty("--mappa-su", `${window.scrollY - cima + 52}px`);   // la mappa resta ferma sotto la barra sottile
    }
    // Il dito va di lato: la pagina non deve scorrere anche in su o in giù
    if (e.cancelable) e.preventDefault();
    // la velocità del dito (pixel al millisecondo), per riconoscere un colpo veloce
    const dt = e.timeStamp - d.ultimaT;
    if (dt > 0) d.velocita = 0.8 * ((t.clientX - d.ultimaX) / dt) + 0.2 * d.velocita;
    d.ultimaX = t.clientX;
    d.ultimaT = e.timeStamp;
    d.dx = dx;
    // Senza una scheda da quella parte la fila fa resistenza: si sposta solo un po'
    sposta(vicina(dx < 0 ? 1 : -1) ? dx : dx / 4);
  }
  function ditoSu() {
    if (tocco.current.annulla) tocco.current.nonCliccare = performance.now() + 500;
    const d = dito.current;
    dito.current = null;
    if (!d || d.verso !== "x") return;
    const larga = carosello.current?.clientWidth ?? window.innerWidth;
    const verso = d.dx < 0 ? 1 : -1;
    const prossima = vicina(verso);
    const colpo = Math.abs(d.velocita) > 0.4 && Math.sign(d.velocita) === Math.sign(d.dx);
    if (!prossima || (Math.abs(d.dx) < larga / 3 && !colpo)) {
      sposta(0, 380);   // non abbastanza: torna al suo posto
      fine.current = window.setTimeout(ferma, 380);
      return;
    }
    // La fila finisce di scorrere: la scheda nuova arriva al centro.
    // Più veloce era il dito, più breve l'animazione: tra 360 e 520 ms, morbida come l'onda della barra
    const resto = larga - Math.abs(d.dx);
    const ms = Math.round(Math.min(520, Math.max(360, (2 * resto) / Math.max(Math.abs(d.velocita), 0.5))));
    sposta(-verso * larga, ms);
    // Anche l'icona accesa passa subito alla scheda dove stai arrivando
    const icone = barra.current?.querySelectorAll("a");
    const i = ORDINE.indexOf(window.location.pathname.split("/")[3]);
    icone?.[i]?.classList.add("parte");
    icone?.[i + verso]?.classList.add("arriva");
    arrivo.current = d.meta;
    fine.current = window.setTimeout(() => navigate(prossima), ms);
  }
  function ditoVia() {
    if (dito.current?.verso === "x") { sposta(0, 380); fine.current = window.setTimeout(ferma, 380); }
    dito.current = null;
  }

  // La mappa sta ferma a tutto schermo: finché è lei la scheda aperta, la pagina sotto non scorre
  useEffect(() => {
    if (location.pathname.split("/")[3] !== "mappa") return;
    const prima = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = prima; };
  }, [location.pathname]);

  // Il movimento del dito lo ascolto direttamente (non con onTouchMove di React):
  // solo così posso fermare lo scorrimento in su/giù mentre il dito va di lato
  const pagina = useRef<HTMLElement>(null);
  useEffect(() => {
    const m = pagina.current;
    if (!m) return;
    m.addEventListener("touchmove", ditoMuove, { passive: false });
    return () => m.removeEventListener("touchmove", ditoMuove);
  });

  // Appena React ha messo la scheda nuova al centro (prima che lo schermo si ridisegni)
  // tolgo lo spostamento e porto la pagina all'altezza giusta: nessuno scatto, nessun lampo
  useLayoutEffect(() => {
    if (arrivo.current !== null) {
      ferma();
      window.scrollTo(0, arrivo.current);
      arrivo.current = null;
      return;
    }
    // Scheda cambiata con un tocco sulla barra: anche lei parte dal suo inizio,
    // subito sotto la parte nera (o sotto la barra sottile, se eri già sceso), mai a metà pagina
    const c = carosello.current;
    if (!c) return;
    const cima = c.getBoundingClientRect().top + window.scrollY;
    window.scrollTo(0, Math.max(0, Math.min(window.scrollY, cima - 52)));
  }, [location.pathname]);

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
    if (!(await conferma(`Eliminare "${trip?.name}"? Si perdono anche prenotazioni, programma e valigia.`, "Elimina il viaggio"))) return;

    if (!(await elimina(`/api/trips/${id}`, "Non sono riuscito a eliminare il viaggio. Riprova."))) return;
    navigate("/");                        // torno alla Home
  }

  // Chi non ha creato il viaggio non lo elimina: ne esce (il viaggio resta agli altri)
  async function handleEsci() {
    const aperti = contiAperti(await carica(`/api/trips/${id}/spese`), chiSono()?.uid ?? "").replaceAll("deve", "devi");
    const avviso = aperti ? `\n\nAttenzione: nelle spese ${aperti}. Gli altri vedranno ancora i conti, tu no.` : "";
    if (!(await conferma(`Uscire da "${trip?.name}"? Per rientrare ti servirà di nuovo il link d'invito.${avviso}`, "Esci dal viaggio"))) return;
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
  if (!trip) return <Sagome righe={4} />;

  const conto = contoAllaRovescia(trip.start, trip.end);

  // Una scheda della barra: icona sopra, nome sotto. Altro resta accesa anche in Spese e Valigia.
  const pezzi = location.pathname.split("/");   // ["", "trips", "7", "programma"]
  const aperta = pezzi[3];
  // Solo sulle pagine principali: dentro una spesa o in Documenti c'è già il loro titolo
  const nomePagina = pezzi.length === 4 ? TITOLI[aperta] : undefined;
  // Dove sta l'onda: sotto la scheda aperta (Spese e Valigia contano come Altro)
  // Una città aperta da Altro conta come Altro (si torna lì), aperta dalla Home come Home
  const daAltro = aperta === "citta" && (location.state as { da?: string } | null)?.da === "altro";
  const posto = ORDINE.indexOf(DENTRO_ALTRO.includes(aperta) || daAltro ? "altro" : aperta === "citta" ? "panoramica" : aperta);
  // Il carosello: la scheda aperta e le due vicine (una volta pronte, restano pronte)
  const iAperta = ORDINE.indexOf(aperta);
  const inCarosello = telefono && pezzi.length === 4 && iAperta >= 0;
  const vicine = inCarosello ? ORDINE.slice(Math.max(0, iAperta - 1), iAperta + 2) : [];
  if (vicine.some((p) => !montate.includes(p))) setMontate([...new Set([...montate, ...vicine])]);
  // Arrivi con un "messaggio" (es. dalla Panoramica: "aggiungi un volo"): la scheda ricomincia per leggerlo
  if (inCarosello && location.state && chiavi[aperta] !== location.key) setChiavi({ ...chiavi, [aperta]: location.key });
  const scheda = (s: Scheda) => (
    <NavLink
      key={s.path}
      to={s.path}
      className={({ isActive }) => [isActive || (s.path === "altro" && (DENTRO_ALTRO.includes(aperta) || daAltro)) ? "active" : "", s.path === "altro" ? "solo-telefono" : "", SOLO_COMPUTER.includes(s) ? "solo-computer" : ""].join(" ")}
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
    <ViaggioContext.Provider value={trip}>
    <main
      ref={pagina}
      className={`viaggio in-${aperta}`}
      onTouchStart={ditoGiu}
      onTouchEnd={ditoSu}
      onTouchCancel={ditoVia}
      onClickCapture={nonUnTocco}
    >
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
      <nav className="schede" aria-label="Sezioni del viaggio" ref={barra}>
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
      <Apre aperta={editing}>
        <section className="sezione">
          <form className="trip-form" onSubmit={handleSave}>
            <CampiViaggio modulo={modulo} />
            <button type="submit">Salva</button>
            <button type="button" onClick={() => setEditing(false)}>Annulla</button>
          </form>
        </section>
      </Apre>

      {/* ---------- Qui React Router mette la scheda scelta ---------- */}
      {/* Da Spese e Valigia, la strada per tornare ad Altro (dove sei lo dice già l'onda in basso) */}
      {nomePagina && DENTRO_ALTRO.includes(aperta) && aperta !== "altro" && (
        <Link to="altro" className="pagina-indietro">
          <Icona nome="indietro" size={18} />
          Altro
        </Link>
      )}

      {/* Sul telefono, nelle cinque schede: il carosello. Altrove (Spese, Documenti, computer): la pagina e basta */}
      {inCarosello ? (
        <div className="carosello" ref={carosello}>
          {ORDINE.map((p, i) => montate.includes(p) && (
            <div
              key={p + (chiavi[p] ?? "")}
              className={`carosello-scheda scheda-${p}${i === iAperta ? " attiva" : ""}`}
              style={{ "--posto": i - iAperta } as React.CSSProperties}
              inert={i !== iAperta}
            >
              <SchedaCarosello path={p} />
            </div>
          ))}
        </div>
      ) : (
        <Protezione percorso={location.pathname}><Outlet /></Protezione>
      )}

      {/* La prima volta che apri una scheda: a cosa serve (key: ogni scheda ha il suo) */}
      {pezzi.length === 4 && <Suggerimento key={aperta} scheda={aperta} />}
    </main>
    </ViaggioContext.Provider>
  );
}

export default TripDetailPage;