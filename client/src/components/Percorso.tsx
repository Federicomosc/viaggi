import { useState } from "react";
import { Link } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { Booking, Stop } from "../lib/types";
import Icona from "./Icona";
import { Apre } from "./Scende";
import { giorniTra, giornoLungo, notti, oggi, periodo, tempoDiViaggio } from "../lib/date";
import { elimina, invia, useModulo } from "../lib/api";
import { viaggioVerso } from "../lib/tappe";
import "./Percorso.css";
import { eliminaConAnnulla } from "../lib/avvisi";

// Il percorso del viaggio, come una linea della metro.
// Fino a 4 città la linea è orizzontale; da 5 in su verticale, una città sotto l'altra,
// perché in orizzontale non ci starebbero.
// Tra due città, il treno o il volo che le collega (se è tra le prenotazioni).
// Le tappe le tiene la Panoramica, che le usa anche per "Da sistemare":
// qui arrivano già, insieme alla funzione per cambiarle.
type Props = {
  bookings: Booking[];
  stops: Stop[];
  setStops: React.Dispatch<React.SetStateAction<Stop[]>>;
};

function Percorso({ bookings, stops, setStops }: Props) {
  const trip = useViaggio();
  const [aggiungo, setAggiungo] = useState(false);
  const [aperta, setAperta] = useState<number | null>(null);   // la tappa aperta (id)
  const { valori, setValori, campo } = useModulo({ city: "", start: trip.start, end: trip.end });

  // La nuova tappa comincia, di solito, il giorno in cui finisce l'ultima
  function apriModulo() {
    setAggiungo(true);
    setValori({ city: "", start: stops.at(-1)?.end ?? trip.start, end: trip.end });
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const nuova = await invia<Stop>(`/api/trips/${trip.id}/stops`, "POST", valori);
    if (!nuova) return;
    // aggiungo e riordino per data di arrivo
    setStops((prima) => [...prima, nuova].sort((a, b) => (a.start + a.end).localeCompare(b.start + b.end)));
    setAggiungo(false);
  }

  function handleDelete(s: Stop, bottone?: Element) {
    eliminaConAnnulla(`Tolta ${s.city} dal percorso`,
      () => setStops((prima) => prima.filter((x) => x.id !== s.id)),
      () => setStops((prima) => [...prima, s].sort((a, b) => (a.start + a.end).localeCompare(b.start + b.end))),
      () => elimina(`/api/stops/${s.id}`, "Non sono riuscito a toglierla. Riprova."), bottone);
  }

  // Il pallino rosso: la tappa dove sei oggi, o la prossima (a viaggio finito, nessuna)
  const adesso = stops.find((s) => s.end >= oggi());
  const orizzontale = stops.length <= 4;
  const tappaAperta = stops.find((s) => s.id === aperta);
  const apri = (s: Stop) => setAperta(aperta === s.id ? null : s.id);
  // Le date di una tappa: un giorno solo, oppure dal… al…
  const date = (s: Stop) => (s.start === s.end ? giornoLungo(s.start) : periodo(s.start, s.end, false));

  // Come arrivi in una città: per il treno la durata ("2h15"),
  // per il volo l'ora di partenza (la durata sbaglierebbe per via dei fusi orari)
  function spostamento(s: Stop) {
    const v = viaggioVerso(s, bookings);
    if (!v) return null;
    let testo = v.title;
    if (v.depart_time) testo = v.depart_time;
    if (v.type === "treno" && v.depart_time && v.arrive_time) testo = tempoDiViaggio(v.depart_time, v.arrive_time);
    return { tipo: v.type, testo };
  }

  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>Il percorso</h2>
        {stops.length > 0 && (
          <span className="conteggio a-destra">{stops.length === 1 ? "1 tappa" : `${stops.length} tappe`}</span>
        )}
      </div>

      {/* ---------- Fino a 4 città: la linea orizzontale ---------- */}
      {stops.length > 0 && orizzontale && (
        <div className="linea-scorre">
          <div className="linea" style={{ width: stops.length * 112 }}>
            <span className="linea-binario" style={{ width: (stops.length - 1) * 112 }} />
            {/* sopra la linea, tra una città e l'altra: come ci arrivi */}
            {stops.map((s, i) => {
              const sp = i > 0 ? spostamento(s) : null;
              return (
                sp && (
                  <span key={s.id} className="linea-viaggio" style={{ left: 11 + 112 * (i - 1) + 56 }}>
                    <Icona nome={sp.tipo} size={14} />
                    {sp.testo}
                  </span>
                )
              );
            })}
            <div className="linea-fermate">
              {stops.map((s) => (
                <button
                  key={s.id}
                  className="linea-fermata"
                  aria-expanded={aperta === s.id}
                  onClick={() => apri(s)}
                >
                  <span className={s.id === adesso?.id ? "fermata fermata-adesso" : "fermata"} aria-hidden="true" />
                  <span className="linea-citta">{s.city}</span>
                  <span className="linea-date">{date(s)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tocchi una città: puoi toglierla, o aggiungerne un'altra */}
      {orizzontale && tappaAperta && !aggiungo && (
        <div className="azioni percorso-azioni">
          <Link className="portami" to={`/trips/${trip.id}/citta/${encodeURIComponent(tappaAperta.city)}`}>
            <Icona nome="documento" size={16} /> Guida
          </Link>
          <button className="azione-neutra" onClick={apriModulo}>Aggiungi una città</button>
          <button onClick={() => handleDelete(tappaAperta)}>Togli {tappaAperta.city}</button>
        </div>
      )}

      {stops.length === 0 && !aggiungo && (
        <button className="vuota" onClick={apriModulo}>
          <Icona nome="piu" size={18} />
          Aggiungi la prima città
        </button>
      )}

      {/* ---------- Da 5 città in su: la linea verticale ---------- */}
      {stops.length > 0 && !orizzontale && (
        <ol className="percorso">
          {stops.map((s, i) => {
            const prossima = stops[i + 1];
            const viaggio = prossima && viaggioVerso(prossima, bookings);

            return (
              <li key={s.id} className="percorso-tappa">
                <button
                  className="percorso-riga"
                  aria-expanded={aperta === s.id}
                  onClick={() => apri(s)}
                >
                  <span className={s.id === adesso?.id ? "fermata fermata-adesso" : "fermata"} aria-hidden="true" />
                  <span className="percorso-titolo">
                    <span className="percorso-citta">{s.city}</span>
                    <span className="percorso-notti">{s.start === s.end ? "in giornata" : notti(giorniTra(s.start, s.end))}</span>
                  </span>
                  <span className="percorso-date">{date(s)}</span>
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
                <Apre aperta={aperta === s.id}>
                  <div className="azioni">
                    <Link className="portami" to={`/trips/${trip.id}/citta/${encodeURIComponent(s.city)}`}>
                      <Icona nome="documento" size={16} /> Guida di {s.city}
                    </Link>
                    <button onClick={(e) => handleDelete(s, e.currentTarget)}>Togli dal percorso</button>
                  </div>
                </Apre>
              </li>
            );
          })}
        </ol>
      )}

      {stops.length > 0 && !orizzontale && !aggiungo && (
        <button className="vuota percorso-aggiungi" onClick={apriModulo}>
          <Icona nome="piu" size={18} />
          Aggiungi una città
        </button>
      )}

      <Apre aperta={aggiungo} porta>
        <form className="trip-form modulo" onSubmit={handleAdd}>
          <label>
            Città
            <input {...campo("city")} placeholder="Kyoto" required />
          </label>
          <div className="modulo-coppia">
            <label>
              Arrivo
              <input type="date" min={trip.start} max={trip.end}
                {...campo("start")} required />
            </label>
            <label>
              Partenza
              <input type="date" min={valori.start} max={trip.end}
                {...campo("end")} required />
            </label>
          </div>
          <div className="modulo-bottoni">
            <button type="submit">Salva</button>
            <button type="button" className="secondario" onClick={() => setAggiungo(false)}>Annulla</button>
          </div>
        </form>
      </Apre>
    </section>
  );
}

export default Percorso;
