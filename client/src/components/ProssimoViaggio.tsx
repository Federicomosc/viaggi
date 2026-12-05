import { Link } from "react-router";
import type { Trip } from "../types";
import { oggi, giorniTra, periodo, durata, giorni } from "../date";

// Il biglietto nero in cima alla Home: il viaggio più vicino.
function ProssimoViaggio({ trip }: { trip: Trip }) {
  const mancano = giorniTra(oggi(), trip.start);   // giorni da oggi alla partenza
  const totale = durata(trip.start, trip.end);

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
      <span className="prossimo-sopra">{mancano < 0 ? "In viaggio adesso" : "Il prossimo"}</span>
      <span className="prossimo-nome">{trip.name}</span>
      <span className="prossimo-date">
        {periodo(trip.start, trip.end)}, {giorni(totale)}
      </span>
      <span className="prossimo-tag">{etichetta}</span>
    </Link>
  );
}

export default ProssimoViaggio;