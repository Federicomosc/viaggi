import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { Allegato, Booking, BookingType, Stop } from "../lib/types";
import Icona from "../components/Icona";
import Allegati, { LinkPrenotazione } from "../components/Allegati";
import { mandaFile } from "../lib/file";
import LeggiPrenotazione, { type Letta } from "../components/LeggiPrenotazione";
import { avvisa } from "../lib/avvisi";
import Scende from "../components/Scende";
import { useLargo } from "../lib/useLargo";
import "./Panoramica.css";
import { Campo, nota } from "./Panoramica";
import { giorniTra, giornoBreve, giornoDopo, giornoLungo, notti, oggi, oraAdesso, periodo } from "../lib/date";
import { daVenire, momenti, type Momento } from "../lib/momenti";
import { carica, useFallisce, elimina, invia, useModulo } from "../lib/api";
import { copiaCodice } from "../lib/copia";
import { hotelDi } from "../lib/tappe";
import "./Booking.css";
import { eliminaConAnnulla } from "../lib/avvisi";
import { indicazioni } from "../lib/posti";
import Sagome from "../components/Sagome";

// I tipi di prenotazione: il nome del filtro, quello del modulo e un esempio
const TIPI: { tipo: BookingType; nome: string; uno: string; esempio: string }[] = [
  { tipo: "volo", nome: "Voli", uno: "Volo", esempio: "AZ 784" },
  { tipo: "hotel", nome: "Hotel", uno: "Hotel", esempio: "Gracery" },
  { tipo: "treno", nome: "Treni", uno: "Treno", esempio: "Nozomi 21, carrozza 7" },
  { tipo: "altro", nome: "Altro", uno: "Altro", esempio: "Museo Ghibli" },
];

// Una riga dell'agenda. Quasi sempre è una prenotazione;
// l'hotel invece fa due righe: il giorno del check-in e quello del check-out.
type Riga = Momento;   // una riga della lista è un momento: partenza, check-in o check-out

