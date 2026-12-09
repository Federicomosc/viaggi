// Il foglio "Metti nel programma", che sale dal fondo: scegli il giorno (ti consiglia quello
// in cui sei già lì vicino) e l'ora, se vuoi. Lo usano la Mappa e i consigli "Da scoprire"
import { useState } from "react";
import { giornoBreve, giornoSettimana } from "../lib/date";
import "./FoglioProgramma.css";

type Props = {
  titolo: string;
  giorni: string[];
  consigliato: string | null;
  onAnnulla: () => void;
  onAggiungi: (giorno: string, ora: string) => void;
};

export default function FoglioProgramma({ titolo, giorni, consigliato, onAnnulla, onAggiungi }: Props) {
  const [giorno, setGiorno] = useState(consigliato ?? giorni[0]);
  const [ora, setOra] = useState("");

  return (
    // Toccando fuori dal foglio si chiude
    <div className="foglio-sfondo" onClick={onAnnulla}>
      <div className="foglio" role="dialog" aria-modal="true" aria-label={`Metti nel programma: ${titolo}`} onClick={(e) => e.stopPropagation()}>
        <h2>{titolo}</h2>
        <p className="nota">In che giorno ci vai?{consigliato && " Il pallino è il giorno in cui sei già lì vicino."}</p>
        <div className="giorni foglio-giorni">
          {giorni.map((g) => (
            <button key={g} type="button" className="giorno" aria-pressed={giorno === g} onClick={() => setGiorno(g)}>
              <span className="giorno-nome">{giornoSettimana(g)}</span>
              <span className="giorno-numero">{Number(g.slice(8))}</span>
              <span className={g === consigliato ? "giorno-punto pieno" : "giorno-punto"} />
            </button>
          ))}
        </div>
        <label>
          A che ora (facoltativa)
          <input type="time" value={ora} onChange={(e) => setOra(e.target.value)} />
        </label>
        <div className="foglio-bottoni">
          <button type="button" onClick={onAnnulla}>Annulla</button>
          <button type="button" className="principale" onClick={() => onAggiungi(giorno, ora)}>
            Aggiungi a {giornoBreve(giorno)}
          </button>
        </div>
      </div>
    </div>
  );
}
