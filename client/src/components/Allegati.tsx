// =============================================================
//  ALLEGATI: i file di una prenotazione (o del viaggio) come etichette.
//  Tocchi un'etichetta e il file si apre; "Allega" ne aggiunge uno dal telefono.
//  Le foto si rimpiccioliscono qui prima di partire: così stanno nei 4 MB.
// =============================================================
import { useEffect, useRef, useState } from "react";
import type { Allegato, Booking, Member } from "../lib/types";
import { useViaggioSeCe } from "../lib/viaggio";
import { giornoBreve } from "../lib/date";
import { apriFile, carica, useFallisce, elimina, inviaFile } from "../lib/api";
import Icona from "./Icona";
import "./Allegati.css";
import { avvisa, conferma } from "../lib/avvisi";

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

// Rimpicciolisce e invia un file; false se non è partito (troppo grande o errore)
async function mandaFile(file: File, tripId: number, bookingId: number | null) {
  const { dati, nome } = await rimpicciolisci(file).catch(() => ({ dati: file as Blob, nome: file.name }));
  if (dati.size > MASSIMO) {
    avvisa("Il file è troppo grande: massimo 4 MB");
    return false;
  }
  const dove = `/api/trips/${tripId}/allegati?nome=${encodeURIComponent(nome)}${bookingId ? `&prenotazione=${bookingId}` : ""}`;
  return !!(await inviaFile(dove, dati));
}

async function togliFile(a: Allegato) {
  if (!(await conferma(`Togliere "${a.nome}"? Sparisce per tutti quelli del viaggio.`, "Togli"))) return false;
  return elimina(`/api/allegati/${a.id}`, "Non sono riuscito a toglierlo. Riprova.");
}

// Il bottone che apre la scelta del file dal telefono; `children` è com'è fatto
function ScegliFile({ onFile, className, children }: { onFile: (f: File) => Promise<void>; className: string; children: (carico: boolean) => React.ReactNode }) {
  const scegli = useRef<HTMLInputElement>(null);
  const [carico, setCarico] = useState(false);
  async function scelto(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";   // così si può scegliere di nuovo lo stesso file
    if (!file) return;
    setCarico(true);
    try {
      await onFile(file);
    } finally {
      setCarico(false);
    }
  }
  return (
    <>
      <button className={className} onClick={() => scegli.current?.click()} disabled={carico}>{children(carico)}</button>
      <input ref={scegli} type="file" accept="application/pdf,image/*" hidden onChange={scelto} />
    </>
  );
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
  const togli = async (a: Allegato) => (await togliFile(a)) && cambiati();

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
        <ScegliFile className="allegato allegato-nuovo" onFile={async (f) => void ((await mandaFile(f, tripId, bookingId)) && cambiati())}>
          {(carico) => <><Icona nome="piu" size={16} />{carico ? "Carico..." : testo}</>}
        </ScegliFile>
      )}
    </div>
  );
}

// Il link alla prenotazione online, come un'etichetta: "booking.com ↗". Solo http/https: niente "javascript:"
export function LinkPrenotazione({ url }: { url: string | null }) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  let sito = url;
  try { sito = new URL(url).hostname.replace(/^www\./, ""); } catch { /* indirizzo strano: lo mostro com'è */ }
  return (
    <a className="allegato allegato-link" href={url} target="_blank" rel="noopener noreferrer" title="Apri la prenotazione online">
      <Icona nome="link" size={16} />
      <span className="allegato-nome">{sito}</span>
      <span aria-hidden="true">↗</span>
    </a>
  );
}

