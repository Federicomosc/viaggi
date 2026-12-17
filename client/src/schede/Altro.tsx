// La scheda "Altro": il resto del viaggio, una riga per cosa.
// Per aggiungerne una nuova: una riga in STRUMENTI e la sua rotta in App.tsx.
// (Spese e Valigia hanno le loro rotte, /trips/7/spese. Indirizzi completi: sul telefono
// questa scheda sta nel carosello, fuori dalla sua rotta, e "../" non funzionerebbe)
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { carica, useFallisce } from "../lib/api";
import type { Stop } from "../lib/types";
import { periodo } from "../lib/date";
import { useViaggio } from "../lib/viaggio";
import Icona, { type NomeIcona } from "../components/Icona";
import { Documenti } from "../components/Allegati";
import "./Panoramica.css";    // le righe .problema
import "./ModuloSpesa.css";   // il link indietro .ns-indietro

const STRUMENTI: { path: string; nome: string; dettaglio: string; icona: NomeIcona }[] = [
  { path: "spese", nome: "Spese", dettaglio: "Chi ha pagato cosa, chi deve a chi", icona: "soldi" },
  { path: "valigia", nome: "Valigia", dettaglio: "Cosa portare e chi ci pensa", icona: "valigia" },
  { path: "altro/documenti", nome: "Documenti", dettaglio: "Passaporto, assicurazione, visto", icona: "documento" },
];

function Altro() {
  const trip = useViaggio();
  const [stops, setStops] = useState<Stop[]>([]);
  const fallisce = useFallisce();
  useEffect(() => {
    carica(`/api/trips/${trip.id}/stops`).then(setStops).catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);
  // Una riga per città, anche se ci passi due volte (le date: la prima volta)
  const citta = stops.filter((s, i) => stops.findIndex((x) => x.city === s.city) === i);

  return (
    <>
    <section className="sezione">
      <ul className="problemi">
        {STRUMENTI.map((s) => (
          <li key={s.path}>
            <Link to={`/trips/${trip.id}/${s.path}`} className="problema">
              <span className="problema-icona"><Icona nome={s.icona} /></span>
              <span className="problema-testo">
                <span className="problema-titolo">{s.nome}</span>
                <span className="problema-dettaglio">{s.dettaglio}</span>
              </span>
              <Icona nome="avanti" size={18} />
            </Link>
          </li>
        ))}
      </ul>
    </section>

    {/* La guida di ogni città: come Wikipedia, ma per chi ci va (components/PaginaCitta.tsx) */}
    {citta.length > 0 && (
      <section className="sezione">
        <div className="sezione-testa"><h2>Le città</h2></div>
        <ul className="problemi">
          {citta.map((s) => (
            <li key={s.id}>
              <Link to={`/trips/${trip.id}/citta/${encodeURIComponent(s.city)}`} state={{ da: "altro" }} className="problema">
                <span className="problema-icona"><Icona nome="luogo" /></span>
                <span className="problema-testo">
                  <span className="problema-titolo">{s.city}</span>
                  <span className="problema-dettaglio">{periodo(s.start, s.end, false)} · Guida e soggiorno</span>
                </span>
                <Icona nome="avanti" size={18} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    )}
    </>
  );
}

// Documenti a pagina intera, con il ritorno ad Altro
export function PaginaDocumenti() {
  const trip = useViaggio();
  return (
    <>
      <Link to="../altro" className="ns-indietro"><Icona nome="indietro" size={20} />Altro</Link>
      <Documenti tripId={trip.id} />
    </>
  );
}

// La mappa, per ora solo l'annuncio: il bottone al centro della barra porta qui
export default Altro;
