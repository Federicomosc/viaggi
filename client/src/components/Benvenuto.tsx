// Le schermate di benvenuto: compaiono una volta sola, appena entri la prima volta.
// Quattro pagine brevi su come si usa Kippu; "Salta" le chiude subito.
import { useState } from "react";
import Icona, { type NomeIcona } from "./Icona";
import Logo from "./Logo";
import { segnaVisto, visto } from "../lib/visti";
import "./Benvenuto.css";

type Pagina = { icona: NomeIcona | "logo"; titolo: string; testo: string };

const PAGINE: Pagina[] = [
  {
    icona: "logo",
    titolo: "Benvenuto su Kippu",
    testo: "Il tuo viaggio in un posto solo: voli, hotel, programma, documenti e spese. Ti mostro come funziona in quattro passi.",
  },
  {
    icona: "piu",
    titolo: "Crea un viaggio",
    testo: "Nella Home tocca + in alto: scrivi dove vai e le date. Tutto il resto lo aggiungi quando vuoi.",
  },
  {
    icona: "calendario",
    titolo: "Metti tutto in ordine",
    testo: "In Prenotazioni aggiungi voli, treni e hotel; in Programma cosa fai ogni giorno. La Home del viaggio ti dice cosa manca ancora.",
  },
  {
    icona: "invita",
    titolo: "Viaggia insieme",
    testo: "Invita chi viene con te con un link: vedete lo stesso viaggio, lo modificate insieme e dividete le spese.",
  },
];

export default function Benvenuto() {
  const [aperto, setAperto] = useState(() => !visto("benvenuto"));
  const [n, setN] = useState(0);
  if (!aperto) return null;

  const pagina = PAGINE[n];
  const ultima = n === PAGINE.length - 1;

  function chiudi() {
    segnaVisto("benvenuto");
    setAperto(false);
  }

  return (
    <div className="benvenuto" role="dialog" aria-modal="true" aria-label="Come funziona Kippu">
      <button className="benvenuto-salta" onClick={chiudi}>Salta</button>

      {/* key: a ogni pagina il contenuto riparte, con la sua piccola entrata */}
      <div className="benvenuto-corpo" key={n}>
        <span className="benvenuto-figura" aria-hidden="true">
          {pagina.icona === "logo" ? <Logo size={64} /> : <Icona nome={pagina.icona} size={44} />}
        </span>
        <h1>{pagina.titolo}</h1>
        <p>{pagina.testo}</p>
      </div>

      <div className="benvenuto-piede">
        <span className="benvenuto-puntini" aria-label={`Pagina ${n + 1} di ${PAGINE.length}`}>
          {PAGINE.map((_, i) => <i key={i} className={i === n ? "acceso" : ""} />)}
        </span>
        <div className="benvenuto-bottoni">
          {n > 0 && <button className="benvenuto-indietro" onClick={() => setN(n - 1)}>Indietro</button>}
          <button className="benvenuto-avanti" onClick={() => (ultima ? chiudi() : setN(n + 1))}>
            {ultima ? "Inizia" : "Avanti"}
          </button>
        </div>
      </div>
    </div>
  );
}
