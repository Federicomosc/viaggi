// Un calendario solo per partenza e ritorno: primo tocco la partenza, secondo il ritorno,
// e i giorni in mezzo si colorano. Si apre sotto il campo "Date"; toccando fuori si chiude.
import { useRef, useState } from "react";
import { durata, giornoBreve, giorni, giornoDopo, oggi, periodo } from "../lib/date";
import { useChiudiFuori } from "../lib/chiudiFuori";
import "./CalendarioViaggio.css";

const MESI = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
const SETTIMANA = ["L", "M", "M", "G", "V", "S", "D"];

type Props = { start: string; end: string; onCambia: (start: string, end: string) => void };

// "2027-04" → i giorni da mostrare: prima qualche casella vuota, perché il mese parta dal giorno giusto (lunedì primo)
function giorniDelMese(mese: string): (string | null)[] {
  const primo = `${mese}-01`;
  const vuote = (new Date(`${primo}T12:00:00Z`).getUTCDay() + 6) % 7;   // domenica = 0 → 6
  const tutti: string[] = [];
  for (let d = primo; d.startsWith(mese); d = giornoDopo(d)) tutti.push(d);
  return [...Array(vuote).fill(null), ...tutti];
}

function meseDopo(mese: string, n: number): string {
  return giornoDopo(`${mese}-15`, n * 30.5).slice(0, 7);   // dal 15 del mese, ±30,5 giorni cade sempre nel mese giusto
}

export default function CalendarioViaggio({ start, end, onCambia }: Props) {
  const [aperto, setAperto] = useState(false);
  const [mese, setMese] = useState((start || oggi()).slice(0, 7));
  const zona = useRef<HTMLDivElement>(null);
  useChiudiFuori(zona, aperto, () => setAperto(false));

  const scegliRitorno = !!start && !end;   // la partenza c'è già: il prossimo tocco è il ritorno

  function tocca(d: string) {
    if (scegliRitorno && d >= start) {
      onCambia(start, d);
      setAperto(false);   // scelte tutte e due: il campo mostra il periodo
    } else {
      onCambia(d, "");    // si ricomincia: questa è la partenza
    }
  }

  function apri() {
    if (!aperto) setMese((start || oggi()).slice(0, 7));
    setAperto(!aperto);
  }

  const [anno, m] = mese.split("-");
  return (
    <div className="calendario-zona" ref={zona}>
      <span className="calendario-etichetta">Date</span>
      <button type="button" className="calendario-campo" aria-expanded={aperto} onClick={apri}>
        {start && end ? `${periodo(start, end)} · ${giorni(durata(start, end))}` : start ? `${giornoBreve(start)} → …` : "Scegli partenza e ritorno"}
      </button>
      {/* Il modulo non parte senza tutte e due le date: questo campo invisibile lo dice al browser */}
      <input className="calendario-controllo" value={end} onChange={() => {}} required tabIndex={-1} aria-hidden="true" />

      {aperto && (
        <div className="calendario">
          <p className="calendario-aiuto">{scegliRitorno ? "Ora tocca il giorno del ritorno" : "Tocca il giorno della partenza"}</p>
          <div className="calendario-testa">
            <button type="button" onClick={() => setMese(meseDopo(mese, -1))} aria-label="Mese prima">‹</button>
            <strong>{MESI[Number(m) - 1]} {anno}</strong>
            <button type="button" onClick={() => setMese(meseDopo(mese, 1))} aria-label="Mese dopo">›</button>
          </div>
          <div className="calendario-griglia">
            {SETTIMANA.map((g, i) => <span key={i} className="calendario-settimana">{g}</span>)}
            {giorniDelMese(mese).map((d, i) => {
              if (!d) return <span key={i} />;
              const dentro = start && end && d > start && d < end;
              const classe = [
                d === start && "inizio",
                d === end && "fine",
                dentro && "dentro",
                start && end && start !== end && "con-ritorno",
                d === oggi() && "oggi",
              ].filter(Boolean).join(" ");
              return (
                <button type="button" key={d} className={classe} aria-pressed={d === start || d === end} onClick={() => tocca(d)}>
                  {Number(d.slice(8))}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
