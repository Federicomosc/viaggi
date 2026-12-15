// Dove compaiono gli avvisi di lib/avvisi.ts: il riquadro in basso e il pannello per confermare.
import { useEffect, useState } from "react";
import { collegaAvvisi, PER_RIPENSARCI, type Avviso, type Domanda } from "../lib/avvisi";
import "./Avvisi.css";

export default function Avvisi() {
  const [avviso, setAvviso] = useState<Avviso | null>(null);
  const [avvisoVia, setAvvisoVia] = useState(false);       // sta scendendo per sparire
  const [domanda, setDomanda] = useState<Domanda | null>(null);
  const [domandaVia, setDomandaVia] = useState(false);

  useEffect(() => collegaAvvisi({
    avviso: (a) => { setAvviso(a); setAvvisoVia(false); },
    domanda: (d) => { setDomanda(d); setDomandaVia(false); },
  }), []);

  // L'avviso resta qualche secondo (con "Annulla", tutto il tempo per ripensarci), poi scende
  useEffect(() => {
    if (!avviso) return;
    const t = window.setTimeout(() => setAvvisoVia(true), avviso.azione ? PER_RIPENSARCI - 300 : 3000);
    return () => clearTimeout(t);
  }, [avviso]);

  // Il pannello: rispondo subito, poi lo faccio scendere
  function rispondi(si: boolean) {
    domanda?.rispondi(si);
    setDomandaVia(true);
  }
  useEffect(() => {
    if (!domanda || domandaVia) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") rispondi(false); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  });

  return (
    <>
      {avviso && (
        <div key={avviso.id} className={avvisoVia ? "avviso via" : "avviso"} role="status"
          onAnimationEnd={() => { if (avvisoVia) setAvviso(null); }}>
          <span className="avviso-testo">{avviso.testo}</span>
          {avviso.azione && (
            <button className="avviso-azione" onClick={() => { avviso.azione?.fai(); setAvvisoVia(true); }}>
              {avviso.azione.nome}
            </button>
          )}
        </div>
      )}

      {domanda && (
        <div className={domandaVia ? "domanda via" : "domanda"}>
          <div className="domanda-sfondo" onClick={() => rispondi(false)} />
          <div className="domanda-pannello" role="alertdialog" aria-modal="true" aria-label={domanda.testo}
            onAnimationEnd={() => { if (domandaVia) setDomanda(null); }}>
            <p className="domanda-testo">{domanda.testo}</p>
            <button className="domanda-si" onClick={() => rispondi(true)}>{domanda.si}</button>
            {/* il fuoco su Annulla: premendo Invio per sbaglio non si elimina niente */}
            <button className="domanda-no" onClick={() => rispondi(false)} autoFocus>{domanda.no}</button>
          </div>
        </div>
      )}
    </>
  );
}
