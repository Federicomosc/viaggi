// Il calendario del mese nel Programma: ogni giorno ha il colore della città
// in cui sei, e dice quando entri ("in") ed esci ("out") dall'hotel.
import type { Booking, Stop } from "../lib/types";
import "./CalendarioCitta.css";

const MESI = ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"];
const SETTIMANA = ["L", "M", "M", "G", "V", "S", "D"];

type Props = {
  giorni: string[];
  stops: Stop[];
  hotels: Booking[];
  scelto: string;
  conAttivita: (g: string) => boolean;
  onScegli: (g: string) => void;
};

// 0 = lunedì … 6 = domenica
function colonna(g: string) {
  const [a, m, d] = g.split("-").map(Number);
  return (new Date(Date.UTC(a, m - 1, d)).getUTCDay() + 6) % 7;
}

export default function CalendarioCitta({ giorni, stops, hotels, scelto, conAttivita, onScegli }: Props) {
  const tappe = [...stops].sort((a, b) => a.start.localeCompare(b.start));
  // Le città si alternano tra due colori pieni: --t0 e --t1 (con --t0-testo e --t1-testo per le scritte)
  const tono = (s: Stop) => `--t${tappe.indexOf(s) % 2}`;

  // I giorni divisi per mese: "2027-04" → [giorni]
  const mesi = new Map<string, string[]>();
  for (const g of giorni) mesi.set(g.slice(0, 7), [...(mesi.get(g.slice(0, 7)) ?? []), g]);

  function casella(g: string) {
    // Il giorno in cui cambi città sei in due tappe: quella che lasci e quella dove arrivi
    const qui = tappe.filter((s) => s.start <= g && g <= s.end);
    const [prima, dopo] = [qui[0], qui.at(-1)];
    const out = hotels.some((h) => h.end_date === g);
    const entra = hotels.some((h) => h.date === g);
    return (
      <button
        key={g}
        className="cal-giorno"
        data-citta={dopo ? "" : undefined}
        style={{ gridColumn: colonna(g) + 1, ...(prima && {
          "--prima": `var(${tono(prima)})`,
          "--dopo": `var(${tono(dopo!)})`,
          "--testo": `var(${tono(dopo!)}-testo)`,
        }) } as React.CSSProperties}
        aria-pressed={g === scelto}
        aria-label={`${g}${dopo ? `, ${dopo.city}` : ""}${out ? ", check-out" : ""}${entra ? ", check-in" : ""}`}
        onClick={() => onScegli(g)}
      >
        <span className="cal-numero">
          {Number(g.slice(8))}
          {conAttivita(g) && <span className="cal-punto" />}
        </span>
        <span className="cal-citta">{dopo?.city}</span>
        <span className="cal-hotel">
          {out && <span>out</span>}
          {entra && <span className="cal-in">in</span>}
        </span>
      </button>
    );
  }

  return (
    <div className="calendario-citta">
      {[...mesi].map(([mese, lista]) => (
        <div key={mese} className="cal-mese">
          <h3>{MESI[Number(mese.slice(5)) - 1]} {mese.slice(0, 4)}</h3>
          <div className="cal-griglia">
            {SETTIMANA.map((s, i) => <span key={i} className="cal-testa">{s}</span>)}
            {lista.map(casella)}
          </div>
        </div>
      ))}
    </div>
  );
}