function Bookings() {
  const trip = useViaggio();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [pronto, setPronto] = useState(false);   // false finché la lista non arriva: intanto le sagome grigie
  const [stops, setStops] = useState<Stop[]>([]);   // per sapere dove manca l'hotel
  const [allegati, setAllegati] = useState<Allegato[]>([]);   // i biglietti di tutte le prenotazioni
  const [filtro, setFiltro] = useState<BookingType | null>(null);    // null = Tutte
  // Dalla fila "Aggiungi" della Panoramica arrivi col tipo già scelto: il modulo è aperto, in cima
  const location = useLocation();
  const navigate = useNavigate();
  const chiesto: BookingType | undefined = location.state?.aggiungi;
  const [aggiungo, setAggiungo] = useState<BookingType | null>(chiesto ?? null); // il tipo nel modulo aperto
  const [inCima, setInCima] = useState(!!chiesto);                  // il modulo nuovo sta in cima, non in fondo
  const daHome = useRef(!!chiesto);                                  // aperto dalla Home: Annulla ti riporta lì
  const [chiudo, setChiudo] = useState<false | "annulla" | "salva">(false); // il modulo sta risalendo (components/Scende)
  const [aperta, setAperta] = useState<string | null>(null);         // la riga aperta
  const [torna, setTorna] = useState<number | null>(null);           // appena tornata "da prenotare" (id): la colonna si apre piano
  const [chiude, setChiude] = useState<string | null>(null);         // la riga che si sta chiudendo (per 0,35 s)
  const finita = useRef(0);
  const largo = useLargo();
  const [modifico, setModifico] = useState<number | null>(null);     // la prenotazione che sto modificando (id)
  const [copiato, setCopiato] = useState<number | null>(null);       // il codice appena copiato (id)
  // I campi del modulo: hanno gli stessi nomi che usa il server
  const vuoto = {
    title: "", date: trip.start, end_date: "", code: "", origin: "", destination: "", depart_time: "",
    arrive_time: "", place: "", origin_city: "", destination_city: "", duration: "", baggage: "", link: "",
  };
  const [giaPrenotata, setGiaPrenotata] = useState(true);   // la spunta "Già prenotata" nel modulo
  // Lette da una mail: quelle che vengono dopo quella nel modulo (andata e ritorno...), e il PDF/foto da allegare
  const [coda, setCoda] = useState<Letta[]>([]);
  const [biglietto, setBiglietto] = useState<File | null>(null);
  const { valori, setValori, campo } = useModulo(vuoto);
  const fallisce = useFallisce();

  useEffect(() => {
    carica(`/api/trips/${trip.id}/bookings`).then((b) => { setBookings(b); setPronto(true); }).catch(fallisce);
    carica(`/api/trips/${trip.id}/stops`).then(setStops).catch(fallisce);
    carica(`/api/trips/${trip.id}/allegati`).then(setAllegati).catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)
  // Quello che chiede la Panoramica vale una volta: se ricarichi la pagina, il modulo non si riapre
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const ricaricaAllegati = () => carica(`/api/trips/${trip.id}/allegati`).then(setAllegati);

  // Apro il modulo vuoto, per quel tipo
  // (per l'hotel che manca in una città, con le date di quella città già messe)
  function apriModulo(tipo: BookingType, da = trip.start, a = "") {
    setChiudo(false);
    setAggiungo(tipo);
    setModifico(null);
    setValori({ ...vuoto, date: da, end_date: a });
    setGiaPrenotata(true);
  }

  // Apro il modulo su una prenotazione che c'è già, con dentro i suoi valori.
  // ?? "": dove il valore manca (null) metto un campo vuoto
  function apriModifica(b: Booking) {
    setChiudo(false);
    setModifico(b.id);
    setAggiungo(b.type);
    setValori({
      title: b.title,
      date: b.date,
      end_date: b.end_date ?? "",
      code: b.code ?? "",
      origin: b.origin ?? "",
      destination: b.destination ?? "",
      depart_time: b.depart_time ?? "",
      arrive_time: b.arrive_time ?? "",
      place: b.place ?? "",
      origin_city: b.origin_city ?? "",
      destination_city: b.destination_city ?? "",
      duration: b.duration ?? "",
      baggage: b.baggage ?? "",
      link: b.link ?? "",
    });
    setGiaPrenotata(b.prenotato);
  }

  // Una prenotazione letta dalla mail: la metto nel modulo, da controllare
  function mettiLetta({ type, ...campi }: Letta) {
    setAggiungo(type);
    setValori({ ...vuoto, ...campi });
    setGiaPrenotata(true);
  }
  function lette(tutte: Letta[], file: File | null) {
    mettiLetta(tutte[0]);
    setCoda(tutte.slice(1));
    setBiglietto(file);
    avvisa(tutte.length > 1 ? `Ho trovato ${tutte.length} prenotazioni: controlla la prima e salva` : "Fatto: controlla i campi e salva");
  }

  // Il modulo risale piano; solo alla fine (fineChiusura) sparisce davvero
  function chiudiModulo() {
    setChiudo("annulla");
  }
  function fineChiusura() {
    if (chiudo === "salva" && !largo) setAperta(null);   // sul computer resta aperto il biglietto appena salvato
    setInCima(false);
    setAggiungo(null);
    setModifico(null);
    setChiudo(false);
    setCoda([]);
    setBiglietto(null);
  }
  function annulla() {
    // aperto dalla Home: torni alla Home, come se non fossi mai venuto qui
    if (daHome.current) {
      daHome.current = false;
      navigate(-1);
      return;
    }
    chiudiModulo();
  }

  // Salva il modulo: se sto modificando una prenotazione uso PUT, altrimenti POST per crearne una nuova
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const dati = { type: aggiungo, ...valori, prenotato: giaPrenotata };
    const salvata = modifico
      ? await invia<Booking>(`/api/bookings/${modifico}`, "PUT", dati)
      : await invia<Booking>(`/api/trips/${trip.id}/bookings`, "POST", dati);
    if (!salvata) return;
    // tolgo la versione vecchia (se c'era) e metto quella salvata; l'ordine lo fa l'agenda
    setBookings((prima) => [...prima.filter((x) => x.id !== salvata.id), salvata]);
    // Letta da un PDF o una foto: il biglietto diventa anche l'allegato di questa prenotazione
    if (biglietto && !modifico && (await mandaFile(biglietto, trip.id, salvata.id))) ricaricaAllegati();
    // C'era un'altra prenotazione nella stessa mail: il modulo resta aperto con quella
    if (!modifico && coda.length > 0) {
      mettiLetta(coda[0]);
      setCoda(coda.slice(1));
      return;
    }
    daHome.current = false;
    setChiudo("salva");
  }

  // Hotel: apre le mappe con le indicazioni per arrivarci (cerca nome + zona)
  const portamiLi = (b: Booking) =>
    b.type === "hotel" && (
      <a className="allegato allegato-nuovo portami" href={indicazioni([b.title, b.place].filter(Boolean).join(", "))} target="_blank" rel="noreferrer">
        <Icona nome="luogo" size={16} /> Portami lì
      </a>
    );

  function handleDelete(b: Booking, bottone?: Element) {
    setAperta(null);
    eliminaConAnnulla(`Eliminata "${b.title}"`,
      () => setBookings((prima) => prima.filter((x) => x.id !== b.id)),
      () => setBookings((prima) => [...prima, b]),
      () => elimina(`/api/bookings/${b.id}`), bottone);
  }

  // La spunta "prenotata": salvo la prenotazione così com'è, cambiando solo quello
  // `attesa`: salvo subito, ma cambio la riga solo quando l'animazione della spunta è finita (Prenotazione)
  async function segna(b: Booking, prenotato: boolean, attesa = 0) {
    const [salvata] = await Promise.all([
      invia<Booking>(`/api/bookings/${b.id}`, "PUT", { ...b, prenotato }),
      new Promise((fatto) => window.setTimeout(fatto, attesa)),
    ]);
    if (!salvata) return false;
    setBookings((prima) => prima.map((x) => (x.id === salvata.id ? salvata : x)));
    // Torna "da prenotare": la colonna del cerchio si apre piano (Booking.css, .svela)
    if (!prenotato) {
      setTorna(b.id);
      window.setTimeout(() => setTorna(null), 600);
    }
    return true;
  }

  // Apre o chiude una riga: quella che si chiude resta ancora un attimo, mentre i suoi bottoni risalgono piano
  function apri(k: string) {
    if (largo) return setAperta(k);
    if (aperta) {
      setChiude(aperta);
      clearTimeout(finita.current);
      finita.current = window.setTimeout(() => setChiude(null), 350);
    }
    setAperta(aperta === k ? null : k);
  }

  async function copia(b: Booking) {
    if (b.code && (await copiaCodice(b.code))) {
      setCopiato(b.id);
      setTimeout(() => setCopiato(null), 2000);   // dopo 2 secondi torna a dire "Codice"
    }
  }

  // Tutte le righe, in ordine di giorno e di ora
  const righe = momenti(bookings);

  // Il prossimo: la prima riga non ancora passata (e prenotata davvero). La sua ora è rossa.
  const prossima = daVenire(righe.filter((r) => r.b.prenotato), oggi(), oraAdesso())[0];

  // Le città dove dormi almeno una notte ma non hai ancora un hotel
  const senzaHotel = stops.filter((s) => s.start < s.end && !hotelDi(s, bookings));

  // Quello che si vede col filtro scelto, diviso per giorno
  const visibili = righe.filter((r) => !filtro || r.b.type === filtro);
  const mancano = !filtro || filtro === "hotel" ? senzaHotel : [];
  const giorni = [...new Set([...visibili.map((r) => r.data), ...mancano.map((s) => s.start)])].sort();

  const chiave = (r: Riga) => `${r.b.id}-${r.fase ?? ""}`;
  // Sul computer (da 1200 px) c'è sempre un biglietto aperto a destra: quello toccato, se no il prossimo
  const scelta = righe.find((r) => chiave(r) === aperta) ?? prossima ?? righe[0];
  const apertaOra = largo && scelta ? chiave(scelta) : aperta;

  const tipiPresenti = TIPI.filter(({ tipo }) => bookings.some((b) => b.type === tipo));

  // Il modulo di una prenotazione, uguale per aggiungerne una nuova e per modificarla.
  // Sta in fondo alla pagina quando aggiungi, sotto la riga quando modifichi.
  function modulo() {
    return (
      <Scende via={!!chiudo} onFine={fineChiusura} porta>
      <form className="trip-form modulo" onSubmit={handleSave}>
        {!modifico && (coda.length > 0
          ? <p className="leggi-nota">Dalla stessa mail ce {coda.length === 1 ? "n'è un'altra" : `ne sono altre ${coda.length}`}: dopo Salva arriva qui</p>
          : !biglietto && <LeggiPrenotazione tripId={trip.id} onLetta={lette} />)}
        {/* Che cosa aggiungi: cambia i campi qui sotto */}
        <fieldset className="gruppi">
          <legend>Cosa hai prenotato?</legend>
          <div className="gruppi-scelte">
            {TIPI.map(({ tipo, uno }) => (
              <button key={tipo} type="button" className="filtro"
                aria-pressed={aggiungo === tipo} onClick={() => setAggiungo(tipo)}>
                {uno}
              </button>
            ))}
          </div>
        </fieldset>
        <label>
          {aggiungo === "volo" ? "Numero del volo" : aggiungo === "hotel" ? "Nome dell'hotel" : "Nome"}
          <input {...campo("title")}
            placeholder={TIPI.find((t) => t.tipo === aggiungo)?.esempio} required />   {/* niente autoFocus: prima vedi tutto il modulo */}
        </label>
        {aggiungo === "hotel" ? (
          <>
            <div className="modulo-coppia">
              <label>
                Check-in
                <input type="date" min={trip.start} max={trip.end}
                  {...campo("date")} required />
              </label>
              <label>
                Check-out
                <input type="date" min={valori.date} max={trip.end}
                  {...campo("end_date")} />
              </label>
            </div>
            <div className="modulo-coppia">
              <label>
                Ora del check-in
                <input type="time" {...campo("depart_time")} />
              </label>
              <label>
                Ora del check-out
                <input type="time" {...campo("arrive_time")} />
              </label>
            </div>
            <label>
              Zona (facoltativa)
              <input {...campo("place")} placeholder="Shinjuku" />
            </label>
          </>
        ) : (
          <label>
            Data
            <input type="date" min={trip.start} max={trip.end}
              {...campo("date")} required />
          </label>
        )}
        {/* Tratta e orari: solo per voli e treni */}
        {(aggiungo === "volo" || aggiungo === "treno") && (
          <>
            <div className="modulo-coppia">
              <label>
                Da
                <input {...campo("origin")}
                  placeholder={aggiungo === "volo" ? "FCO" : "Tokyo"} />
              </label>
              <label>
                A
                <input {...campo("destination")}
                  placeholder={aggiungo === "volo" ? "HND" : "Kyoto"} />
              </label>
            </div>
            {/* Per i voli i codici degli aeroporti non dicono la città: la chiedo */}
            {aggiungo === "volo" && (
              <div className="modulo-coppia">
                <label>
                  Città di partenza
                  <input {...campo("origin_city")} placeholder="Roma" />
                </label>
                <label>
                  Città di arrivo
                  <input {...campo("destination_city")} placeholder="Tokyo" />
                </label>
              </div>
            )}
            <div className="modulo-coppia">
              <label>
                Partenza
                <input type="time" {...campo("depart_time")} />
              </label>
              <label>
                Arrivo
                <input type="time" {...campo("arrive_time")} />
              </label>
            </div>
            {/* Per i voli la durata la scrivi tu: coi fusi orari non si può calcolare */}
            {aggiungo === "volo" && (
              <div className="modulo-coppia">
                <label>
                  Durata
                  <input {...campo("duration")} placeholder="13h 25m" />
                </label>
                <label>
                  Bagaglio
                  <input {...campo("baggage")} placeholder="23 kg" />
                </label>
              </div>
            )}
          </>
        )}
        {aggiungo === "altro" && (
          <label>
            Ora (facoltativa)
            <input type="time" {...campo("depart_time")} />
          </label>
        )}
        <label>
          Codice (facoltativo)
          <input {...campo("code")} />
        </label>
        <label>
          Link alla prenotazione (facoltativo)
          <input {...campo("link")} type="url" inputMode="url" placeholder="https://www.booking.com/..." />
        </label>
        <label className="modulo-spunta">
          <input type="checkbox" checked={giaPrenotata} onChange={(e) => setGiaPrenotata(e.target.checked)} />
          Già prenotata
        </label>
        <div className="modulo-bottoni">
          <button type="submit">Salva</button>
          <button type="button" className="secondario" onClick={annulla}>Annulla</button>
        </div>
      </form>
      </Scende>
    );
  }

  const moduloInCima = inCima && aggiungo && !modifico;

  // Una prenotazione nell'elenco: la riga, i suoi biglietti e, se aperta, i bottoni
  const voce = (r: Riga) => {
    const k = chiave(r);
    const qui = apertaOra === k;
    const via = !qui && chiude === k;   // si sta chiudendo
    return (
    <li key={k} className="riga-voce">
      <Prenotazione
        r={r}
        prossima={r === prossima}
        aperta={apertaOra === chiave(r)}
        copiato={copiato === r.b.id}
        onApri={() => apri(k)}
        onCopia={() => copia(r.b)}
        onSegna={() => segna(r.b, true, 850)}
        torna={torna === r.b.id}
      />
      {/* I biglietti: si vedono sempre (l'hotel solo il giorno del check-in); "Allega" a riga aperta */}
      {r.fase !== "check-out" && modifico !== r.b.id && (
        <div className={via ? "riga-allegati chiude" : "riga-allegati"}>
          <LinkPrenotazione url={r.b.link} />
          <Allegati tripId={trip.id} bookingId={r.b.id} allegati={allegati.filter((a) => a.booking_id === r.b.id)}
            aggiungi={qui || via} cambiati={ricaricaAllegati} />
          {(qui || via) && portamiLi(r.b)}
        </div>
      )}
      {/* Sotto la riga aperta: il modulo se la sto modificando, altrimenti i bottoni */}
      {(qui || via) &&
        (modifico === r.b.id && qui ? (
          modulo()
        ) : (
          <div className={via ? "azioni chiude" : "azioni"}>
            {r.b.prenotato && <button onClick={() => segna(r.b, false)}>Da prenotare</button>}
            <button className="modifica" onClick={() => apriModifica(r.b)}>Modifica</button>
            <button onClick={(e) => handleDelete(r.b, e.currentTarget)}>Elimina</button>
          </div>
        ))}
    </li>
    );
  };

  if (!pronto) return <Sagome righe={3} />;

  return (
    <>
      {moduloInCima && <section className="sezione">{modulo()}</section>}

      {/* I filtri: Tutte, poi un tipo alla volta, col numero di prenotazioni */}
      {tipiPresenti.length > 0 && (
        <section className="sezione filtri-sezione">
          <div className="filtri">
            <button className="filtro" aria-pressed={filtro === null} onClick={() => setFiltro(null)}>
              Tutte
            </button>
            {tipiPresenti.map(({ tipo, nome }) => (
              <button key={tipo} className="filtro" aria-pressed={filtro === tipo} onClick={() => setFiltro(tipo)}>
                {nome} {bookings.filter((b) => b.type === tipo).length}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Sul computer (da 1200 px): il biglietto scelto, aperto in grande a destra */}
      {largo && scelta && (
        <aside className="pannello-destra biglietto-aperto">
          <section className="sezione">
            <div className="carta">
              <div className="carta-banda">
                <Icona nome={scelta.b.type} size={18} />
                <span className="carta-tipo">{tipoDi(scelta)}</span>
                <span className="carta-data">{giornoLungo(scelta.data).toLowerCase()}</span>
              </div>
              {scelta.b.origin && scelta.b.destination ? (
                <div className="carta-tratta">
                  <Campo etichetta={["Partenza", scelta.b.origin_city].filter(Boolean).join(", ")} valore={scelta.b.origin} ora={scelta.b.depart_time}
                    piccolo={Math.max(scelta.b.origin.length, scelta.b.destination.length) > 6} />
                  <span className="carta-puntini"><Icona nome={scelta.b.type} size={16} /></span>
                  <Campo etichetta={["Arrivo", scelta.b.destination_city].filter(Boolean).join(", ")} valore={scelta.b.destination} ora={scelta.b.arrive_time}
                    piccolo={Math.max(scelta.b.origin.length, scelta.b.destination.length) > 6} destra />
                </div>
              ) : (
                <div className="carta-tratta">
                  <Campo etichetta={scelta.b.place ?? TIPI.find((t) => t.tipo === scelta.b.type)?.uno ?? ""} valore={scelta.b.title} piccolo />
                </div>
              )}
              {nota(scelta.b) && <p className="carta-nota">{nota(scelta.b)}</p>}
              {scelta.b.type === "hotel" && scelta.b.end_date && (
                <div className="carta-tratta">
                  <Campo etichetta={`Check-in, ${giornoBreve(scelta.b.date)}`} valore={scelta.b.depart_time ? `dalle ${scelta.b.depart_time}` : giornoBreve(scelta.b.date)} piccolo />
                  <Campo etichetta={`Check-out, ${giornoBreve(scelta.b.end_date)}`} valore={scelta.b.arrive_time ? `entro le ${scelta.b.arrive_time}` : notti(giorniTra(scelta.b.date, scelta.b.end_date))} piccolo destra />
                </div>
              )}
              {scelta.b.type !== "hotel" && (scelta.b.duration || scelta.b.title !== titoloDi(scelta)) && (
                <div className="carta-tratta">
                  {scelta.b.title !== titoloDi(scelta) && <Campo etichetta={scelta.b.type === "volo" ? "Volo" : "Treno"} valore={scelta.b.title} piccolo />}
                  {scelta.b.duration && <Campo etichetta="Durata" valore={scelta.b.duration} piccolo destra />}
                </div>
              )}
              {!scelta.b.prenotato && (
                <div className="carta-codice">
                  <span className="carta-codice-testo">
                    <span className="da-prenotare">Da prenotare</span>
                  </span>
                  <button className="copia" onClick={() => segna(scelta.b, true)}>
                    <Icona nome="fatto" size={16} />
                    Prenotata
                  </button>
                </div>
              )}
              {scelta.b.prenotato && scelta.b.code && (
                <div className="carta-codice">
                  <span className="carta-codice-testo">
                    <span className="piccolo">Codice prenotazione</span>
                    <span className="codice">{scelta.b.code}</span>
                  </span>
                  <button className="copia" onClick={() => copia(scelta.b)}>
                    <Icona nome={copiato === scelta.b.id ? "fatto" : "copia"} size={16} />
                    {copiato === scelta.b.id ? "Copiato!" : "Copia"}
                  </button>
                </div>
              )}
            </div>
          </section>
          <section className="sezione">
            <div className="sezione-testa"><h2>Biglietti e documenti</h2></div>
            <div className="riga-link">
              <LinkPrenotazione url={scelta.b.link} />
              <Allegati tripId={trip.id} bookingId={scelta.b.id} allegati={allegati.filter((a) => a.booking_id === scelta.b.id)}
                aggiungi cambiati={ricaricaAllegati} />
              {portamiLi(scelta.b)}
            </div>
            <div className="azioni">
              {scelta.b.prenotato && <button onClick={() => segna(scelta.b, false)}>Da prenotare</button>}
              <button className="modifica" onClick={() => apriModifica(scelta.b)}>Modifica</button>
              <button onClick={() => handleDelete(scelta.b)}>Elimina prenotazione</button>
            </div>
          </section>
        </aside>
      )}

      {giorni.map((g) => (
        <section key={g} className="sezione giorno-agenda">
          <h2 className="agenda-giorno-titolo">{giornoLungo(g)}</h2>

          <ul className="righe">
            {visibili.filter((r) => r.data === g).map(voce)}
          </ul>

          {/* Le città senza hotel: una riga tratteggiata nel giorno in cui ci arrivi */}
          {mancano.filter((s) => s.start === g).map((s) => (
            <button key={s.id} className="manca" onClick={() => apriModulo("hotel", s.start, s.end)}>
              <Icona nome="hotel" size={20} />
              <span className="manca-testo">
                <span className="manca-titolo">Manca l'hotel a {s.city}</span>
                <span className="manca-sotto">
                  {periodo(s.start, s.end, false)}, {notti(giorniTra(s.start, s.end))}
                </span>
              </span>
              <span className="manca-aggiungi">
                <Icona nome="piu" size={16} />
                Aggiungi
              </span>
            </button>
          ))}
        </section>
      ))}

      {!moduloInCima && <section className="sezione">
        {aggiungo && !modifico ? (
          modulo()
        ) : (
          <button className="vuota" onClick={() => apriModulo(filtro ?? "volo")}>
            <Icona nome="piu" size={18} />
            {bookings.length === 0 ? "Aggiungi un volo, un hotel o un treno" : "Aggiungi una prenotazione"}
          </button>
        )}
      </section>}
    </>
  );
}

// "Volo", "Hotel, check-in", "Treno"…
function tipoDi(r: Riga) {
  const nome = TIPI.find((t) => t.tipo === r.b.type)?.uno;
  return r.fase ? `${nome}, ${r.fase}` : nome;
}

// La riga grande: per voli e treni da dove a dove, per il resto il nome
function titoloDi({ b }: Riga) {
  const da = b.origin_city || b.origin;
  const a = b.destination_city || b.destination;
  if ((b.type === "volo" || b.type === "treno") && da && a) return `${da} – ${a}`;
  return b.type === "treno" ? b.title.split(",")[0] : b.title;
}

// La riga piccola: "AZ 784, arriva domenica alle 07:30", "Shinjuku, 4 notti"
function dettaglioDi({ b, fase }: Riga) {
  if (b.type === "hotel") {
    const n = fase === "check-in" && b.end_date ? notti(giorniTra(b.date, b.end_date)) : "";
    return [b.place, n].filter(Boolean).join(", ");
  }
  if (b.type === "altro") return b.place ?? "";
  // Si arriva prima dell'ora in cui si parte? Allora è il giorno dopo (i voli lunghi)
  const domani = b.depart_time && b.arrive_time && b.arrive_time < b.depart_time;
  const arrivo = b.arrive_time &&
    (domani ? `arriva ${giornoLungo(giornoDopo(b.date)).split(" ")[0].toLowerCase()} alle ${b.arrive_time}` : `arriva alle ${b.arrive_time}`);
  // Il nome ("AZ 784", "Nozomi 21, carrozza 7"), se non è già nella riga grande
  const nome = titoloDi({ b, data: b.date, ora: null }) === b.title ? "" : b.title;
  return [nome, arrivo].filter(Boolean).join(", ");
}

type PrenotazioneProps = {
  r: Riga;
  prossima: boolean;
  aperta: boolean;
  copiato: boolean;
  onApri: () => void;
  onCopia: () => void;
  onSegna: () => Promise<boolean>;
  torna: boolean;
};

// Una riga: l'ora a sinistra, cosa al centro, il codice a destra dietro ai puntini
function Prenotazione({ r, prossima, aperta, copiato, onApri, onCopia, onSegna, torna }: PrenotazioneProps) {
  const dettaglio = dettaglioDi(r);
  const ora = <span className={prossima ? "prenotazione-ora prenotazione-ora-rossa" : "prenotazione-ora"}>{r.ora}</span>;
  // La spunta appena toccata: salvo subito, e intanto
  // 1 il cerchio si riempie e la spunta si disegna; 2 (subito dopo) la colonna si chiude verso destra
  const [fase, setFase] = useState(0);
  async function spunta() {
    setFase(1);
    window.setTimeout(() => setFase(2), 380);
    await onSegna();
    setFase(0);   // salvata: la colonna non c'è più; non salvata: il cerchio torna com'era
  }

  // Il check-out è solo un promemoria: una riga grigia, piccola, senza codice
  if (r.fase === "check-out") {
    return (
      <button className="prenotazione-uscita" aria-expanded={aperta} onClick={onApri}>
        {ora}
        <Icona nome="hotel" size={15} />
        Check-out, {r.b.title}
      </button>
    );
  }

  return (
    <div className={fase === 2 ? "prenotazione segnata" : torna ? "prenotazione svela" : "prenotazione"}>
      <button className="prenotazione-corpo" aria-expanded={aperta} onClick={onApri}>
        {/* Senza orario, al posto dell'ora: l'icona del tipo, grande, in un tondo */}
        {r.ora ? ora : <span className="prenotazione-ora prenotazione-icona"><span><Icona nome={r.b.type} size={22} /></span></span>}
        <span className="prenotazione-testo">
          <span className="prenotazione-tipo">
            {r.ora && <Icona nome={r.b.type} size={15} />}
            {tipoDi(r)}
            {prossima && <span className="il-prossimo">Il prossimo</span>}
            {!r.b.prenotato && <span className="da-prenotare">Da prenotare</span>}
          </span>
          <span className="prenotazione-titolo">{titoloDi(r)}</span>
          {dettaglio && <span className="prenotazione-dettaglio">{dettaglio}</span>}
        </span>
        {/* la freccina: dice che si può aprire, e si gira quando è aperta */}
        <span className="prenotazione-apri" aria-hidden="true"><Icona nome="avanti" size={16} /></span>
      </button>

      {/* Da prenotare: al posto del codice, la spunta per dire "fatto, l'abbiamo prenotata" */}
      {!r.b.prenotato && (
        <button className="prenotazione-codice prenotazione-spunta" disabled={fase > 0} aria-label={`Segna "${r.b.title}" come prenotata`}
          onClick={spunta}>
          <span className={fase ? "spunta-vuota spunta-piena" : "spunta-vuota"} aria-hidden="true">
            {/* la spunta disegnata come un tratto di penna (pathLength 1: la CSS la fa comparire da 0 a 1) */}
            <svg viewBox="0 0 24 24" width="16" height="16"><path d="M5 12.5l4.5 4.5L19 7" pathLength="1" /></svg>
          </span>
          <span className="piccolo">{fase ? "Prenotata!" : "Prenotata?"}</span>
        </button>
      )}
      {r.b.prenotato && r.b.code && (
        <button className="prenotazione-codice" onClick={onCopia} aria-label={`Copia il codice ${r.b.code}`}>
          <span className="codice">{r.b.code}</span>
          <span className="piccolo">
            <Icona nome={copiato ? "fatto" : "copia"} size={13} />
            {copiato ? "Copiato!" : "Copia"}
          </span>
        </button>
      )}
    </div>
  );
}

export default Bookings;
