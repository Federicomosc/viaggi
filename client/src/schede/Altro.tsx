// La scheda "Altro": le funzioni secondarie del viaggio, una per riga.
// Per aggiungerne una nuova: una riga in STRUMENTI e la sua rotta in App.tsx (altro/<path>).
import { Link, useOutletContext } from "react-router";
import type { Trip } from "../lib/types";
import Icona, { type NomeIcona } from "../components/Icona";
import { Documenti } from "../components/Allegati";
import "./Panoramica.css";    // le righe .problema
import "./ModuloSpesa.css";   // il link indietro .ns-indietro

const STRUMENTI: { path: string; nome: string; dettaglio: string; icona: NomeIcona }[] = [
  { path: "documenti", nome: "Documenti", dettaglio: "Passaporto, assicurazione, visto", icona: "documento" },
];

function Altro() {
  return (
    <section className="sezione">
      <div className="sezione-testa"><h2>Strumenti</h2></div>
      <ul className="problemi">
        {STRUMENTI.map((s) => (
          <li key={s.path}>
            <Link to={s.path} className="problema">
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
  );
}

// Documenti a pagina intera, con il ritorno ad Altro
export function PaginaDocumenti() {
  const trip = useOutletContext<Trip>();
  return (
    <>
      <Link to="../altro" className="ns-indietro"><Icona nome="indietro" size={20} />Altro</Link>
      <Documenti tripId={trip.id} />
    </>
  );
}

export default Altro;
