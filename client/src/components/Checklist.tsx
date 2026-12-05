import { useEffect, useState } from "react";
import type { ChecklistItem, Trip } from "../types";
import { useOutletContext } from "react-router";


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
    setItems([...items, nuova]);
    setText("");
  }

  // 🆕 inverte la spunta di una voce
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
    // 🆕 sostituisco solo la voce cambiata, le altre restano uguali
    setItems(items.map((i) => (i.id === aggiornata.id ? aggiornata : i)));
  }

  async function handleDelete(id: number) {
    await fetch(`/api/checklist/${id}`, { method: "DELETE" });
    setItems(items.filter((i) => i.id !== id));
  }

  // 🆕 un valore calcolato: quante voci sono già pronte
  const pronte = items.filter((i) => i.done).length;

  return (
    <section>
      <h2>Checklist</h2>

      {items.length === 0 && <p>La lista è vuota: aggiungi la prima cosa da portare.</p>}
      {items.length > 0 && <p>{pronte} di {items.length} pronte</p>}

      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <label>
              <input
                type="checkbox"
                checked={item.done === 1}
                onChange={() => handleToggle(item)}
              />
              <span style={{ textDecoration: item.done ? "line-through" : "none" }}>
                {item.text}
              </span>
            </label>
            <button onClick={() => handleDelete(item.id)}>Elimina</button>
          </li>
        ))}
      </ul>

      <form className="trip-form" onSubmit={handleAdd}>
        <label>
          Nuova voce
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Passaporto"
            required
          />
        </label>
        <button type="submit">Aggiungi</button>
      </form>
    </section>
  );
}

export default Checklist;