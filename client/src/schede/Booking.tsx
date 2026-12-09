import { useEffect, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router";
import type { Allegato, Booking, BookingType, Stop, Trip } from "../lib/types";
import Icona from "../components/Icona";
import Allegati from "../components/Allegati";
import { giorniTra, giornoDopo, giornoLungo, notti, oggi, periodo } from "../lib/date";
import { carica, elimina, invia, useModulo } from "../lib/api";
import { copiaCodice } from "../lib/copia";
import { hotelDi } from "../lib/tappe";
import "./Booking.css";

// I tipi di prenotazione: il nome del filtro, quello del modulo e un esempio
const TIPI: { tipo: BookingType; nome: string; uno: string; esempio: string }[] = [
  { tipo: "volo", nome: "Voli", uno: "Volo", esempio: "AZ 784" },
  { tipo: "hotel", nome: "Hotel", uno: "Hotel", esempio: "Gracery" },
  { tipo: "treno", nome: "Treni", uno: "Treno", esempio: "Nozomi 21, carrozza 7" },
  { tipo: "altro", nome: "Altro", uno: "Altro", esempio: "Museo Ghibli" },
];

// Una riga dell'agenda. Quasi sempre è una prenotazione;
// l'hotel invece fa due righe: il giorno del check-in e quello del check-out.
type Riga = { b: Booking; data: string; ora: string | null; fase?: "check-in" | "check-out" };

function Bookings() {
  const trip = useOutletContext<Trip>();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [stops, setStops] = useState<Stop[]>([]);   // per sapere dove manca l'hotel
  const [allegati, setAllegati] = useState<Allegato[]>([]);   // i biglietti di tutte le prenotazioni
  const [filtro, setFiltro] = useState<BookingType | null>(null);    // null = Tutte
  // Dalla fila "Aggiungi" della Panoramica arrivi col tipo già scelto: il modulo è aperto, in cima
  const location = useLocation();
  const navigate = useNavigate();
  const chiesto: BookingType | undefined = location.state?.aggiungi;
  const [aggiungo, setAggiungo] = useState<BookingType | null>(chiesto ?? null); // il tipo nel modulo aperto
  const [inCima, setInCima] = useState(!!chiesto);                  // il modulo nuovo sta in cima, non in fondo
  const [aperta, setAperta] = useState<string | null>(null);         // la riga aperta
  const [modifico, setModifico] = useState<number | null>(null);     // la prenotazione che sto modificando (id)
  const [copiato, setCopiato] = useState<number | null>(null);       // il codice appena copiato (id)
  // I campi del modulo: hanno gli stessi nomi che usa il server
  const vuoto = {
    title: "", date: trip.start, end_date: "", code: "", origin: "", destination: "", depart_time: "",
    arrive_time: "", place: "", origin_city: "", destination_city: "", duration: "", baggage: "",
  };
  const { valori, setValori, campo } = useModulo(vuoto);

  useEffect(() => {
    carica(`/api/trips/${trip.id}/bookings`).then(setBookings);
    carica(`/api/trips/${trip.id}/stops`).then(setStops);
    carica(`/api/trips/${trip.id}/allegati`).then(setAllegati);
  }, [trip.id]);
  // Quello che chiede la Panoramica vale una volta: se ricarichi la pagina, il modulo non si riapre
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const ricaricaAllegati = () => carica(`/api/trips/${trip.id}/allegati`).then(setAllegati);

  // Apro il modulo vuoto, per quel tipo
  // (per l'hotel che manca in una città, con le date di quella città già messe)
  function apriModulo(tipo: BookingType, da = trip.start, a = "") {
    setAggiungo(tipo);
    setModifico(null);
    setValori({ ...vuoto, date: da, end_date: a });
  }

  // Apro il modulo su una prenotazione che c'è già, con dentro i suoi valori.
  // ?? "": dove il valore manca (null) metto un campo vuoto
  function apriModifica(b: Booking) {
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
    });
  }

  function chiudiModulo() {
    setInCima(false);
    setAggiungo(null);
    setModifico(null);
  }

  // Salva il modulo: se sto modificando una prenotazione uso PUT, altrimenti POST per crearne una nuova
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const dati = { type: aggiungo, ...valori };
    const salvata = modifico
      ? await invia<Booking>(`/api/bookings/${modifico}`, "PUT", dati)
      : await invia<Booking>(`/api/trips/${trip.id}/bookings`, "POST", dati);
    if (!salvata) return;
    // tolgo la versione vecchia (se c'era) e metto quella salvata; l'ordine lo fa l'agenda
    setBookings((prima) => [...prima.filter((x) => x.id !== salvata.id), salvata]);
    chiudiModulo();
    setAperta(null);
  }

  async function handleDelete(b: Booking) {
    if (!confirm(`Eliminare "${b.title}"?`)) return;
    if (!(await elimina(`/api/bookings/${b.id}`))) return;
    setBookings((prima) => prima.filter((x) => x.id !== b.id));
    setAperta(null);
  }

  async function copia(b: Booking) {
    if (b.code && (await copiaCodice(b.code))) {
      setCopiato(b.id);
      setTimeout(() => setCopiato(null), 2000);   // dopo 2 secondi torna a dire "Codice"
    }
  }

  // Tutte le righe, in ordine di giorno e di ora
  const righe: Riga[] = bookings
    .flatMap((b): Riga[] =>
      b.type === "hotel" && b.end_date
        ? [
            { b, data: b.date, ora: b.depart_time, fase: "check-in" },
            { b, data: b.end_date, ora: b.arrive_time, fase: "check-out" },
          ]
        : [{ b, data: b.date, ora: b.depart_time }]
    )
    .sort((x, y) => (x.data + (x.ora ?? "")).localeCompare(y.data + (y.ora ?? "")));

  // Il prossimo: la prima riga da oggi in poi. La sua ora è rossa.
  const prossima = righe.find((r) => r.data >= oggi());

  // Le città dove dormi almeno una notte ma non hai ancora un hotel
  const senzaHotel = stops.filter((s) => s.start < s.end && !hotelDi(s, bookings));

  // Quello che si vede col filtro scelto, diviso per giorno
  const visibili = righe.filter((r) => !filtro || r.b.type === filtro);
  const mancano = !filtro || filtro === "hotel" ? senzaHotel : [];
  const giorni = [...new Set([...visibili.map((r) => r.data), ...mancano.map((s) => s.start)])].sort();

  const chiave = (r: Riga) => `${r.b.id}-${r.fase ?? ""}`;
  const tipiPresenti = TIPI.filter(({ tipo }) => bookings.some((b) => b.type === tipo));

  // Il modulo di una prenotazione, uguale per aggiungerne una nuova e per modificarla.
  // Sta in fondo alla pagina quando aggiungi, sotto la riga quando modifichi.
  function modulo() {
    return (
      <form className="trip-form modulo" onSubmit={handleSave}>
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
            placeholder={TIPI.find((t) => t.tipo === aggiungo)?.esempio} required autoFocus />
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
        <div className="modulo-bottoni">
          <button type="submit">Salva</button>
          <button type="button" className="secondario" onClick={chiudiModulo}>Annulla</button>
        </div>
      </form>
    );
  }

  const moduloInCima = inCima && aggiungo && !modifico;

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

      {giorni.map((g) => (
        <section key={g} className="sezione giorno-agenda">
          <h2 className="agenda-giorno-titolo">{giornoLungo(g)}</h2>

          <ul className="righe">
            {visibili.filter((r) => r.data === g).map((r) => (
              <li key={chiave(r)} className="riga-voce">
                <Prenotazione
                  r={r}
                  prossima={r === prossima}
                  aperta={aperta === chiave(r)}
                  copiato={copiato === r.b.id}
                  onApri={() => setAperta(aperta === chiave(r) ? null : chiave(r))}
                  onCopia={() => copia(r.b)}
                />
                {/* I biglietti: si vedono sempre (l'hotel solo il giorno del check-in); "Allega" a riga aperta */}
                {r.fase !== "check-out" && modifico !== r.b.id && (
                  <div className="riga-allegati">
                    <Allegati tripId={trip.id} bookingId={r.b.id} allegati={allegati.filter((a) => a.booking_id === r.b.id)}
                      aggiungi={aperta === chiave(r)} cambiati={ricaricaAllegati} />
                  </div>
                )}
                {/* Sotto la riga aperta: il modulo se la sto modificando, altrimenti i bottoni */}
                {aperta === chiave(r) &&
                  (modifico === r.b.id ? (
                    modulo()
                  ) : (
                    <div className="azioni">
                      <button className="modifica" onClick={() => apriModifica(r.b)}>Modifica</button>
                      <button onClick={() => handleDelete(r.b)}>Elimina prenotazione</button>
                    </div>
                  ))}
              </li>
            ))}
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
};

// Una riga: l'ora a sinistra, cosa al centro, il codice a destra dietro ai puntini
function Prenotazione({ r, prossima, aperta, copiato, onApri, onCopia }: PrenotazioneProps) {
  const dettaglio = dettaglioDi(r);
  const ora = <span className={prossima ? "prenotazione-ora prenotazione-ora-rossa" : "prenotazione-ora"}>{r.ora}</span>;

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
    <div className="prenotazione">
      <button className="prenotazione-corpo" aria-expanded={aperta} onClick={onApri}>
        {ora}
        <span className="prenotazione-testo">
          <span className="prenotazione-tipo">
            <Icona nome={r.b.type} size={15} />
            {tipoDi(r)}
            {prossima && <span className="il-prossimo">Il prossimo</span>}
          </span>
          <span className="prenotazione-titolo">{titoloDi(r)}</span>
          {dettaglio && <span className="prenotazione-dettaglio">{dettaglio}</span>}
        </span>
      </button>

      {r.b.code && (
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
