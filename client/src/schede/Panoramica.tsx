import { useEffect, useState } from "react";
import { Link, useOutletContext } from "react-router";
import type { Activity, Booking, ChecklistItem, Stop, Trip } from "../lib/types";
import Icona, { type NomeIcona } from "../components/Icona";
import Percorso from "../components/Percorso";
import Insieme from "../components/Insieme";
import Consigli from "../components/Consigli";
import { durata, elencoGiorni, giorniTra, giornoBreve, giornoDopo, giornoENumero, giornoLungo, notti, oggi, oraAdesso, periodo } from "../lib/date";
import { daVenire, momenti } from "../lib/momenti";
import { carica } from "../lib/api";
import { copiaCodice } from "../lib/copia";
import { hotelDi, viaggioVerso } from "../lib/tappe";
import "./Panoramica.css";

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

// La fila "Aggiungi": un tocco e sei nel modulo giusto, già aperto
const AGGIUNTE: { nome: string; icona: NomeIcona; dove: string; aggiungi?: string }[] = [
  { nome: "Volo", icona: "volo", dove: "../prenotazioni", aggiungi: "volo" },
  { nome: "Hotel", icona: "hotel", dove: "../prenotazioni", aggiungi: "hotel" },
  { nome: "Treno", icona: "treno", dove: "../prenotazioni", aggiungi: "treno" },
  { nome: "Attività", icona: "calendario", dove: "../programma", aggiungi: "attività" },
  { nome: "Spesa", icona: "soldi", dove: "../spese/nuova" },
  { nome: "Documento", icona: "documento", dove: "../altro/documenti" },
];