// "PDF · 1,2 MB · Marco": cosa è, quanto pesa, chi l'ha messo
function dettaglio(a: Allegato, persone: Member[]) {
  const tipo = a.tipo === "application/pdf" ? "PDF" : "Foto";
  const peso = a.dimensione < 1024 * 1024 ? `${Math.max(1, Math.round(a.dimensione / 1024))} KB` : `${(a.dimensione / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
  const chi = persone.find((p) => p.uid === a.creato_da);
  return [tipo, peso, chi && (chi.is_me ? "Tu" : chi.name)].filter(Boolean).join(" · ");
}

// Una riga: il quadratino col tipo, nome e dettagli; tocchi e si apre
function RigaFile({ a, persone, togli }: { a: Allegato; persone: Member[]; togli?: () => void }) {
  const pdf = a.tipo === "application/pdf";
  return (
    <li className="doc">
      <button className="doc-apri" onClick={() => apriFile(`/api/allegati/${a.id}`)}>
        <span className={pdf ? "doc-tipo doc-tipo-pdf" : "doc-tipo"}>{pdf ? "PDF" : "JPG"}</span>
        <span className="doc-testo">
          <span className="doc-nome">{a.nome.replace(/\.[^.]*$/, "")}</span>
          <span className="doc-dettaglio">{dettaglio(a, persone)}</span>
        </span>
      </button>
      {togli && (
        <button className="doc-togli" aria-label={`Togli ${a.nome}`} onClick={togli}>
          <Icona nome="chiudi" size={18} />
        </button>
      )}
    </li>
  );
}

// La pagina Documenti (scheda Altro → Documenti): i documenti del viaggio
// e, sotto, i biglietti allegati alle prenotazioni, tutti in un posto
export function Documenti({ tripId }: { tripId: number }) {
  const [lista, setLista] = useState<Allegato[]>();
  const [prenotazioni, setPrenotazioni] = useState<Booking[]>([]);
  const [persone, setPersone] = useState<Member[]>([]);
  const ricarica = () => carica(`/api/trips/${tripId}/allegati`).then(setLista);
  const cambiato = useViaggioSeCe()?.cambiato;   // qualcuno ha modificato il viaggio: dati freschi
  const fallisce = useFallisce();
  useEffect(() => {
    carica(`/api/trips/${tripId}/allegati`).then(setLista).catch(fallisce);
    carica(`/api/trips/${tripId}/bookings`).then(setPrenotazioni).catch(fallisce);
    carica(`/api/trips/${tripId}/members`).then(setPersone).catch(fallisce);
  }, [tripId, cambiato, fallisce]);
  if (!lista) return null;

  const delViaggio = lista.filter((a) => a.booking_id === null);
  const conBiglietti = prenotazioni.filter((b) => lista.some((a) => a.booking_id === b.id));
  const togli = (a: Allegato) => async () => void ((await togliFile(a)) && ricarica());

  return (
    <>
      <section className="sezione">
        <h2>Documenti</h2>
        <p className="doc-sottotitolo">Passaporti, assicurazione, visti: li vede chi viaggia con te.</p>
        <ScegliFile className="campo-aggiungi" onFile={async (f) => void ((await mandaFile(f, tripId, null)) && ricarica())}>
          {(carico) => <><Icona nome="piu" size={20} />{carico ? "Carico..." : "Aggiungi un documento"}</>}
        </ScegliFile>
        {delViaggio.length > 0 && (
          <ul className="doc-lista">
            {delViaggio.map((a) => <RigaFile key={a.id} a={a} persone={persone} togli={togli(a)} />)}
          </ul>
        )}
      </section>

      {conBiglietti.length > 0 && (
        <section className="sezione">
          <h2>Biglietti</h2>
          <p className="doc-sottotitolo">Quelli allegati alle prenotazioni. Si cambiano da Prenotazioni.</p>
          {conBiglietti.map((b) => (
            <div key={b.id} className="doc-gruppo">
              <h3 className="doc-gruppo-testa">
                <Icona nome={b.type} size={18} />
                <span className="doc-gruppo-nome">{b.title}</span>
                <span className="doc-gruppo-data">{giornoBreve(b.date)}</span>
              </h3>
              <ul className="doc-lista">
                {lista.filter((a) => a.booking_id === b.id).map((a) => <RigaFile key={a.id} a={a} persone={persone} />)}
              </ul>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export default Allegati;
