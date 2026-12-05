import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import type { ChecklistItem, Trip } from "../types";
import Icona from "./Icona";
import "./Checklist.css";

function Checklist() {
  const trip = useOutletContext<Trip>();   // il viaggio arriva dalla cornice
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [text, setText] = useState("");

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/checklist`)
      .then((res) => res.json())
      .then((data: ChecklistItem[]) => setItems(data));
  }, [trip.id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/checklist`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: ChecklistItem = await res.json();
    // (prima) => ...: parto dalla lista più recente, non da quella di quando ho toccato
    setItems((prima) => [...prima, nuova]);
    setText("");   // il campo si svuota e resta pronto per la prossima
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

      {items.length > 0 && (
        <section className="sezione">
          <div className="sezione-testa">
            <h2>Da portare</h2>
          </div>
          <ul className="voci">
            {items.map((item) => (
              <li key={item.id} className="voce">
                <label className="voce-spunta">
                  <input type="checkbox" checked={item.done === 1} onChange={() => handleToggle(item)} />
                  <span className={item.done ? "voce-testo voce-fatta" : "voce-testo"}>{item.text}</span>
                </label>
                <button className="voce-elimina" aria-label={`Elimina ${item.text}`} onClick={() => handleDelete(item)}>
                  <Icona nome="chiudi" size={18} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="sezione">
        <form className="aggiungi-voce" onSubmit={handleAdd}>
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
        </form>
      </section>
    </>
  );
}

export default Checklist;