import { useEffect, useState } from "react";
import { useViaggio } from "../lib/viaggio";
import type { ChecklistItem, Gruppo, Member } from "../lib/types";
import Icona from "../components/Icona";
import { carica, useFallisce, elimina, invia } from "../lib/api";
import "./Checklist.css";
import Sagome from "../components/Sagome";

// I gruppi della valigia, nell'ordine in cui compaiono
const GRUPPI: { gruppo: Gruppo; nome: string }[] = [
  { gruppo: "documenti", nome: "Documenti" },
  { gruppo: "elettronica", nome: "Elettronica" },
  { gruppo: "vestiti", nome: "Vestiti" },
  { gruppo: "igiene", nome: "Igiene" },
  { gruppo: "altro", nome: "Altro" },
];

function Checklist() {
  const trip = useViaggio();   // il viaggio arriva dalla cornice
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [pronto, setPronto] = useState(false);   // false finché la lista non arriva: intanto le sagome grigie
  const [text, setText] = useState("");
  const [gruppo, setGruppo] = useState<Gruppo>("altro");   // resta scelto tra un'aggiunta e l'altra
  const [modifico, setModifico] = useState(false);          // le X per eliminare si vedono solo qui
  const [members, setMembers] = useState<Member[]>([]);      // chi viaggia: per "Ci pensa Giulia"
  const [chi, setChi] = useState<number | null>(null);      // chi ci pensa alla cosa nuova (null = tu)
  const fallisce = useFallisce();

  useEffect(() => {
    carica(`/api/trips/${trip.id}/checklist`).then((c) => { setItems(c); setPronto(true); }).catch(fallisce);
    carica(`/api/trips/${trip.id}/members`).then(setMembers).catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)

  // Salva una cosa nuova; false se il server ha detto di no
  async function aggiungiCosa(testo: string, category: Gruppo, member_id: number | null) {
    const nuova = await invia<ChecklistItem>(`/api/trips/${trip.id}/checklist`, "POST", { text: testo, category, member_id });
    // (prima) => ...: parto dalla lista più recente, non da quella di quando ho toccato
    if (nuova) setItems((prima) => [...prima, nuova]);
    return !!nuova;
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    // Svuoto il campo subito, senza aspettare il server:
    // così puoi già scrivere la prossima cosa
    const testo = text;
    setText("");
    if (!(await aggiungiCosa(testo, gruppo, chi))) setText(testo);   // non è stata salvata: rimetto il testo, così non lo perdi
  }

  // Inverte la spunta di una voce
  async function handleToggle(item: ChecklistItem) {
    // se era fatta → 0, altrimenti → 1
    const aggiornata = await invia<ChecklistItem>(`/api/checklist/${item.id}`, "PATCH", { done: item.done ? 0 : 1 });
    if (!aggiornata) return;
    // sostituisco solo la voce cambiata, le altre restano uguali
    setItems((prima) => prima.map((i) => (i.id === aggiornata.id ? aggiornata : i)));
  }

  async function handleDelete(item: ChecklistItem) {
    if (!(await elimina(`/api/checklist/${item.id}`))) return;
    setItems((prima) => prima.filter((i) => i.id !== item.id));
  }

  // Una riga della lista: tocchi il testo e si spunta; in "Modifica" compare la X per eliminarla
  function voce(item: ChecklistItem) {
    return (
      <li key={item.id} className="voce">
        <label className="voce-spunta">
          <input type="checkbox" checked={item.done === 1} onChange={() => handleToggle(item)} />
          <span className={item.done ? "voce-testo voce-fatta" : "voce-testo"}>{item.text}</span>
          {nomeDi(item.member_id) && <span className="voce-chi">Ci pensa {nomeDi(item.member_id)}</span>}
        </label>
        {modifico && (
          <button className="voce-elimina" aria-label={`Elimina ${item.text}`} onClick={() => handleDelete(item)}>
            <Icona nome="chiudi" size={18} />
          </button>
        )}
      </li>
    );
  }

  // Il nome di chi ci pensa (non tu: le tue cose non hanno scritte)
  function nomeDi(id: number | null) {
    const m = members.find((x) => x.id === id);
    return m && !m.is_me ? m.name : undefined;
  }

  // Le cose di cui si occupano gli altri: "2 cose le portano Giulia e Marco"
  const degliAltri = items.filter((i) => nomeDi(i.member_id));
  const nomi = [...new Set(degliAltri.map((i) => nomeDi(i.member_id)))];
  const chiLePorta = nomi.length > 1 ? `${nomi.slice(0, -1).join(", ")} e ${nomi.at(-1)}` : nomi[0];

  // Quante voci sono pronte, e che percentuale fanno (per la barra)
  const pronte = items.filter((i) => i.done).length;
  const percentuale = items.length > 0 ? Math.round((pronte / items.length) * 100) : 0;

  if (!pronto) return <Sagome righe={4} />;

  return (
    <>
      <section className="sezione">
        {items.length === 0 ? (
          <p className="nota">La valigia è vuota. Scrivi qui sotto la prima cosa da portare.</p>
        ) : (
          <>
            <p className="pronte">
              <span className="pronte-numero">{pronte} su {items.length}</span>
              <span className="pronte-testo">{pronte === items.length ? "tutto pronto!" : "cose pronte"}</span>
              <button className="aggiungi" aria-pressed={modifico} onClick={() => setModifico(!modifico)}>
                {modifico ? "Fatto" : "Modifica"}
              </button>
            </p>
            <div
              className="barra"
              role="progressbar"
              aria-label="Valigia pronta"
              aria-valuemin={0}
              aria-valuemax={items.length}
              aria-valuenow={pronte}
            >
              <div className="barra-piena" style={{ width: `${percentuale}%` }} />
            </div>
            {degliAltri.length > 0 && (
              <p className="altri-portano">
                {degliAltri.length === 1
                  ? `1 cosa la porta ${chiLePorta}`
                  : `${degliAltri.length} cose le ${nomi.length > 1 ? "portano" : "porta"} ${chiLePorta}`}
              </p>
            )}
          </>
        )}
      </section>

      {/* Sul telefono non conta (display: contents); sul computer i gruppi in due colonne, senza buchi */}
      <div className="gruppi-valigia">
      {GRUPPI.map(({ gruppo: g, nome }) => {
        // Le voci di questo gruppo. Quelle di prima, senza gruppo, stanno in Altro.
        const voci = items.filter((i) => (i.category ?? "altro") === g);
        if (voci.length === 0) return null;   // i gruppi vuoti non si vedono
        const fatte = voci.filter((i) => i.done).length;

        return (
          <section key={g} className="sezione gruppo-valigia">
            <div className="sezione-testa">
              <h2>{nome}</h2>
              <span className="conteggio a-destra">{fatte} su {voci.length}</span>
            </div>
            <ul className="voci">{voci.map(voce)}</ul>
            <AggiungiNelGruppo nome={nome} aggiungi={(testo) => aggiungiCosa(testo, g, null)} />
          </section>
        );
      })}
      </div>

      <section className="sezione">
        <form className="aggiungi-voce" onSubmit={handleAdd}>
          <label className="campo-aggiungi">
            <Icona nome="piu" size={20} />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={items.length === 0 ? "Aggiungi la prima cosa" : "Aggiungi in un altro gruppo"}
              aria-label="Aggiungi una cosa alla valigia"
              enterKeyHint="done"
              required
            />
          </label>
          {/* Il gruppo lo scegli solo mentre scrivi: a campo vuoto non serve */}
          {text && (
            <fieldset className="gruppi">
              <legend>In che gruppo?</legend>
              <div className="gruppi-scelte">
                {GRUPPI.map((x) => (
                  <button
                    key={x.gruppo}
                    type="button"
                    className="scelta-gruppo"
                    aria-pressed={gruppo === x.gruppo}
                    onClick={() => setGruppo(x.gruppo)}
                  >
                    {x.nome}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {/* Chi ci pensa: solo se viaggi con qualcuno */}
          {text && members.some((m) => !m.is_me) && (
            <fieldset className="gruppi">
              <legend>Chi ci pensa?</legend>
              <div className="gruppi-scelte">
                <button type="button" className="scelta-gruppo" aria-pressed={chi === null} onClick={() => setChi(null)}>
                  Tu
                </button>
                {members.filter((m) => !m.is_me).map((m) => (
                  <button key={m.id} type="button" className="scelta-gruppo" aria-pressed={chi === m.id} onClick={() => setChi(m.id)}>
                    {m.name}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </form>
      </section>
    </>
  );
}

// Il campo grigio in fondo a un gruppo: scrivi e premi Invio, la cosa finisce lì (ci pensi tu)
function AggiungiNelGruppo({ nome, aggiungi }: { nome: string; aggiungi: (testo: string) => Promise<boolean> }) {
  const [testo, setTesto] = useState("");

  async function manda(e: React.FormEvent) {
    e.preventDefault();
    const t = testo.trim();
    if (!t) return;
    setTesto("");                         // subito vuoto: puoi scrivere la prossima
    if (!(await aggiungi(t))) setTesto(t);   // non salvata: la rimetto
  }

  return (
    <form className="campo-aggiungi aggiungi-nel-gruppo" onSubmit={manda}>
      <Icona nome="piu" size={20} />
      <input
        value={testo}
        onChange={(e) => setTesto(e.target.value)}
        placeholder={`Aggiungi in ${nome}`}
        aria-label={`Aggiungi una cosa in ${nome}`}
        enterKeyHint="done"
      />
    </form>
  );
}

export default Checklist;
