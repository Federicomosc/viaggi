// La pagina del link d'invito (/invito/<codice>): che viaggio è, chi c'è già,
// e il bottone per entrare. Se ci sei già, il bottone ti porta al viaggio.
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import Logo from "../components/Logo";
import Avatar from "../components/Avatar";
import { carica, invia } from "../lib/api";
import { periodo } from "../lib/date";
import type { Invito } from "../lib/types";
import "./InvitoPage.css";

function InvitoPage() {
  const { codice } = useParams();
  const navigate = useNavigate();
  // undefined = in arrivo; { error } = il link non vale più (o non c'è rete)
  const [invito, setInvito] = useState<Invito | { error: string }>();
  const [entrando, setEntrando] = useState(false);

  useEffect(() => {
    carica(`/api/inviti/${codice}`)
      .then(setInvito)
      .catch(() => setInvito({ error: "Non sono riuscito ad aprire l'invito. Riprova." }));
  }, [codice]);

  async function unisciti() {
    setEntrando(true);
    const risposta = await invia<{ trip_id: number }>(`/api/inviti/${codice}`, "POST", {});
    if (risposta) navigate(`/trips/${risposta.trip_id}`);
    else setEntrando(false);
  }

  if (!invito) return null;

  return (
    <main className="invito">
      <header className="marchio">
        <Logo size={40} />
        <span className="marchio-nome">kippu</span>
      </header>

      {"error" in invito ? (
        <>
          <p className="nota">{invito.error}</p>
          <Link to="/" className="invito-bottone">Torna ai tuoi viaggi</Link>
        </>
      ) : (
        <>
          <p className="nota">Sei invitato a</p>
          <h1 className="invito-nome">{invito.trip.name}</h1>
          <p className="invito-date">{periodo(invito.trip.start, invito.trip.end)}</p>

          <ul className="invito-persone" aria-label="Chi c'è già">
            {invito.persone.map((p, i) => (
              <li key={i} title={p.name}>
                <Avatar nome={p.name || "?"} size={36} foto={p.foto} />
              </li>
            ))}
          </ul>

          {invito.ci_sei ? (
            <Link to={`/trips/${invito.trip.id}`} className="invito-bottone">Apri il viaggio</Link>
          ) : (
            <button className="invito-bottone" onClick={unisciti} disabled={entrando}>
              Unisciti
            </button>
          )}
        </>
      )}
    </main>
  );
}

export default InvitoPage;
