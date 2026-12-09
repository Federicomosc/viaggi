// =============================================================
//  ALLEGATI: i file di una prenotazione (o del viaggio) come etichette.
//  Tocchi un'etichetta e il file si apre; "Allega" ne aggiunge uno dal telefono.
//  Le foto si rimpiccioliscono qui prima di partire: così stanno nei 4 MB.
// =============================================================
import { useEffect, useRef, useState } from "react";
import type { Allegato } from "../lib/types";
import { apriFile, carica, elimina, inviaFile } from "../lib/api";
import Icona from "./Icona";
import "./Allegati.css";

const MASSIMO = 4 * 1024 * 1024;

// Una foto del telefono (anche HEIC) diventa un JPEG di al massimo 2000 pixel
async function rimpicciolisci(file: File): Promise<{ dati: Blob; nome: string }> {
  if (!file.type.startsWith("image/")) return { dati: file, nome: file.name };
  const foto = await createImageBitmap(file);
  const scala = Math.min(1, 2000 / Math.max(foto.width, foto.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(foto.width * scala);
  tela.height = Math.round(foto.height * scala);
  tela.getContext("2d")!.drawImage(foto, 0, 0, tela.width, tela.height);
  const dati = await new Promise<Blob>((ok, no) => tela.toBlob((b) => (b ? ok(b) : no(new Error("foto"))), "image/jpeg", 0.85));
  return { dati, nome: file.name.replace(/\.[^.]*$/, "") + ".jpg" };
}

type Props = {
  tripId: number;
  bookingId: number | null;
  allegati: Allegato[];        // già filtrati: solo quelli di questa prenotazione
  aggiungi: boolean;           // mostra "Allega"
  testo?: string;              // il testo del bottone
  cambiati: () => void;        // dopo un'aggiunta o un'eliminazione: ricarica la lista
};

function Allegati({ tripId, bookingId, allegati, aggiungi, testo = "Allega biglietto", cambiati }: Props) {
  const scegli = useRef<HTMLInputElement>(null);
  const [carico, setCarico] = useState(false);

  async function scelto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";   // così si può scegliere di nuovo lo stesso file
    if (!file) return;
    setCarico(true);
    try {
      const { dati, nome } = await rimpicciolisci(file).catch(() => ({ dati: file as Blob, nome: file.name }));
      if (dati.size > MASSIMO) {
        alert("Il file è troppo grande: massimo 4 MB");
        return;
      }
      const dove = `/api/trips/${tripId}/allegati?nome=${encodeURIComponent(nome)}${bookingId ? `&prenotazione=${bookingId}` : ""}`;
      if (await inviaFile(dove, dati)) cambiati();
    } finally {
      setCarico(false);
    }
  }

  async function togli(a: Allegato) {
    if (!confirm(`Togliere "${a.nome}"? Sparisce per tutti quelli del viaggio.`)) return;
    if (await elimina(`/api/allegati/${a.id}`, "Non sono riuscito a toglierlo. Riprova.")) cambiati();
  }

  if (allegati.length === 0 && !aggiungi) return null;
  return (
    <div className="allegati">
      {allegati.map((a) => (
        <span key={a.id} className="allegato">
          <button className="allegato-apri" onClick={() => apriFile(`/api/allegati/${a.id}`)}>
            <Icona nome="documento" size={18} />
            <span className="allegato-nome">{a.nome}</span>
          </button>
          {aggiungi && (
            <button className="allegato-togli" aria-label={`Togli ${a.nome}`} onClick={() => togli(a)}>
              <Icona nome="chiudi" size={14} />
            </button>
          )}
        </span>
      ))}
      {aggiungi && (
        <>
          <button className="allegato allegato-nuovo" onClick={() => scegli.current?.click()} disabled={carico}>
            <Icona nome="piu" size={16} />
            {carico ? "Carico..." : testo}
          </button>
          <input ref={scegli} type="file" accept="application/pdf,image/*" hidden onChange={scelto} />
        </>
      )}
    </div>
  );
}

// La sezione "Documenti" (scheda Altro → Documenti): passaporto, assicurazione, visti
export function Documenti({ tripId }: { tripId: number }) {
  const [lista, setLista] = useState<Allegato[]>([]);
  const ricarica = () => carica(`/api/trips/${tripId}/allegati`).then((a: Allegato[]) => setLista(a.filter((x) => x.booking_id === null)));
  useEffect(() => {
    carica(`/api/trips/${tripId}/allegati`).then((a: Allegato[]) => setLista(a.filter((x) => x.booking_id === null)));
  }, [tripId]);
  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>Documenti</h2>
        {lista.length > 0 && <span className="conteggio">{lista.length}</span>}
      </div>
      {lista.length === 0 && <p className="nota documenti-nota">Passaporto, assicurazione, visto: tienili qui, li vede chi viaggia con te.</p>}
      <Allegati tripId={tripId} bookingId={null} allegati={lista} aggiungi testo="Aggiungi documento" cambiati={ricarica} />
    </section>
  );
}

export default Allegati;
