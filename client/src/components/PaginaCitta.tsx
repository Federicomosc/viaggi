// La pagina di una città del viaggio, come una voce di Wikipedia ma per chi ci va:
// la copertina grande (foto che si avvicina piano, nome, date sull'etichetta del bagaglio),
// il tuo soggiorno (quando ci sei, l'hotel, cosa hai in programma lì), i posti da scoprire,
// e la guida: l'indice, le foto e i capitoli (Da sapere, Come spostarsi, Cosa vedere...) da Wikivoyage.
// Si apre dalla Home (Le guide delle città, o una città del Percorso) e da Altro → Le città.
// Indirizzo: /trips/7/citta/Kyoto
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import type { Activity, Booking, Stop } from "../lib/types";
import { carica, useFallisce } from "../lib/api";
import { useViaggio } from "../lib/viaggio";
import { giorniTra, giornoBreve, giornoDopo, giornoSettimana, notti, periodo } from "../lib/date";
import { fotoCitta, indicazioni } from "../lib/posti";
import { guidaCitta, type Guida } from "../lib/guida";
import Icona from "./Icona";
import Consigli from "./Consigli";
import { Apre } from "./Scende";
import "./PaginaCitta.css";

type Dati = { stops: Stop[]; bookings: Booking[]; activities: Activity[] };

// Cambiando città (da un link all'altra) la pagina ricomincia da capo: guida e foto nuove
export default function PaginaCittaPerNome() {
  const { nome = "" } = useParams();
  return <PaginaCitta key={nome} />;
}

