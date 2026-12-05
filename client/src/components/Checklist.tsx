import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { ChecklistItem, Gruppo, Trip } from "../types";
import Icona from "./Icona";
import "./Checklist.css";

// I gruppi della valigia, nell'ordine in cui compaiono
const GRUPPI: { gruppo: Gruppo; nome: string }[] = [
  { gruppo: "documenti", nome: "Documenti" },
  { gruppo: "elettronica", nome: "Elettronica" },
  { gruppo: "vestiti", nome: "Vestiti" },
  { gruppo: "igiene", nome: "Igiene" },
  { gruppo: "altro", nome: "Altro" },
];

function Checklist() {
  const trip = useOutletContext<Trip>();   // il viaggio arriva dalla cornice
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [text, setText] = useState("");
  const [gruppo, setGruppo] = useState<Gruppo>("altro");   // resta scelto tra un'aggiunta e l'altra

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/checklist`)
      .then((res) => res.json())
      .then((data: ChecklistItem[]) => setItems(data));
  }, [trip.id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    // Svuoto il campo subito, senza aspettare il server:
    // così puoi già scrivere la prossima cosa
    const testo = text;
    setText("");

    const res = await fetch(`/api/trips/${trip.id}/checklist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: testo, category: gruppo }),
    });

    if (!res.ok) {
      const err = await res.json();
      setText(testo);   // non è stata salvata: rimetto il testo, così non lo perdi
      alert(err.error);
      return;
    }

    const nuova: ChecklistItem = await res.json();
    // (prima) => ...: parto dalla lista più recente, non da quella di quando ho toccato
    setItems((prima) => [...prima, nuova]);
  }

  // Inverte la spunta di una voce
  async function handleToggle(item: ChecklistItem) {
    const res = await fetch(`/api/checklist/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ done: item.done ? 0 : 1 }),   // se era fatta → 0, altrimenti → 1
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const aggiornata: ChecklistItem = await res.json();
    // sostituisco solo la voce cambiata, le altre restano uguali
    setItems((prima) => prima.map((i) => (i.id === aggiornata.id ? aggiornata : i)));
  }

  async function handleDelete(item: ChecklistItem) {
    const res = await fetch(`/api/checklist/${item.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("Non sono riuscito a eliminarla. Riprova.");
      return;
    }
    setItems((prima) => prima.filter((i) => i.id !== item.id));
  }

  // Una riga della lista: tocchi il testo e si spunta, la X la elimina
  function voce(item: ChecklistItem) {
    return (
      <li key={item.id} className="voce">
        <label className="voce-spunta">
          <input type="checkbox" checked={item.done === 1} onChange={() => handleToggle(item)} />
          <span className={item.done ? "voce-testo voce-fatta" : "voce-testo"}>{item.text}</span>
        </label>
        <button className="voce-elimina" aria-label={`Elimina ${item.text}`} onClick={() => handleDelete(item)}>
          <Icona nome="chiudi" size={18} />
        </button>
      </li>
    );
  }

  // Quante voci sono pronte, e che percentuale fanno (per la barra)
  const pronte = items.filter((i) => i.done).length;
  const percentuale = items.length > 0 ? Math.round((pronte / items.length) * 100) : 0;

  return (
    <>
      <section className="sezione">
        {items.length === 0 ? (
          <p className="valigia-vuota">La valigia è vuota. Scrivi qui sotto la prima cosa da portare.</p>
        ) : (
          <>
            <p className="pronte">
              <span className="pronte-numero">{pronte} su {items.length}</span>
              <span className="pronte-testo">{pronte === items.length ? "tutto pronto!" : "cose pronte"}</span>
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
          </>
        )}
      </section>

      {GRUPPI.map(({ gruppo: g, nome }) => {
        // Le voci di questo gruppo. Quelle di prima, senza gruppo, stanno in Altro.
        const voci = items.filter((i) => (i.category ?? "altro") === g);
        if (voci.length === 0) return null;   // i gruppi vuoti non si vedono
        const fatte = voci.filter((i) => i.done).length;

        return (
          <section key={g} className="sezione">
            <div className="sezione-testa">
              <h2>{nome}</h2>
              <span className="conteggio gruppo-conto">{fatte} su {voci.length}</span>
            </div>
            <ul className="voci">{voci.map(voce)}</ul>
          </section>
        );
      })}

      <section className="sezione">
        <form className="aggiungi-voce" onSubmit={handleAdd}>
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
          <div className="aggiungi-riga">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Aggiungi una cosa"
              aria-label="Aggiungi una cosa alla valigia"
              required
            />
            <button type="submit" aria-label="Aggiungi">
              <Icona nome="piu" size={20} />
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

export default Checklist;