function Panoramica() {
  const trip = useOutletContext<Trip>();
  const [dati, setDati] = useState<Dati | null>(null);   // null = sto ancora caricando
  const [stops, setStops] = useState<Stop[]>([]);       // a parte: il Percorso le può cambiare
  const [copiato, setCopiato] = useState(false);

  // Chiedo al server le quattro liste insieme, e aspetto che arrivino tutte
  useEffect(() => {
    const chiedi = (cosa: string) => carica(`/api/trips/${trip.id}/${cosa}`);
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

  // Il prossimo: il primo momento non ancora passato (una partenza, un check-in o un check-out)
  const future = daVenire(momenti(dati.bookings), adesso, oraAdesso());
  const momento = future[0];
  const prossimo = momento?.b;
  const altre = future.length - 1;

  // Le cose da sistemare, calcolate dai dati. A viaggio finito, niente.
  const problemi: Problema[] = [];

  if (!finito) {
    // 1a. Con il percorso: ogni città dove dormi, e che non hai ancora lasciato, ha il suo hotel?
    for (const s of stops) {
      const n = giorniTra(s.start, s.end);
      if (n > 0 && s.end > adesso && !hotelDi(s, dati.bookings)) {
        problemi.push({
          icona: "hotel",
          titolo: `Manca l'hotel a ${s.city}`,
          dettaglio: `${periodo(s.start, s.end, false)}, ${notti(n)}`,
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
    const n = durata(trip.start, trip.end) - 1;
    if (stops.length === 0 && n > 0 && !dati.bookings.some((b) => b.type === "hotel")) {
      problemi.push({
        icona: "hotel",
        titolo: "Nessun hotel prenotato",
        dettaglio: `Per ${notti(n)}`,
        scheda: "prenotazioni",
      });
    }

    // 2. I giorni, da oggi in poi, senza niente in programma
    const vuoti = elencoGiorni(trip.start, trip.end).filter(
      (g) => g >= adesso && !dati.activities.some((a) => a.date === g)
    );
    if (vuoti.length > 0) {
      const uno = vuoti.length === 1;
      problemi.push({
        icona: "calendario",
        titolo: uno ? `${giornoENumero(vuoti[0])} è ancora vuoto` : `${vuoti.length} giorni ancora vuoti`,
        dettaglio: uno ? "Nessuna attività in programma" : `Il primo è ${giornoLungo(vuoti[0]).toLowerCase()}`,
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
            {/* "1 di 4": è la prima delle prenotazioni che restano */}
            {altre > 0 && <span className="conteggio a-destra">1 di {future.length}</span>}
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
                <span className="carta-tipo">
                  {/* "Volo AZ 784", "Treno Nozomi 21", "Check-out · Hotel Gracery"; per altro basta il nome */}
                  {prossimo.type === "volo" ? `Volo ${prossimo.title}`
                    : prossimo.type === "treno" ? `Treno ${prossimo.title}`
                    : momento.fase === "check-out" ? `Check-out · ${prossimo.title}`
                    : momento.fase === "check-in" ? `Check-in · ${prossimo.title}`
                    : prossimo.title}
                </span>
                <span className="carta-data">{giornoLungo(momento.data).toLowerCase()}</span>
              </div>

              {/* Volo e treno: da dove a dove, in grande come su una carta d'imbarco */}
              {prossimo.origin && prossimo.destination && (
                <div className="carta-tratta">
                  <Campo
                    etichetta={["Partenza", prossimo.origin_city].filter(Boolean).join(", ")}
                    valore={prossimo.origin}
                    ora={prossimo.depart_time}
                    piccolo={Math.max(prossimo.origin.length, prossimo.destination.length) > 6}
                  />
                  <span className="carta-puntini">
                    <Icona nome={prossimo.type} size={16} />
                  </span>
                  <Campo
                    etichetta={["Arrivo", prossimo.destination_city].filter(Boolean).join(", ")}
                    valore={prossimo.destination}
                    ora={prossimo.arrive_time}
                    piccolo={Math.max(prossimo.origin.length, prossimo.destination.length) > 6}
                    destra
                  />
                </div>
              )}
              {nota(prossimo) && <p className="carta-nota">{nota(prossimo)}</p>}

              {/* Check-in: solo da che ora entri, e quante notti resti (il check-out è un momento a parte) */}
              {momento.fase === "check-in" && prossimo.end_date && (
                <div className="carta-tratta">
                  <Campo
                    etichetta={["Entri in camera", prossimo.place].filter(Boolean).join(", ")}
                    valore={prossimo.depart_time ? `dalle ${prossimo.depart_time}` : giornoBreve(momento.data)}
                    piccolo
                  />
                  <Campo
                    etichetta={`Fino a ${giornoBreve(prossimo.end_date)}`}
                    valore={notti(giorniTra(prossimo.date, prossimo.end_date))}
                    piccolo
                    destra
                  />
                </div>
              )}
              {/* Check-out: solo quando devi lasciare la camera, e dopo quante notti */}
              {momento.fase === "check-out" && (
                <div className="carta-tratta">
                  <Campo
                    etichetta={["Lasci la camera", prossimo.place].filter(Boolean).join(", ")}
                    valore={prossimo.arrive_time ? `entro le ${prossimo.arrive_time}` : giornoBreve(momento.data)}
                    piccolo
                  />
                  <Campo
                    etichetta="Soggiorno"
                    valore={notti(giorniTra(prossimo.date, momento.data))}
                    piccolo
                    destra
                  />
                </div>
              )}
              {prossimo.code && (
                <div className="carta-codice">
                  <span className="carta-codice-testo">
                    <span className="piccolo">Codice prenotazione</span>
                    <span className="codice">{prossimo.code}</span>
                  </span>
                  <button className="copia" onClick={() => copia(prossimo.code ?? "")}>
                    <Icona nome={copiato ? "fatto" : "copia"} size={16} />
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

      <section className="sezione">
        <div className="sezione-testa">
          <h2>Aggiungi</h2>
        </div>
        <div className="aggiunte">
          {AGGIUNTE.map((a) => (
            <Link key={a.nome} to={a.dove} state={a.aggiungi && { aggiungi: a.aggiungi }} className="aggiunta">
              <Icona nome={a.icona} size={28} />
              {a.nome}
            </Link>
          ))}
        </div>
      </section>

      {/* Durante il viaggio: intorno a dove sei oggi. Prima: intorno al primo giorno */}
      {!finito && <Consigli giorno={trip.start <= adesso ? adesso : trip.start} titolo="Da scoprire" />}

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
      <Insieme />
    </>
  );
}

// La riga piccola sotto la tratta di un volo o un treno: "Arrivo domenica 12, bagaglio da 23 kg".
// Si arriva prima di quando si parte? Allora è il giorno dopo (i voli lunghi).
// (L'hotel no: lì le due ore sono check-in e check-out, non partenza e arrivo.)
function nota(b: Booking) {
  if (b.type === "hotel") return "";
  const domani = b.depart_time && b.arrive_time && b.arrive_time < b.depart_time;
  const pezzi = [
    domani && `Arrivo ${giornoENumero(giornoDopo(b.date)).toLowerCase()}`,
    b.baggage && `bagaglio da ${b.baggage}`,
  ].filter(Boolean).join(", ");
  return pezzi && pezzi[0].toUpperCase() + pezzi.slice(1);
}

// Un capo del biglietto: l'etichetta piccola sopra, poi in grande il posto e, sotto, l'ora.
// "piccolo" per i nomi lunghi ("Hiroshima") e le date, che in grande non ci stanno.
type CampoProps = { etichetta: string; valore: string; ora?: string | null; piccolo?: boolean; destra?: boolean };

function Campo({ etichetta, valore, ora, piccolo = false, destra = false }: CampoProps) {
  const classe = piccolo ? "campo-valore campo-piccolo" : "campo-valore";
  return (
    <span className={destra ? "campo campo-destra" : "campo"}>
      <span className="campo-etichetta">{etichetta}</span>
      <span className={classe}>{valore}</span>
      {ora && <span className={classe}>{ora}</span>}
    </span>
  );
}

export default Panoramica;
