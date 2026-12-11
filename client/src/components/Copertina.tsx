// In cima alla Home: il prossimo viaggio (o quello in corso).
// La foto della città con l'etichetta del bagaglio, il biglietto appoggiato sopra
// (conto alla rovescia e prossima prenotazione), chi viene con te,
// poi "Prima di partire" e "Da scoprire", gli stessi della Panoramica.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Activity, Booking, ChecklistItem, Member, Stop, Trip } from "../lib/types";
import Icona from "./Icona";
import Avatar from "./Avatar";
import Consigli from "./Consigli";
import { carica } from "../lib/api";
import { contoAllaRovescia, durata, giornoBreve, oggi, oraAdesso, periodo } from "../lib/date";
import { daVenire, momenti, type Momento } from "../lib/momenti";
import { daSistemare } from "../lib/problemi";

type Dati = { bookings: Booking[]; activities: Activity[]; items: ChecklistItem[]; stops: Stop[]; members: Member[] };

export default function Copertina({ trip, foto }: { trip: Trip; foto?: string }) {
  const [dati, setDati] = useState<Dati | null>(null);

  useEffect(() => {
    const chiedi = (cosa: string) => carica(`/api/trips/${trip.id}/${cosa}`);
    Promise.all([chiedi("bookings"), chiedi("activities"), chiedi("checklist"), chiedi("stops"), chiedi("members")])
      .then(([bookings, activities, items, stops, members]) => setDati({ bookings, activities, items, stops, members }));
  }, [trip.id]);

  const adesso = oggi();
  const conto = contoAllaRovescia(trip.start, trip.end);
  const momento = dati && daVenire(momenti(dati.bookings.filter((b) => b.prenotato)), adesso, oraAdesso())[0];
  const problemi = dati ? daSistemare(trip, dati, dati.stops, adesso) : [];
  const io = dati?.members.find((m) => m.is_me);
  const altri = dati?.members.filter((m) => !m.is_me) ?? [];
  const sigla = trip.code ?? trip.name.slice(0, 3).toUpperCase();
  // Prima della partenza i consigli sono intorno al primo giorno: lì sai in che città sei
  const primaDiPartire = trip.start > adesso;
  const citta = dati?.stops[0]?.city ?? trip.citta;
  const prossime = dati ? daVenire(momenti(dati.bookings.filter((b) => b.prenotato)), adesso, oraAdesso()).slice(0, 4) : [];

  return (
    <>
      <Link to={`/trips/${trip.id}`} className="copertina">
        <span className="copertina-foto" style={foto ? { backgroundImage: `url(${foto})` } : undefined}>
          <span className="etichetta-bagaglio">{sigla}</span>
          <span className="copertina-testo">
            <span className="copertina-nome">{trip.name}</span>
            {dati && dati.stops.length > 1 && (
              <span className="copertina-tappe">
                {dati.stops.map((s, i) => (
                  <span key={s.id}>{i > 0 && <i aria-hidden="true" />}{s.city}</span>
                ))}
              </span>
            )}
          </span>
        </span>

        {/* Il biglietto: a sinistra quanto manca, dopo i puntini la prossima prenotazione */}
        <span className="biglietto">
          <span className="biglietto-sx">
            <span className="tagliando-numero">{conto.numero}</span>
            <span className="tagliando-testo">{conto.testo}</span>
          </span>
          <span className="biglietto-dx">{momento ? <Prossima m={momento} /> : <span className="biglietto-piccolo">Nessuna prenotazione da qui in avanti</span>}</span>
        </span>

        <span className="copertina-sotto">
          {io && (
            <span className="gruppo-amici">
              {[io, ...altri].slice(0, 4).map((m) => <Avatar key={m.id} nome={m.name} foto={m.foto} size={28} />)}
            </span>
          )}
          <span>{altri.length ? `Con ${elenco(altri.map((m) => m.name.split(" ")[0]))}` : dati ? "Solo tu, per ora" : ""}</span>
          <span className="a-destra">{periodo(trip.start, trip.end, false)}</span>
        </span>
      </Link>

      {/* Sul computer la colonna di destra; sul telefono non conta (display: contents) */}
      <div className="home-lato">
      {problemi.length > 0 && (
        <section className="sezione">
          <div className="sezione-testa">
            <h2>{primaDiPartire ? "Prima di partire" : "Da sistemare"}</h2>
            <span className="pallino">{problemi.length}</span>
          </div>
          <ul className="problemi">
            {problemi.slice(0, 3).map((p) => (
              <li key={p.titolo + p.dettaglio}>
                <Link to={`/trips/${trip.id}/${p.scheda}`} state={{ giorno: p.giorno }} className="problema">
                  <span className="problema-icona"><Icona nome={p.icona} /></span>
                  <span className="problema-testo">
                    <span className="problema-titolo">{p.titolo}</span>
                    <span className="problema-dettaglio">{p.dettaglio}</span>
                  </span>
                  <Icona nome="avanti" size={18} />
                </Link>
              </li>
            ))}
          </ul>
          {/* Nella Home bastano le prime tre: le altre sono nella Panoramica */}
          {problemi.length > 3 && (
            <Link to={`/trips/${trip.id}/panoramica`} className="vedi-tutte">
              Vedi tutte ({problemi.length})
              <Icona nome="avanti" size={16} />
            </Link>
          )}
        </section>
      )}

      {/* Solo computer: quello che c'è in più nella colonna di destra */}
      {dati && (
        <>
          {prossime.length > 0 && (
            <section className="sezione solo-computer">
              <div className="sezione-testa"><h2>In arrivo</h2></div>
              <ul className="problemi">
                {prossime.map((m) => (
                  <li key={`${m.b.id}-${m.fase ?? ""}`}>
                    <Link to={`/trips/${trip.id}/prenotazioni`} className="problema">
                      <span className="problema-icona"><Icona nome={m.b.type} /></span>
                      <span className="problema-testo">
                        <span className="problema-titolo">{titoloMomento(m)}</span>
                        <span className="problema-dettaglio">{[giornoBreve(m.data), m.ora].filter(Boolean).join(", ")}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="sezione solo-computer">
            <div className="sezione-testa"><h2>Il viaggio in numeri</h2></div>
            <dl className="home-numeri">
              <div><dt>giorni</dt><dd>{durata(trip.start, trip.end)}</dd></div>
              <div><dt>tappe</dt><dd>{dati.stops.length}</dd></div>
              <div><dt>prenotazioni</dt><dd>{dati.bookings.length}</dd></div>
              <div><dt>attività</dt><dd>{dati.activities.length}</dd></div>
            </dl>
          </section>
          <section className="sezione solo-computer">
            <div className="sezione-testa"><h2>Chi viene</h2></div>
            <ul className="home-amici">
              {dati.members.map((m) => (
                <li key={m.id}><Avatar nome={m.name} foto={m.foto} size={36} />{m.is_me ? "Tu" : m.name}</li>
              ))}
              <li><Link to={`/trips/${trip.id}/panoramica`} state={{ invita: true }} className="home-invita"><Icona nome="invita" size={18} />Invita</Link></li>
            </ul>
          </section>
        </>
      )}
      </div>

      <Consigli
        viaggio={trip}
        giorno={primaDiPartire ? trip.start : adesso}
        titolo={primaDiPartire && citta ? `Da scoprire a ${citta}` : "Da scoprire"}
      />
    </>
  );
}

function titoloMomento(m: Momento) {
  const b = m.b;
  if (b.origin && b.destination) return `${b.origin} → ${b.destination}`;
  return m.fase === "check-in" ? `Check-in · ${b.title}` : m.fase === "check-out" ? `Check-out · ${b.title}` : b.title;
}

// La prenotazione dopo i puntini. Volo e treno: "FCO ✈ HND" in grande; gli altri: il nome
function Prossima({ m }: { m: Momento }) {
  const b = m.b;
  const nome = b.type === "volo" ? `Volo ${b.title}` : b.type === "treno" ? `Treno ${b.title}`
    : m.fase === "check-in" ? `Check-in · ${b.title}` : m.fase === "check-out" ? `Check-out · ${b.title}` : b.title;
  const quando = [giornoBreve(m.data), m.ora].filter(Boolean).join(", ");
  if (b.origin && b.destination) {
    return (
      <>
        <span className="biglietto-riga">
          <b>{b.origin}</b>
          <span className="carta-puntini"><Icona nome={b.type} size={14} /></span>
          <b>{b.destination}</b>
        </span>
        <span className="biglietto-piccolo">{nome} · {quando}</span>
      </>
    );
  }
  return (
    <>
      <span className="biglietto-nome">{nome}</span>
      <span className="biglietto-piccolo">{quando}</span>
    </>
  );
}

// ["Marco", "Giulia", "Luca"] → "Marco, Giulia e Luca"
function elenco(nomi: string[]) {
  return nomi.length > 1 ? `${nomi.slice(0, -1).join(", ")} e ${nomi.at(-1)}` : nomi[0];
}
