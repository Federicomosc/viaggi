import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import type { Activity, Booking, BookingType, ChecklistItem, Stop, Trip } from "../types";
import Icona from "../components/Icona";
import Percorso from "../components/Percorso";
import { durata, elencoGiorni, giorniTra, giornoLungo, oggi, periodo } from "../date";
import { copiaCodice } from "../copia";
import { hotelDi, viaggioVerso } from "../tappe";
import "./Panoramica.css";

// Il nome da scrivere sulla banda nera del biglietto
const NOMI: Record<BookingType, string> = {
  volo: "Volo",
  hotel: "Hotel",
  treno: "Treno",
  altro: "Prenotazione",
};

// Tutto quello che serve alla Panoramica, preso dalle altre tre schede
type Dati = { bookings: Booking[]; activities: Activity[]; items: ChecklistItem[] };

// Una cosa da sistemare: cosa manca, un dettaglio, e in che scheda si sistema
type Problema = {
  icona: "hotel" | "calendario" | "valigia" | "luogo";
  titolo: string;
  dettaglio: string;
  scheda: string;
  giorno?: string;   // per il Programma: il giorno da aprire
};

function Panoramica() {
  const trip = useOutletContext<Trip>();
  const [dati, setDati] = useState<Dati | null>(null);   // null = sto ancora caricando
  const [stops, setStops] = useState<Stop[]>([]);       // a parte: il Percorso le può cambiare
  const [copiato, setCopiato] = useState(false);

  // Chiedo al server le quattro liste insieme, e aspetto che arrivino tutte
  useEffect(() => {
    const chiedi = (cosa: string) => fetch(`/api/trips/${trip.id}/${cosa}`).then((res) => res.json());
    Promise.all([chiedi("bookings"), chiedi("activities"), chiedi("checklist"), chiedi("stops")])
      .then(([bookings, activities, items, stops]) => {
        setDati({ bookings, activities, items });
        setStops(stops);
      });
  }, [trip.id]);

  async function copia(codice: string) {
    if (await copiaCodice(codice)) {
      setCopiato(true);
      setTimeout(() => setCopiato(false), 2000);
    }
  }

  if (!dati) {
    return (
      <section className="sezione">
        <p className="nota">Un attimo…</p>
      </section>
    );
  }

  const adesso = oggi();
  const finito = trip.end < adesso;

  // Il prossimo: la prima prenotazione da oggi in poi (arrivano già in ordine di data)
  const future = dati.bookings.filter((b) => b.date >= adesso);
  const prossimo = future[0];
  const altre = future.length - 1;

  // Le cose da sistemare, calcolate dai dati. A viaggio finito, niente.
  const problemi: Problema[] = [];

  if (!finito) {
    // 1a. Con il percorso: ogni città dove dormi, e che non hai ancora lasciato, ha il suo hotel?
    for (const s of stops) {
      const notti = giorniTra(s.start, s.end);
      if (notti > 0 && s.end > adesso && !hotelDi(s, dati.bookings)) {
        problemi.push({
          icona: "hotel",
          titolo: `Manca l'hotel a ${s.city}`,
          dettaglio: `${periodo(s.start, s.end)}, ${notti === 1 ? "1 notte" : `${notti} notti`}`,
          scheda: "prenotazioni",
        });
      }
    }

    // 1b. Con il percorso: per ogni città dopo la prima, c'è il treno o il volo per arrivarci?
    stops.forEach((s, i) => {
      if (i > 0 && s.start >= adesso && !viaggioVerso(s, dati.bookings)) {
        problemi.push({
          icona: "luogo",
          titolo: `Come arrivi a ${s.city}?`,
          dettaglio: `${giornoLungo(s.start)}, da ${stops[i - 1].city}`,
          scheda: "prenotazioni",
        });
      }
    });

    // 1c. Senza percorso: si dorme almeno una notte, ma non c'è nessun hotel
    const notti = durata(trip.start, trip.end) - 1;
    if (stops.length === 0 && notti > 0 && !dati.bookings.some((b) => b.type === "hotel")) {
      problemi.push({
        icona: "hotel",
        titolo: "Nessun hotel prenotato",
        dettaglio: notti === 1 ? "Per 1 notte" : `Per ${notti} notti`,
        scheda: "prenotazioni",
      });
    }

    // 2. I giorni, da oggi in poi, senza niente in programma
    const vuoti = elencoGiorni(trip.start, trip.end).filter(
      (g) => g >= adesso && !dati.activities.some((a) => a.date === g)
    );
    if (vuoti.length === 1) {
      problemi.push({
        icona: "calendario",
        titolo: `${giornoLungo(vuoti[0])} è ancora vuoto`,
        dettaglio: "Nessuna attività in programma",
        scheda: "programma",
        giorno: vuoti[0],
      });
    }
    if (vuoti.length > 1) {
      problemi.push({
        icona: "calendario",
        titolo: `${vuoti.length} giorni ancora vuoti`,
        dettaglio: `Il primo è ${giornoLungo(vuoti[0]).toLowerCase()}`,
        scheda: "programma",
        giorno: vuoti[0],
      });
    }

    // 3. La valigia: vuota, oppure con cose ancora da preparare
    const daFare = dati.items.filter((i) => !i.done).length;
    if (dati.items.length === 0) {
      problemi.push({ icona: "valigia", titolo: "La valigia è vuota", dettaglio: "Scrivi cosa portare", scheda: "valigia" });
    } else if (daFare > 0) {
      const percentuale = Math.round(((dati.items.length - daFare) / dati.items.length) * 100);
      problemi.push({
        icona: "valigia",
        titolo: daFare === 1 ? "1 cosa da preparare" : `${daFare} cose da preparare`,
        dettaglio: `La valigia è pronta al ${percentuale}%`,
        scheda: "valigia",
      });
    }
  }

  return (
    <>
      {prossimo && (
        <section className="sezione">
          <div className="sezione-testa">
            <h2>Il prossimo</h2>
            {altre > 0 && (
              <Link to="../prenotazioni" className="sezione-link">
                {altre === 1 ? "poi un'altra" : `poi altre ${altre}`}
              </Link>
            )}
          </div>

          {/* Il mazzo: dietro al biglietto spuntano i bordi dei prossimi */}
          <div className={`mazzo mazzo-${Math.min(altre, 2)}`}>
            {altre >= 2 && <div className="dietro dietro-2" />}
            {altre >= 1 && <div className="dietro dietro-1" />}

            <div className="carta">
              <svg className="carta-strappo" width="22" height="41" viewBox="0 0 22 41" aria-hidden="true">
                <polygon points="0,0 22,0 22,41" />
              </svg>
              <div className="carta-banda">
                <Icona nome={prossimo.type} size={18} />
                <span className="carta-tipo">{NOMI[prossimo.type]}</span>
                <span className="carta-data">{giornoLungo(prossimo.date)}</span>
              </div>
              <p className="carta-titolo">{prossimo.title}</p>
              {/* Da dove a dove, in grande come su una carta d'imbarco */}
              {prossimo.origin && prossimo.destination && (
                <div className="carta-tratta">
                  <Tappa luogo={prossimo.origin} ora={prossimo.depart_time} />
                  <span className="carta-linea">
                    <Icona nome={prossimo.type} size={18} />
                  </span>
                  <Tappa luogo={prossimo.destination} ora={prossimo.arrive_time} />
                </div>
              )}
              {prossimo.code && (
                <div className="carta-codice">
                  <span className="carta-codice-testo">
                    <span className="piccolo">Codice prenotazione</span>
                    <span className="codice">{prossimo.code}</span>
                  </span>
                  <button className="copia" onClick={() => copia(prossimo.code ?? "")}>
                    {copiato ? "Copiato!" : "Copia"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {!prossimo && !finito && (
        <section className="sezione">
          <div className="sezione-testa">
            <h2>Il prossimo</h2>
          </div>
          <Link to="../prenotazioni" className="vuota">
            <Icona nome="piu" size={18} />
            Aggiungi un volo, un hotel o un treno
          </Link>
        </section>
      )}

      <Percorso bookings={dati.bookings} stops={stops} setStops={setStops} />

      <section className="sezione">
        <div className="sezione-testa">
          <h2>Da sistemare</h2>
          {problemi.length > 0 && <span className="pallino">{problemi.length}</span>}
        </div>

        {problemi.length === 0 ? (
          <p className="nota">
            {finito ? "Il viaggio è finito: non c'è più niente da sistemare." : "Tutto a posto: non manca niente."}
          </p>
        ) : (
          <ul className="problemi">
            {problemi.map((p) => (
              <li key={p.titolo + p.dettaglio}>
                {/* state: un messaggio per la scheda che si apre (qui, quale giorno mostrare) */}
                <Link to={`../${p.scheda}`} state={{ giorno: p.giorno }} className="problema">
                  <span className="problema-icona">
                    <Icona nome={p.icona} />
                  </span>
                  <span className="problema-testo">
                    <span className="problema-titolo">{p.titolo}</span>
                    <span className="problema-dettaglio">{p.dettaglio}</span>
                  </span>
                  <Icona nome="avanti" size={18} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

// Un capo della tratta: il luogo in grande e, sotto, l'ora.
// Le sigle corte ("HND") stanno in grande; i nomi lunghi ("Kyoto") un po' più piccoli.
function Tappa({ luogo, ora }: { luogo: string; ora: string | null }) {
  return (
    <span className="tappa">
      <span className={luogo.length > 4 ? "tappa-luogo tappa-lungo" : "tappa-luogo"}>{luogo}</span>
      {ora && <span className="tappa-ora">{ora}</span>}
    </span>
  );
}

export default Panoramica;
