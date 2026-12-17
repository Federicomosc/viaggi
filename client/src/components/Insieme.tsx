import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { Member } from "../lib/types";
import { carica, useFallisce, elimina, invia } from "../lib/api";
import { copiaCodice } from "../lib/copia";
import { contiAperti } from "../lib/spese";
import Avatar from "./Avatar";
import Icona from "./Icona";
import "./Insieme.css";
import { conferma } from "../lib/avvisi";

// "In viaggio insieme": chi viaggia (ognuno col suo account), e il link per invitare.
// Chi apre il link ed entra vede il viaggio dal suo telefono e può modificarlo.
function Insieme() {
  const trip = useViaggio();
  const location = useLocation();
  const [members, setMembers] = useState<Member[]>([]);
  // Il pannello del link si apre già aperto se arrivi dal bottone "invita" in testata
  const [pannello, setPannello] = useState(Boolean(location.state?.invita));
  const [invito, setInvito] = useState(trip.invito);   // cambia con "Nuovo link"
  const [copiato, setCopiato] = useState(false);
  const [aperto, setAperto] = useState<number | null>(null);   // la persona toccata (id)
  const fallisce = useFallisce();

  useEffect(() => {
    carica(`/api/trips/${trip.id}/members`).then(setMembers).catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)

  const link = `${window.location.origin}/invito/${invito}`;   // window: useLocation() non ha il dominio

  async function condividi() {
    if (navigator.share) {
      // Il foglio di condivisione del telefono: WhatsApp, Messaggi, ...
      await navigator.share({ title: `Vieni a ${trip.name} con me su Kippu`, url: link }).catch(() => {});
    } else if (await copiaCodice(link)) {
      setCopiato(true);
    }
  }

  async function nuovoLink() {
    if (!(await conferma("Il link di prima smetterà di funzionare. Chi è già nel viaggio resta.", "Crea un link nuovo"))) return;
    const risposta = await invia<{ invito: string }>(`/api/trips/${trip.id}/nuovo-link`, "POST", {});
    if (!risposta) return;
    setInvito(risposta.invito);
    setCopiato(false);
  }

  async function togli(m: Member) {
    const aperti = contiAperti(await carica(`/api/trips/${trip.id}/spese`), m.uid);
    const avviso = aperti ? `\n\nAttenzione: nelle spese ${m.name} ${aperti}. I conti restano, ma non potrà più vederli.` : "";
    if (!(await conferma(`Togliere ${m.name} dal viaggio?${avviso}`, "Togli"))) return;
    if (!(await elimina(`/api/members/${m.id}`, "Non sono riuscito a toglierla. Riprova."))) return;
    setMembers((prima) => prima.filter((x) => x.id !== m.id));
    setAperto(null);
  }

  // Il server ti manda per primo
  const toccato = members.find((m) => m.id === aperto);

  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>In viaggio insieme</h2>
      </div>

      <div className="insieme">
        {members.map((m) =>
          m.is_me ? (
            <span key={m.id} className="persona">
              <Avatar nome={m.name || "?"} size={44} foto={m.foto} />
              Tu
            </span>
          ) : (
            <button
              key={m.id}
              className="persona"
              aria-expanded={aperto === m.id}
              onClick={() => setAperto(aperto === m.id ? null : m.id)}
            >
              <Avatar nome={m.name || "?"} size={44} foto={m.foto} />
              {m.name}
            </button>
          )
        )}
        {!pannello && (
          <button className="invita" onClick={() => setPannello(true)}>
            <Icona nome="invita" size={18} />
            Invita
          </button>
        )}
      </div>

      {/* Toccando una persona: chi ha creato il viaggio può toglierla; gli altri vedono solo il nome */}
      {toccato && (
        <div className="azioni">
          {trip.sei_creatore ? (
            <button onClick={() => togli(toccato)}>Togli {toccato.name} dal viaggio</button>
          ) : (
            <p className="nota">{toccato.creatore ? `${toccato.name} ha creato il viaggio` : toccato.name}</p>
          )}
        </div>
      )}

      {pannello && (
        <div className="trip-form modulo">
          <p className="nota">Manda questo link a chi viene con te: entrando vedrà il viaggio e potrà modificarlo.</p>
          <p className="invito-link">{link}</p>
          <div className="modulo-bottoni">
            <button onClick={condividi}>{copiato ? "Link copiato ✓" : "Condividi"}</button>
            <button className="secondario" onClick={nuovoLink}>Nuovo link</button>
            <button className="secondario" onClick={() => setPannello(false)}>Chiudi</button>
          </div>
        </div>
      )}
    </section>
  );
}

export default Insieme;
