// Un suggerimento che compare la prima volta che apri una scheda del viaggio:
// a cosa serve e come si usa. Sta sopra la barra in basso; "Ho capito" lo chiude per sempre.
import { useState } from "react";
import { segnaVisto, visto } from "../lib/visti";
import "./Suggerimento.css";

// Un testo per scheda (il nome è quello dell'indirizzo: /trips/5/programma)
const TESTI: Record<string, string> = {
  panoramica: "Qui vedi il prossimo volo o hotel e cosa manca al viaggio. Tocca una riga di Da sistemare per sistemarla subito.",
  programma: "Scegli il giorno in alto. Ogni giorno è diviso in mattina, pomeriggio e sera: tocca il campo grigio per aggiungere un'attività.",
  mappa: "I numeri sono le attività del giorno, in ordine. Cambia giorno in alto; tocca un segnaposto per vedere il posto.",
  prenotazioni: "Tocca Aggiungi una prenotazione per mettere voli, treni e hotel. Il codice si copia con un tocco, e puoi allegare il biglietto.",
  altro: "Qui trovi le Spese da dividere, la Valigia e i Documenti del viaggio.",
  spese: "Segna chi ha pagato cosa, in qualsiasi valuta: Kippu calcola chi deve quanto a chi.",
  valigia: "Scrivi cosa portare e spunta quando è in valigia. Puoi dire chi ci pensa.",
};

export default function Suggerimento({ scheda }: { scheda: string }) {
  const chiave = `suggerimento:${scheda}`;
  const [chiuso, setChiuso] = useState(() => visto(chiave));
  const testo = TESTI[scheda];
  if (!testo || chiuso) return null;

  function capito() {
    segnaVisto(chiave);
    setChiuso(true);
  }

  return (
    <aside className="suggerimento" role="status">
      <span className="suggerimento-testo">
        <b>Suggerimento</b>
        {testo}
      </span>
      <button onClick={capito}>Ho capito</button>
    </aside>
  );
}
