import { useEffect, useState } from "react";
import { Link } from "react-router";
import type { Profilo, Trip } from "../lib/types";
import Logo from "../components/Logo";
import Icona from "../components/Icona";
import { Apre } from "../components/Scende";
import Copertina from "../components/Copertina";
import CampiViaggio from "../components/CampiViaggio";
import { oggi, periodo, durata, giorni, giorniTra } from "../lib/date";
import { carica, useFallisce, invia, useModulo } from "../lib/api";
import { fotoCitta } from "../lib/posti";
import { statistiche } from "../lib/statistiche";
import Avatar from "../components/Avatar";
import "../schede/Panoramica.css";   // le righe di "Prima di partire" sono quelle di "Da sistemare"
import "./TripsPage.css";
import Sagome from "../components/Sagome";

// "ottobre 2026": sotto le foto dei viaggi fatti
const meseAnno = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric" });

// profilo: null finché il server non ha risposto
function TripsPage({ profilo }: { profilo: Profilo | null }) {
  // Stato: la lista dei viaggi, all'inizio vuota
  const [trips, setTrips] = useState<Trip[]>([]);
  const [caricati, setCaricati] = useState(false);   // false finché il server non risponde: prima non dico "nessun viaggio"
  const fallisce = useFallisce();
  // La foto di ogni viaggio, da Wikipedia: id del viaggio → indirizzo dell'immagine
  const [foto, setFoto] = useState<Record<number, string>>({});
  // Il modulo "nuovo viaggio" è aperto o chiuso?
  const [showForm, setShowForm] = useState(false);
  // code: la sigla della città, come sulle etichette dei bagagli
  const vuoto = { name: "", start: "", end: "", code: "" };
  const modulo = useModulo(vuoto);

  // useEffect con [] = "esegui questo UNA volta, appena il componente appare"
  useEffect(() => {
    carica("/api/trips").then((lista: Trip[]) => {
      setTrips(lista);
      setCaricati(true);
      // Le foto arrivano una alla volta: la pagina intanto si vede già
      for (const t of lista) {
        fotoCitta(t.citta ?? t.name).then((url) => url && setFoto((f) => ({ ...f, [t.id]: url })));
      }
    }).catch(fallisce);
  }, [fallisce]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nuovoViaggio = await invia<Trip>("/api/trips", "POST", modulo.valori);
    if (!nuovoViaggio) return;
    setTrips([...trips, nuovoViaggio]);
    fotoCitta(nuovoViaggio.name).then((url) => url && setFoto((f) => ({ ...f, [nuovoViaggio.id]: url })));
    modulo.setValori(vuoto);
    setShowForm(false);                                 // chiudo il modulo
  }

  // Divido i viaggi in "da fare" e "già fatti".
  // Le date sono testi "AAAA-MM-GG": confrontarle come testo funziona,
  // perché l'ordine alfabetico coincide con l'ordine delle date.
  const today = oggi();
  const futuri = trips
    .filter((t) => t.end >= today)                      // non ancora finiti
    .sort((a, b) => a.start.localeCompare(b.start));    // il più vicino per primo
  const passati = trips
    .filter((t) => t.end < today)                       // già finiti
    .sort((a, b) => b.start.localeCompare(a.start));    // il più recente per primo

  // Il primo dei futuri va nella copertina, gli altri in "Più avanti"
  const [prossimo, ...piuAvanti] = futuri;
  const numeri = statistiche(trips, today);
  // Kippu è su invito: crea viaggi chi è entrato da un link. trips.length: il profilo può essere di prima dell'invito
  const puoCreare = !!profilo?.ammesso || trips.length > 0;
  const sfondo = (t: Trip) => (foto[t.id] ? { backgroundImage: `url(${foto[t.id]})` } : undefined);

  return (
    <main className="home">
      <div className="home-cima">
        <header className="marchio">
          <Logo />
          <span className="marchio-nome">kippu</span>
          {puoCreare && (
            <button
              className="tondo"
              aria-label="Nuovo viaggio"
              aria-expanded={showForm}
              onClick={() => setShowForm(!showForm)}
            >
              <Icona nome="piu" size={22} />
            </button>
          )}
          <Link to="/account" className="foto-account" aria-label="Il tuo account">
            <Avatar nome={profilo?.nome ?? ""} size={40} />
          </Link>
        </header>

        <Apre aperta={showForm}>
          <form className="trip-form modulo nuovo" onSubmit={handleSubmit}>
            <CampiViaggio modulo={modulo} />
            <div className="modulo-bottoni">
              <button type="submit">Crea viaggio</button>
              <button type="button" className="secondario" onClick={() => { modulo.setValori(vuoto); setShowForm(false); }}>Annulla</button>
            </div>
          </form>
        </Apre>

        {profilo && <p className="saluto">Ciao {profilo.nome}</p>}
        <h1>I miei viaggi</h1>

        {trips.length > 0 && !prossimo && <p className="nota">Nessun viaggio in programma. Tocca + per crearne uno.</p>}
        {/* Ancora nessun viaggio (e il modulo chiuso): un riquadro grande che lo apre, non solo una scritta */}
        {!caricati && <Sagome righe={2} />}
        {caricati && trips.length === 0 && !showForm && puoCreare && (
          <button className="vuota primo-viaggio" onClick={() => setShowForm(true)}>
            <Icona nome="piu" size={20} />
            Crea il tuo primo viaggio
          </button>
        )}
        {caricati && profilo && !puoCreare && (
          <div className="vuota su-invito">
            <Icona nome="invita" size={20} />
            <p><b>Kippu è su invito</b>Per entrare in un viaggio ti serve il link: chiedilo a chi lo organizza.</p>
          </div>
        )}
      </div>

      {prossimo && <Copertina trip={prossimo} foto={foto[prossimo.id]} />}

      {piuAvanti.length > 0 && (
        <section className="sezione">
          <div className="sezione-testa"><h2>Più avanti</h2></div>
          <div className="cartoline">
            {piuAvanti.map((t) => (
              <Link key={t.id} to={`/trips/${t.id}`} className="cartolina">
                <span className="cartolina-foto" style={sfondo(t)}>
                  <span className="etichetta-bagaglio piccola">{t.code ?? t.name.slice(0, 3).toUpperCase()}</span>
                  <span className="cartolina-conto">tra {giorni(giorniTra(today, t.start))}</span>
                </span>
                <span className="cartolina-nome">{t.name}</span>
                <span className="cartolina-date">{periodo(t.start, t.end, false)}, {giorni(durata(t.start, t.end))}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {passati.length > 0 && (
        <section className="sezione">
          <div className="sezione-testa"><h2>I tuoi viaggi</h2></div>
          <p className="ricordi-numeri">
            <span><b>{numeri.viaggi}</b> {numeri.viaggi === 1 ? "viaggio" : "viaggi"}</span>
            <span><b>{numeri.giorni}</b> {numeri.giorni === 1 ? "giorno" : "giorni"} in giro</span>
          </p>
          <div className="ricordi">
            {passati.map((t) => (
              <Link key={t.id} to={`/trips/${t.id}`} className="ricordo" style={sfondo(t)}>
                <span className="ricordo-testo">
                  <b>{t.name}</b>
                  <small>{meseAnno.format(new Date(`${t.start}T12:00`))}</small>
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

export default TripsPage;
