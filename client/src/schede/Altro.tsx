// La scheda "Altro": il resto del viaggio, una riga per cosa.
// Per aggiungerne una nuova: una riga in STRUMENTI e la sua rotta in App.tsx.
// (Spese e Valigia hanno le loro rotte, /trips/7/spese: da qui ci si arriva con "../")
import { Link, useOutletContext } from "react-router";
import type { Trip } from "../lib/types";
import Icona, { type NomeIcona } from "../components/Icona";
import { Documenti } from "../components/Allegati";
import "./Panoramica.css";    // le righe .problema
import "./ModuloSpesa.css";   // il link indietro .ns-indietro

const STRUMENTI: { path: string; nome: string; dettaglio: string; icona: NomeIcona }[] = [
  { path: "../spese", nome: "Spese", dettaglio: "Chi ha pagato cosa, chi deve a chi", icona: "soldi" },
  { path: "../valigia", nome: "Valigia", dettaglio: "Cosa portare e chi ci pensa", icona: "valigia" },
  { path: "documenti", nome: "Documenti", dettaglio: "Passaporto, assicurazione, visto", icona: "documento" },
];

function Altro() {
  return (
    <section className="sezione">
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

// La mappa, per ora solo l'annuncio: il bottone al centro della barra porta qui
export function Mappa() {
  return (
    <section className="sezione">
      <p className="nota">In arrivo: qui vedrai sulla mappa hotel, attività e le città del percorso.</p>
    </section>
  );
}

export default Altro;
