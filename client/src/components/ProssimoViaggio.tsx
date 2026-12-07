import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Booking, Trip } from "../lib/types";
import Icona from "./Icona";
import { oggi, giorniTra, periodo, durata, giorni, giornoBreve } from "../lib/date";
import { carica } from "../lib/api";

// Il biglietto nero in cima alla Home: il viaggio più vicino.
// In fondo, dopo i puntini, la sua prossima prenotazione.
function ProssimoViaggio({ trip }: { trip: Trip }) {
  const [prossima, setProssima] = useState<Booking | null>(null);
  const mancano = giorniTra(oggi(), trip.start);   // giorni da oggi alla partenza
  const totale = durata(trip.start, trip.end);

  useEffect(() => {
    // arrivano già in ordine: la prima da oggi in poi
    carica(`/api/trips/${trip.id}/bookings`).then((data: Booking[]) => setProssima(data.find((b) => b.date >= oggi()) ?? null));
  }, [trip.id]);

  // Il testo dell'etichetta rossa cambia in base a quanto manca
  let etichetta: string;
  if (mancano > 1) etichetta = `Tra ${mancano} giorni`;
  else if (mancano === 1) etichetta = "Si parte domani";
  else if (mancano === 0) etichetta = "Si parte oggi";
  else etichetta = `Giorno ${-mancano + 1} di ${totale}`;   // sei già in viaggio

  return (
    <Link to={`/trips/${trip.id}`} className="prossimo">
      {/* l'angolo rosso: un triangolo disegnato con un poligono */}
      <svg className="prossimo-strappo" width="62" height="114" viewBox="0 0 62 114" aria-hidden="true">
        <polygon points="0,0 62,0 62,114" />
      </svg>
      <span className="prossimo-corpo">
        <span className="prossimo-sopra">{mancano < 0 ? "In viaggio adesso" : "Il prossimo"}</span>
        <span className="prossimo-nome">{trip.name}</span>
        <span className="prossimo-date">
          {periodo(trip.start, trip.end)}, {giorni(totale)}
        </span>
        <span className="prossimo-tag">{etichetta}</span>
      </span>
      {/* "Volo AZ 784, sab 11 aprile alle 11:05" */}
      {prossima && (
        <span className="prossimo-piede">
          <Icona nome={prossima.type} size={18} />
          {prossima.title}, {giornoBreve(prossima.date)}
          {prossima.depart_time && ` alle ${prossima.depart_time}`}
        </span>
      )}
    </Link>
  );
}

export default ProssimoViaggio;
