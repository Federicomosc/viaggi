// Dove compaiono gli avvisi di lib/avvisi.ts: il riquadro in basso e il pannello per confermare.
// In alto, la striscia "Sei offline" quando i dati sono la copia salvata sul telefono (lib/api.ts).
import { useEffect, useState } from "react";
import { archivioAlle } from "../lib/api";
import { collegaAvvisi, PER_RIPENSARCI, type Avviso, type Domanda } from "../lib/avvisi";
import "./Avvisi.css";

export default function Avvisi() {
  const [avviso, setAvviso] = useState<Avviso | null>(null);
  const [avvisoVia, setAvvisoVia] = useState(false);       // sta scendendo per sparire
  const [domanda, setDomanda] = useState<Domanda | null>(null);
  const [domandaVia, setDomandaVia] = useState(false);
  const [salvatoAlle, setSalvatoAlle] = useState(archivioAlle);   // null = i dati sono freschi
  const [orario, setOrario] = useState(0);                       // l'ultima ora mostrata: resta mentre la striscia risale

  useEffect(() => {
    const cambia = (e: Event) => {
      const alle = (e as CustomEvent<number | null>).detail;
      setSalvatoAlle(alle);
      if (alle) setOrario(alle);
    };
    window.addEventListener("kippu-archivio", cambia);
    return () => window.removeEventListener("kippu-archivio", cambia);
  }, []);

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
      {/* Sempre nella pagina, nascosta sopra lo schermo: scende piano quando serve e risale quando torna la rete */}
      <div className={salvatoAlle ? "offline giu" : "offline"} role="status" aria-hidden={!salvatoAlle}>
        Offline · dati {quando(salvatoAlle ?? orario)}
      </div>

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

// "delle 10:30" se sono di oggi, altrimenti "del 14 dic" (corto: la striscia sta tra i bottoni della testata)
function quando(ms: number) {
  const d = new Date(ms);
  const ora = d.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return `delle ${ora}`;
  return `del ${d.toLocaleDateString("it-IT", { day: "numeric", month: "short" })}`;
}
