// Nella Home: le città del viaggio come cartoline con la foto. Toccandone una si apre la sua pagina
// (la guida, il soggiorno, cosa vedere: components/PaginaCitta.tsx). Una cartolina per città.
import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Stop } from "../lib/types";
import { useViaggio } from "../lib/viaggio";
import { periodo } from "../lib/date";
import { fotoCitta } from "../lib/posti";
import Icona from "./Icona";
import "./GuideCitta.css";

export default function GuideCitta({ stops }: { stops: Stop[] }) {
  const trip = useViaggio();
  const citta = stops.filter((s, i) => stops.findIndex((x) => x.city === s.city) === i);
  const [foto, setFoto] = useState<Record<string, string | null>>({});

  useEffect(() => {
    for (const s of citta) fotoCitta(s.city).then((f) => setFoto((prima) => ({ ...prima, [s.city]: f })));
  }, [citta.map((s) => s.city).join("|")]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!citta.length) return null;
  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>Le guide delle città</h2>
      </div>
      <ul className="guide">
        {citta.map((s, i) => (
          <li key={s.id} style={{ "--i": i } as React.CSSProperties}>
            <Link to={`/trips/${trip.id}/citta/${encodeURIComponent(s.city)}`} className="guida-cartolina">
              {foto[s.city] && <img src={foto[s.city]!} alt="" loading="lazy" />}
              <span className="guida-etichetta"><Icona nome="documento" size={13} /> Guida</span>
              <span className="guida-nome" style={{ "--lettere": s.city.length } as React.CSSProperties}>{s.city}</span>
              <span className="guida-date">{periodo(s.start, s.end, false)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
