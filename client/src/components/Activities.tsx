import { useEffect, useRef, useState } from "react";
import { useLocation, useOutletContext } from "react-router";
import type { Activity, Categoria, Trip } from "../types";
import Icona, { type NomeIcona } from "./Icona";
import { elencoGiorni, giornoLungo, giornoSettimana, oggi, oraAdesso } from "../date";
import "./Activities.css";

// Le parti della giornata. Un'attività va nella parte in cui cade la sua ora:
// "09:30" è tra "00:00" e "12:00", quindi Mattina.
// Le ore "HH:MM" si confrontano come testo, proprio come le date.
const PARTI = [
  { nome: "Mattina", da: "00:00", a: "12:00", ora: "09:00", quando: "la mattina", esempio: "Tempio Senso-ji" },
  { nome: "Pomeriggio", da: "12:00", a: "18:00", ora: "15:00", quando: "il pomeriggio", esempio: "Giro ad Akihabara" },
  { nome: "Sera", da: "18:00", a: "24:00", ora: "20:00", quando: "la sera", esempio: "Cena a Omoide Yokocho" },
];

// Le categorie, con il nome da mostrare e l'icona del quadratino
const CATEGORIE: { categoria: Categoria; nome: string; icona: NomeIcona }[] = [
  { categoria: "visita", nome: "Visita", icona: "visita" },
  { categoria: "cibo", nome: "Cibo", icona: "cibo" },
  { categoria: "shopping", nome: "Shopping", icona: "shopping" },
  { categoria: "altro", nome: "Altro", icona: "luogo" },
];

