import { useEffect, useState } from "react";
import { useLocation, useOutletContext } from "react-router";
import type { Member, Trip } from "../lib/types";
import { carica, elimina, invia } from "../lib/api";
import Icona from "./Icona";
import "./Insieme.css";

// "In viaggio insieme": i cerchietti di chi viaggia, e il bottone per invitare.
// Per ora "invitare" vuol dire scrivere il nome: con gli account (più avanti)
// la persona riceverà un invito vero e vedrà il viaggio dal suo telefono.
function Insieme() {
  const trip = useOutletContext<Trip>();
  const location = useLocation();
  const [members, setMembers] = useState<Member[]>([]);
  // Si apre già aperto se arrivi dal bottone "invita" in testata
  const [invito, setInvito] = useState(Boolean(location.state?.invita));
  const [aperto, setAperto] = useState<number | null>(null);   // la persona toccata (id)
  const [name, setName] = useState("");

  useEffect(() => {
    carica(`/api/trips/${trip.id}/members`).then(setMembers);
  }, [trip.id]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const nuovo = await invia<Member>(`/api/trips/${trip.id}/members`, "POST", { name });
    if (!nuovo) return;
    setMembers((prima) => [...prima, nuovo]);
    setName("");
    setInvito(false);
  }

  async function handleDelete(m: Member) {
    if (!confirm(`Togliere ${m.name} dal viaggio?`)) return;
    if (!(await elimina(`/api/members/${m.id}`, "Non sono riuscito a toglierla. Riprova."))) return;
    setMembers((prima) => prima.filter((x) => x.id !== m.id));
    setAperto(null);
  }

  // Tu ci sei sempre, anche se il tuo nome non è ancora scritto
  const io = members.find((m) => m.is_me);
  const altri = members.filter((m) => !m.is_me);
  const toccato = altri.find((m) => m.id === aperto);

  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>In viaggio insieme</h2>
      </div>

      <div className="insieme">
        <span className="persona">
          <span className="cerchio cerchio-tu">{io ? io.name[0].toUpperCase() : "?"}</span>
          Tu
        </span>
        {altri.map((m, i) => (
          <button
            key={m.id}
            className="persona"
            aria-expanded={aperto === m.id}
            onClick={() => setAperto(aperto === m.id ? null : m.id)}
          >
            {/* un cerchio bianco e uno grigio, alternati, per distinguerli */}
            <span className={i % 2 === 1 ? "cerchio cerchio-grigio" : "cerchio"}>{m.name[0].toUpperCase()}</span>
            {m.name}
          </button>
        ))}
        {!invito && (
          <button className="invita" onClick={() => setInvito(true)}>
            <Icona nome="invita" size={18} />
            Invita
          </button>
        )}
      </div>

      {toccato && (
        <div className="azioni">
          <button onClick={() => handleDelete(toccato)}>Togli {toccato.name} dal viaggio</button>
        </div>
      )}

      {invito && (
        <form className="trip-form modulo" onSubmit={handleAdd}>
          <label>
            Chi viene con te?
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Giulia" required autoFocus />
          </label>
          <div className="modulo-bottoni">
            <button type="submit">Aggiungi</button>
            <button type="button" className="secondario" onClick={() => setInvito(false)}>Annulla</button>
          </div>
        </form>
      )}
    </section>
  );
}

export default Insieme;