function PaginaCitta() {
  const trip = useViaggio();
  const { nome = "" } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [guida, setGuida] = useState<Guida | null | undefined>(undefined);   // undefined = la sto cercando
  const [foto, setFoto] = useState<string | null | undefined>(undefined);
  const [dati, setDati] = useState<Dati | null>(null);
  const [aperto, setAperto] = useState<string | null>(null);     // il capitolo della guida aperto
  const [grande, setGrande] = useState<string | null>(null);     // la foto aperta a tutto schermo
  const [chiudoFoto, setChiudoFoto] = useState(false);
  const capitoli = useRef<HTMLUListElement>(null);

  useEffect(() => {
    guidaCitta(nome).then(setGuida);
    fotoCitta(nome).then(setFoto);
  }, [nome]);

  const fallisce = useFallisce();
  useEffect(() => {
    const chiedi = (cosa: string) => carica(`/api/trips/${trip.id}/${cosa}`);
    Promise.all([chiedi("stops"), chiedi("bookings"), chiedi("activities")])
      .then(([stops, bookings, activities]) => setDati({ stops, bookings, activities }))
      .catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);

  // Il tuo soggiorno: le tappe in questa città, e quello che cade in quei giorni.
  // Il giorno in cui cambi città conta per tutte e due: l'hotel conta per la città dove fai il check-in
  // (non l'ultimo giorno, quando riparti); un'attività che nel luogo nomina un'altra città del viaggio va a quella
  const tappe = dati?.stops.filter((s) => s.city === nome) ?? [];
  const inCitta = (giorno: string) => tappe.some((s) => giorno >= s.start && giorno <= s.end);
  const notteQui = (giorno: string) => tappe.some((s) => giorno >= s.start && (giorno < s.end || s.start === s.end));
  const altraCitta = (luogo: string | null) =>
    dati?.stops.some((s) => s.city !== nome && luogo?.toLowerCase().includes(s.city.toLowerCase()));
  const hotel = dati?.bookings.filter((b) => b.type === "hotel" && notteQui(b.date)) ?? [];
  const attivita = (dati?.activities.filter((a) => inCitta(a.date) && !altraCitta(a.place)) ?? [])
    .sort((a, b) => (a.date + (a.time ?? "99:99")).localeCompare(b.date + (b.time ?? "99:99")));
  const totNotti = tappe.reduce((n, s) => n + giorniTra(s.start, s.end), 0);
  // "Da scoprire" intorno al primo giorno pieno in città (il primo spesso è di viaggio)
  const primo = tappe[0] && (tappe[0].start < tappe[0].end ? giornoDopo(tappe[0].start) : tappe[0].start);
  // La copertina: la foto di Wikipedia; se non c'è, la prima della guida
  const copertina = foto ?? (foto === null ? guida?.foto[0] : undefined);

  // Indietro: dove eri prima (Altro o la Home); se hai aperto la pagina da un link, ci va lo stesso
  const daAltro = (location.state as { da?: string } | null)?.da === "altro";
  const indietro = () => (location.key === "default" ? navigate(`/trips/${trip.id}/${daAltro ? "altro" : "panoramica"}`) : navigate(-1));

  // Dall'indice: apro il capitolo e ci porto la pagina (piano)
  function vaiA(titolo: string) {
    setAperto(titolo);
    window.setTimeout(() => {
      capitoli.current?.querySelector(`[data-capitolo="${CSS.escape(titolo)}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  }

  return (
    <article className="citta">
      {/* ---------- La copertina ---------- */}
      <header className="citta-copertina">
        {copertina && <img src={copertina} alt="" />}
        <button className="citta-indietro" onClick={indietro}>
          <Icona nome="indietro" size={18} /> {daAltro ? "Altro" : "Home"}
        </button>
        {tappe[0] && <span className="citta-etichetta">{tappe.map((s) => periodo(s.start, s.end, false)).join(" · ")}</span>}
        <div className="citta-titolo">
          <h1 style={{ "--lettere": nome.length } as React.CSSProperties}>{nome}</h1>
          {tappe.length > 0 && (
            <p>
              {totNotti ? notti(totNotti) : "In giornata"}
              {hotel.length > 0 && ` · ${hotel.length === 1 ? "1 hotel" : `${hotel.length} hotel`}`}
              {attivita.length > 0 && ` · ${attivita.length} attività`}
            </p>
          )}
        </div>
      </header>

      <div className="citta-foglio">
        {/* ---------- Il tuo soggiorno ---------- */}
        {tappe.length > 0 && (
          <section className="sezione citta-entra" style={{ "--i": 0 } as React.CSSProperties}>
            <div className="sezione-testa"><h2>Il tuo soggiorno</h2></div>
            {hotel.map((h) => (
              <div key={h.id} className="citta-hotel">
                <span className="citta-hotel-icona"><Icona nome="hotel" size={22} /></span>
                <span className="citta-hotel-testo">
                  <span className="citta-hotel-nome">{h.title}</span>
                  <span className="citta-hotel-quando">
                    Check-in {giornoBreve(h.date)}{h.depart_time && ` alle ${h.depart_time}`}
                  </span>
                </span>
                <a className="citta-portami" href={indicazioni([h.title, h.place].filter(Boolean).join(", "))} target="_blank" rel="noreferrer">
                  <Icona nome="luogo" size={16} /> Portami lì
                </a>
              </div>
            ))}
            {attivita.length > 0 && (
              <>
                <h3 className="citta-sottotitolo">In programma qui</h3>
                {/* Un riquadro per giorno: la piastrella del giorno (come nella mappa) e le attività una per riga */}
                <ul className="citta-giorni">
                  {[...new Set(attivita.map((a) => a.date))].map((g) => {
                    const qui = attivita.filter((a) => a.date === g);
                    return (
                      <li key={g}>
                        <Link className="citta-giorno" to={`/trips/${trip.id}/programma`} state={{ giorno: g }}>
                          <span className="citta-giorno-data"><span>{giornoSettimana(g)}</span><b>{Number(g.slice(8))}</b></span>
                          <span className="citta-giorno-cose">
                            {qui.slice(0, 3).map((a) => (
                              <span key={a.id}>{a.time && <b>{a.time}</b>}{a.title}</span>
                            ))}
                            {qui.length > 3 && <span className="citta-giorno-altre">e altre {qui.length - 3}</span>}
                          </span>
                          <Icona nome="avanti" size={16} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        )}

        {/* ---------- I posti con la foto intorno alla città (gli stessi della Home) ---------- */}
        {primo && <Consigli giorno={primo} titolo={`Da scoprire a ${nome}`} />}

        {/* ---------- La guida ---------- */}
        <section className="sezione citta-entra" style={{ "--i": 1 } as React.CSSProperties}>
          <div className="sezione-testa"><h2>La guida</h2></div>
          {guida === undefined && (
            <div className="citta-attesa-righe" aria-label={`Cerco la guida di ${nome}`}>
              <span /><span /><span />
            </div>
          )}
          {guida === null && (
            <p className="citta-attesa">
              Non ho trovato una guida per {nome}.{" "}
              <a href={`https://it.wikipedia.org/w/index.php?search=${encodeURIComponent(nome)}`} target="_blank" rel="noreferrer">Cercala su Wikipedia ↗</a>
            </p>
          )}
          {guida && (
            <>
              {guida.inglese && <p className="citta-attesa">In italiano non c'è una guida di {nome}: questa è in inglese.</p>}

              {/* Le prime righe, da leggere subito */}
              {guida.intro.slice(0, 2).map((p, i) => <p key={i} className="citta-intro">{p}</p>)}

              {/* L'indice: tocchi un capitolo e la pagina ti ci porta, già aperto */}
              <div className="citta-indice">
                {guida.sezioni.map((s) => (
                  <button key={s.titolo} onClick={() => vaiA(s.titolo)}>
                    {s.titolo}
                  </button>
                ))}
              </div>

              {/* Le foto della guida: si scorrono di lato, toccandone una si apre grande */}
              {guida.foto.length > 0 && (
                <ul className="citta-foto">
                  {guida.foto.map((f, i) => (
                    <li key={f} style={{ "--i": i } as React.CSSProperties}>
                      <button onClick={() => { setGrande(f); setChiudoFoto(false); }} aria-label="Apri la foto">
                        <img src={f} alt="" loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {/* I capitoli: chiusi, si aprono uno alla volta (scendono piano, come i moduli) */}
              <ul className="citta-capitoli" ref={capitoli}>
                {guida.sezioni.map((s, i) => (
                  <li key={s.titolo} data-capitolo={s.titolo} style={{ "--i": i } as React.CSSProperties}>
                    <button className="citta-capitolo" aria-expanded={aperto === s.titolo}
                      onClick={() => setAperto(aperto === s.titolo ? null : s.titolo)}>
                      <span className="citta-capitolo-titolo">{s.titolo}</span>
                      <Icona nome="avanti" size={16} />
                    </button>
                    <Apre aperta={aperto === s.titolo}>
                      <div className="citta-testo">
                        {s.blocchi.map((b, j) => ("titolo" in b ? <h4 key={j}>{b.titolo}</h4> : <p key={j}>{b.testo}</p>))}
                      </div>
                    </Apre>
                  </li>
                ))}
              </ul>

              {/* La licenza dei testi chiede di dire da dove vengono */}
              <p className="citta-fonte">
                Testi e foto da <a href={guida.url} target="_blank" rel="noreferrer">{guida.fonte} ↗</a> e Wikimedia Commons, licenza CC BY-SA 4.0
              </p>
            </>
          )}
        </section>
      </div>

      {/* La foto a tutto schermo: si apre ingrandendosi, un tocco la chiude */}
      {grande && (
        <div className={chiudoFoto ? "citta-grande via" : "citta-grande"} role="dialog" aria-label="Foto"
          onClick={() => setChiudoFoto(true)} onAnimationEnd={(e) => { if (chiudoFoto && e.target === e.currentTarget) setGrande(null); }}>
          <img src={grande} alt="" />
        </div>
      )}
    </article>
  );
}