function Activities() {
  const trip = useOutletContext<Trip>();
  const giorni = elencoGiorni(trip.start, trip.end);
  const [activities, setActivities] = useState<Activity[]>([]);
  const location = useLocation();
  // Il giorno scelto: quello chiesto dalla Panoramica, se c'è;
  // altrimenti oggi se siamo in viaggio, altrimenti il primo
  const [giorno, setGiorno] = useState(() => {
    const chiesto = location.state?.giorno;
    if (giorni.includes(chiesto)) return chiesto as string;
    return giorni.includes(oggi()) ? oggi() : trip.start;
  });
  const [aggiungo, setAggiungo] = useState<string | null>(null);   // in quale parte è aperto il modulo
  const [aperta, setAperta] = useState<number | null>(null);       // l'attività aperta (id)
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [place, setPlace] = useState("");
  const [category, setCategory] = useState<Categoria | null>(null);
  const striscia = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch(`/api/trips/${trip.id}/activities`)
      .then((res) => res.json())
      .then((data: Activity[]) => setActivities(data));
  }, [trip.id]);

  // Nei viaggi lunghi la striscia esce dallo schermo:
  // porto in vista il giorno scelto
  useEffect(() => {
    striscia.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [giorno]);

  function scegliGiorno(g: string) {
    setGiorno(g);
    setAggiungo(null);   // cambiando giorno chiudo modulo e attività aperta
    setAperta(null);
  }

  // Apro il modulo in una parte, con l'ora già messa (si può cambiare)
  function apriModulo(nome: string, ora: string) {
    setAggiungo(nome);
    setTitle("");
    setTime(ora);
    setEndTime("");
    setPlace("");
    setCategory(null);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();

    const res = await fetch(`/api/trips/${trip.id}/activities`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, date: giorno, time, end_time: endTime, place, category }),
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error);
      return;
    }

    const nuova: Activity = await res.json();
    // aggiungo e riordino per giorno + ora
    // (prima) => ...: parto dalla lista più recente, come nella Valigia
    setActivities((prima) =>
      [...prima, nuova].sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")))
    );
    setAggiungo(null);   // chiudo il modulo
  }

  async function handleDelete(a: Activity) {
    if (!confirm(`Eliminare "${a.title}"?`)) return;
    const res = await fetch(`/api/activities/${a.id}`, { method: "DELETE" });
    if (!res.ok) {
      alert("Non sono riuscito a eliminarla. Riprova.");
      return;
    }
    setActivities((prima) => prima.filter((x) => x.id !== a.id));
  }

  const delGiorno = activities.filter((a) => a.date === giorno);
  const senzaOra = delGiorno.filter((a) => !a.time);
  // Se il giorno scelto è oggi, la prossima attività ha l'ora in rosso
  const adesso = oraAdesso();
  const prossima = giorno === oggi() ? delGiorno.find((a) => a.time && a.time >= adesso) : undefined;

  // La categoria di un'attività, con nome e icona (undefined se non ce l'ha)
  function categoriaDi(a: Activity) {
    return CATEGORIE.find((c) => c.categoria === a.category);
  }

  // L'elenco delle attività di una sezione.
  // Tocchi una riga e sotto compare "Elimina attività".
  function elenco(lista: Activity[]) {
    return (
      <ul className="attivita">
        {lista.map((a) => (
          <li key={a.id}>
            <button
              className="attivita-riga"
              aria-expanded={aperta === a.id}
              onClick={() => setAperta(aperta === a.id ? null : a.id)}
            >
              {a.time && (
                <span className="ora-colonna">
                  <span className={a.id === prossima?.id ? "ora ora-prossima" : "ora"}>{a.time}</span>
                  {a.end_time && <span className="fino">fino {a.end_time}</span>}
                </span>
              )}
              <span className="attivita-icona">
                <Icona nome={categoriaDi(a)?.icona ?? "luogo"} />
              </span>
              <span className="attivita-testo">
                {categoriaDi(a) && <span className="attivita-categoria">{categoriaDi(a)?.nome}</span>}
                <span className="attivita-titolo">{a.title}</span>
                {a.place && (
                  <span className="attivita-luogo">
                    <Icona nome="luogo" size={14} />
                    {a.place}
                  </span>
                )}
              </span>
            </button>
            {aperta === a.id && (
              <div className="azioni">
                <button onClick={() => handleDelete(a)}>Elimina attività</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <section className="sezione sezione-giorni">
        <div className="giorni" ref={striscia}>
          {giorni.map((g) => (
            <button
              key={g}
              className="giorno"
              aria-pressed={g === giorno}
              aria-label={giornoLungo(g)}
              onClick={() => scegliGiorno(g)}
            >
              <span className="giorno-nome">{giornoSettimana(g)}</span>
              {/* gli ultimi due caratteri della data: "05" → 5 */}
              <span className="giorno-numero">{Number(g.slice(8))}</span>
              <span className={activities.some((a) => a.date === g) ? "puntino puntino-pieno" : "puntino"} />
            </button>
          ))}
        </div>

        <div className="giorno-titolo">
          <h2>{giornoLungo(giorno)}</h2>
          <span className="conteggio">
            {delGiorno.length === 0 ? "Giorno libero" : `${delGiorno.length} attività`}
          </span>
        </div>
      </section>

      {senzaOra.length > 0 && (
        <section className="sezione">
          <div className="sezione-testa">
            <h2>Senza orario</h2>
          </div>
          {elenco(senzaOra)}
        </section>
      )}

      {PARTI.map(({ nome, da, a, ora, quando, esempio }) => {
        const lista = delGiorno.filter((x) => x.time && x.time >= da && x.time < a);

        return (
          <section key={nome} className="sezione">
            <div className="sezione-testa">
              <h2>{nome}</h2>
              <button className="aggiungi" aria-label={`Aggiungi un'attività ${quando}`} onClick={() => apriModulo(nome, ora)}>
                <Icona nome="piu" size={18} />
                Aggiungi
              </button>
            </div>

            {aggiungo === nome && (
              <form className="trip-form modulo" onSubmit={handleAdd}>
                <label>
                  Cosa fai?
                  <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={esempio} required autoFocus />
                </label>
                <fieldset className="categorie">
                  <legend>Che cos'è?</legend>
                  <div className="categorie-scelte">
                    {CATEGORIE.map((c) => (
                      <button
                        key={c.categoria}
                        type="button"
                        className="categoria"
                        aria-pressed={category === c.categoria}
                        onClick={() => setCategory(category === c.categoria ? null : c.categoria)}
                      >
                        <Icona nome={c.icona} />
                        {c.nome}
                      </button>
                    ))}
                  </div>
                </fieldset>
                <div className="modulo-coppia">
                  <label>
                    Dalle
                    <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
                  </label>
                  <label>
                    Alle (facoltativa)
                    <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                  </label>
                </div>
                <label>
                  Luogo (facoltativo)
                  <input value={place} onChange={(e) => setPlace(e.target.value)} />
                </label>
                <div className="modulo-bottoni">
                  <button type="submit">Salva</button>
                  <button type="button" className="secondario" onClick={() => setAggiungo(null)}>Annulla</button>
                </div>
              </form>
            )}

            {lista.length === 0 && aggiungo !== nome && (
              <button className="vuota" onClick={() => apriModulo(nome, ora)}>
                <Icona nome="piu" size={18} />
                Aggiungi qualcosa {quando}
              </button>
            )}

            {lista.length > 0 && elenco(lista)}
          </section>
        );
      })}
    </>
  );
}

export default Activities;
