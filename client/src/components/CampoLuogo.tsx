// Un campo per cercare un posto: mentre scrivi "fushimi ina" compaiono i suggerimenti (Photon),
// prima i posti del tuo viaggio; tocchi "Fushimi Inari-taisha · Tempio · Kyoto" e il posto ha le sue coordinate esatte.
// Premendo Cerca (o Invio): la ricerca completa di prima, con le foto (Nominatim), o quella che sceglie chi usa il campo (onCerca)
import { useEffect, useRef, useState } from "react";
import { cercaPosti, disegnoDi, photon, type Posto } from "../lib/posti";
import Icona from "./Icona";
import { useChiudiFuori } from "../lib/chiudiFuori";
import "./CampoLuogo.css";

type Props = {
  value: string;
  onChange: (testo: string) => void;       // scrivi a mano: il testo cambia (e il posto scelto non vale più)
  onScegli: (posto: Posto) => void;        // tocchi un risultato
  vicino?: { lat: number; lng: number } | null;   // i posti in questa zona vengono prima
  placeholder?: string;
  // I posti del viaggio che si chiamano così vengono per primi (vai: cosa fare toccandoli)
  nostri?: { titolo: string; sotto: string; vai: () => void }[];
  // Premi Cerca: se c'è, decide chi usa il campo (es. la mappa cerca nella zona che vedi). false = fai la ricerca normale
  onCerca?: (testo: string) => Promise<boolean>;
};

export default function CampoLuogo({ value, onChange, onScegli, vicino, placeholder, nostri = [], onCerca }: Props) {
  const [risultati, setRisultati] = useState<Posto[] | null>(null);   // null = lista chiusa
  const [cerco, setCerco] = useState(false);
  const [scritto, setScritto] = useState(false);   // hai scritto tu (non è il testo di un posto già scelto)
  const campo = useRef<HTMLDivElement>(null);

  // Mentre scrivi: aspetta che ti fermi un attimo (300 ms), poi chiede i suggerimenti. Una domanda vecchia si annulla
  const testo = value.trim();
  const vicinoOra = useRef(vicino);
  useEffect(() => { vicinoOra.current = vicino; });
  useEffect(() => {
    if (!scritto || testo.length < 2) return;
    const stop = new AbortController();
    const t = setTimeout(() => {
      photon(testo, { vicino: vicinoOra.current, segnale: stop.signal })
        .then(setRisultati)
        .catch(() => {});   // annullata o servizio giù: restano i posti del viaggio, e c'è sempre Cerca
    }, 300);
    return () => { clearTimeout(t); stop.abort(); };
  }, [testo, scritto]);
  const mieiTrovati = scritto && testo.length >= 2
    ? nostri.filter((n) => n.titolo.toLowerCase().includes(testo.toLowerCase())).slice(0, 3)
    : [];
  // La lista si chiude toccando fuori
  useChiudiFuori(campo, risultati !== null || mieiTrovati.length > 0, () => { setRisultati(null); setScritto(false); });

  async function cerca() {
    if (value.trim().length < 2 || cerco) return;
    setCerco(true);
    try {
      if (onCerca && (await onCerca(value.trim()))) {
        setRisultati(null);
        setScritto(false);
        return;
      }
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
        onChange={(e) => { setScritto(true); onChange(e.target.value); }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();   // dentro un modulo, Invio cerca invece di salvare
          cerca();
        }}
      />
      <button type="button" className="campo-luogo-cerca" onClick={cerca} disabled={cerco || value.trim().length < 2}>
        {cerco ? "…" : "Cerca"}
      </button>
      {(risultati || mieiTrovati.length > 0) && (
        <ul className="campo-luogo-lista">
          {/* Prima i posti del viaggio: toccandoli ci vai, invece di aggiungerne uno nuovo */}
          {mieiTrovati.map((n, i) => (
            <li key={`nostro${i}`}>
              <button type="button" className="campo-luogo-posto" onClick={() => { setRisultati(null); setScritto(false); onChange(""); n.vai(); }}>
                <span className="campo-luogo-disegno campo-luogo-nostro">★</span>
                <span className="campo-luogo-testo">
                  <strong>{n.titolo}</strong>
                  <span>Nel viaggio · {n.sotto}</span>
                </span>
              </button>
            </li>
          ))}
          {risultati?.length === 0 && !mieiTrovati.length && <li className="campo-luogo-niente">Nessun posto trovato. Prova con un altro nome.</li>}
          {(risultati ?? []).map((p, i) => (
            <li key={i}>
              <button type="button" className="campo-luogo-posto" onClick={() => { setRisultati(null); setScritto(false); onScegli(p); }}>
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
            <button type="button" className="campo-luogo-chiudi" onClick={() => { setRisultati(null); setScritto(false); }}>Chiudi</button>
          </li>
        </ul>
      )}
    </div>
  );
}
