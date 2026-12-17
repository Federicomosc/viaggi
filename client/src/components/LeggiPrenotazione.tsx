// =============================================================
//  LEGGI PRENOTAZIONE: in cima al modulo nuovo, "Compila da una mail o un biglietto".
//  Incolli il testo della mail o scegli un PDF / una foto: il server lo fa leggere
//  a Claude e restituisce i campi. Qui non si salva niente: riempie il modulo, decidi tu.
// =============================================================
import { useRef, useState } from "react";
import { inviaFile } from "../lib/api";
import { rimpicciolisci } from "../lib/file";
import Icona from "./Icona";
import "./LeggiPrenotazione.css";
import type { BookingType } from "../lib/types";

// Una prenotazione letta: il tipo e i campi del modulo, tutti testo ("" se non c'erano)
export type Letta = { type: BookingType } & Record<string, string>;

type Props = { tripId: number; onLetta: (lette: Letta[], biglietto: File | null) => void };

export default function LeggiPrenotazione({ tripId, onLetta }: Props) {
  const [aperto, setAperto] = useState(false);
  const [testo, setTesto] = useState("");
  const [leggo, setLeggo] = useState(false);
  const scegli = useRef<HTMLInputElement>(null);

  async function leggi(dati: Blob, biglietto: File | null) {
    setLeggo(true);
    const r = await inviaFile<{ prenotazioni: Letta[] }>(`/api/trips/${tripId}/bookings/leggi`, dati);
    setLeggo(false);
    if (!r) return;   // il motivo l'ha già mostrato inviaFile
    setAperto(false);
    setTesto("");
    onLetta(r.prenotazioni, biglietto);
  }

  async function scelto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (file) leggi((await rimpicciolisci(file).catch(() => ({ dati: file }))).dati, file);
  }

  if (!aperto) {
    return (
      <button type="button" className="leggi-apri" onClick={() => setAperto(true)}>
        <Icona nome="documento" size={18} /> Compila da una mail o un biglietto
      </button>
    );
  }
  return (
    <div className="leggi" aria-busy={leggo}>
      <label>
        Incolla il testo della mail di conferma
        <textarea value={testo} onChange={(e) => setTesto(e.target.value)} rows={5} disabled={leggo}
          placeholder="Gentile cliente, la sua prenotazione…" />
      </label>
      <div className="modulo-bottoni">
        <button type="button" disabled={leggo || !testo.trim()}
          onClick={() => leggi(new Blob([testo], { type: "text/plain" }), null)}>
          {leggo ? "Sto leggendo…" : "Leggi la mail"}
        </button>
        <button type="button" className="secondario" disabled={leggo} onClick={() => scegli.current?.click()}>
          PDF o foto
        </button>
      </div>
      <input ref={scegli} type="file" accept="application/pdf,image/*" hidden onChange={scelto} />
      <p className="leggi-nota">Lo legge Claude (Anthropic). Poi controlli tu i campi prima di salvare.</p>
    </div>
  );
}
