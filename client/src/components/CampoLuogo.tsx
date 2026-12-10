// Un campo per cercare un posto: scrivi "ramen", premi Cerca (o Invio), tocchi
// "Fuunji · Ristorante · Shinjuku, Tokyo" e il posto ha le sue coordinate esatte.
// (Si cerca solo quando premi Cerca: OpenStreetMap non vuole una ricerca a ogni lettera, lib/posti.ts)
import { useRef, useState } from "react";
import { cercaPosti, disegnoDi, type Posto } from "../lib/posti";
import Icona from "./Icona";
import { useChiudiFuori } from "../lib/chiudiFuori";
import "./CampoLuogo.css";

type Props = {
  value: string;
  onChange: (testo: string) => void;       // scrivi a mano: il testo cambia (e il posto scelto non vale più)
  onScegli: (posto: Posto) => void;        // tocchi un risultato
  vicino?: { lat: number; lng: number } | null;   // i posti in questa zona vengono prima
  placeholder?: string;
};

export default function CampoLuogo({ value, onChange, onScegli, vicino, placeholder }: Props) {
  const [risultati, setRisultati] = useState<Posto[] | null>(null);   // null = lista chiusa
  const [cerco, setCerco] = useState(false);
  const campo = useRef<HTMLDivElement>(null);
  useChiudiFuori(campo, risultati !== null, () => setRisultati(null));   // la lista si chiude toccando fuori

  async function cerca() {
    if (value.trim().length < 2 || cerco) return;
    setCerco(true);
    try {
      setRisultati(await cercaPosti(value.trim(), vicino));
      // Il campo sale in cima allo schermo, così la lista sotto non finisce dietro la barra in basso
      campo.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch {
      setRisultati([]);
    } finally {
      setCerco(false);
    }
  }

  return (
    <div className="campo-luogo" ref={campo}>
      <input
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        onChange={(e) => { setRisultati(null); onChange(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();   // dentro un modulo, Invio cerca invece di salvare
          cerca();
        }}
      />
      <button type="button" className="campo-luogo-cerca" onClick={cerca} disabled={cerco || value.trim().length < 2}>
        {cerco ? "…" : "Cerca"}
      </button>
      {risultati && (
        <ul className="campo-luogo-lista">
          {risultati.length === 0 && <li className="campo-luogo-niente">Nessun posto trovato. Prova con un altro nome.</li>}
          {risultati.map((p, i) => (
            <li key={i}>
              <button type="button" className="campo-luogo-posto" onClick={() => { setRisultati(null); onScegli(p); }}>
                {/* La foto se il posto ce l'ha, se no il disegno del tipo (cibo, visita, shopping) */}
                {p.foto ? (
                  <img src={p.foto} alt="" />
                ) : (
                  <span className="campo-luogo-disegno">
                    <Icona nome={disegnoDi(p.tipo)} size={20} />
                  </span>
                )}
                <span className="campo-luogo-testo">
                  <strong>{p.nome}</strong>
                  <span>{[p.tipo, p.zona].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="campo-luogo-chiudi" onClick={() => setRisultati(null)}>Chiudi</button>
          </li>
        </ul>
      )}
    </div>
  );
}
