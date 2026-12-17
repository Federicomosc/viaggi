import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { Activity, Booking, Categoria, Stop } from "../lib/types";
import CalendarioCitta from "../components/CalendarioCitta";
import Icona, { type NomeIcona } from "../components/Icona";
import { elencoGiorni, giorniTra, giornoLungo, giornoSettimana, oggi, oraAdesso } from "../lib/date";
import { carica, useFallisce, elimina, invia, useModulo } from "../lib/api";
import CampoLuogo from "../components/CampoLuogo";
import Scende, { Apre } from "../components/Scende";
import Consigli from "../components/Consigli";
import type { Punto } from "../lib/mappa";
import "./Activities.css";
// La mappa del giorno (solo computer) si scarica a parte, con la libreria della cartina: il telefono non la usa
const MappaGiorno = lazy(() => import("../components/MappaGiorno"));
import { useLargo } from "../lib/useLargo";
import { eliminaConAnnulla } from "../lib/avvisi";
import { indicazioni } from "../lib/posti";
import Sagome from "../components/Sagome";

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
  const trip = useViaggio();
  const giorni = elencoGiorni(trip.start, trip.end);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [pronto, setPronto] = useState(false);   // false finché la lista non arriva: intanto le sagome grigie
  const [hotels, setHotels] = useState<Booking[]>([]);   // per la riga "Notte" in fondo alla sera
  const location = useLocation();
  const largo = useLargo();
  const navigate = useNavigate();
  // Il giorno scelto: quello chiesto dalla Panoramica, se c'è;
  // altrimenti oggi se siamo in viaggio, altrimenti il primo
  const [giorno, setGiorno] = useState(() => {
    const chiesto = location.state?.giorno;
    if (giorni.includes(chiesto)) return chiesto as string;
    return giorni.includes(oggi()) ? oggi() : trip.start;
  });
  // in quale parte è aperto il modulo; dalla fila "Aggiungi" della Panoramica è già aperto nella Mattina
  const [aggiungo, setAggiungo] = useState<string | null>(location.state?.aggiungi ? PARTI[0].nome : null);
  const [chiudo, setChiudo] = useState(false);   // il modulo sta risalendo (poi sparisce)
  const daHome = useRef(!!location.state?.aggiungi);   // aperto dalla Home: Annulla ti riporta lì
  const [aperta, setAperta] = useState<number | null>(null);       // l'attività aperta (id)
  const [modifico, setModifico] = useState<number | null>(null);   // l'attività che sto modificando (id)
  // I campi del modulo, con gli stessi nomi che usa il server
  const vuoto = { title: "", time: "", end_time: "", place: "", transfer: "", booked: "", transfer_after: "" };
  const { valori, setValori, campo } = useModulo(aggiungo ? { ...vuoto, time: PARTI[0].ora } : vuoto);
  const [category, setCategory] = useState<Categoria | null>(null);
  // Il posto scelto dai risultati della ricerca: le sue coordinate esatte (null = scritto a mano)
  const [coord, setCoord] = useState<{ lat: number; lng: number } | null>(null);
  const [citta, setCitta] = useState<Punto[]>([]);   // le città del percorso, per cercare i posti vicino a dove sei
  const striscia = useRef<HTMLDivElement>(null);
  const [stops, setStops] = useState<Stop[]>([]);   // le città, per i colori del calendario
  const fallisce = useFallisce();
  // Settimana (la striscia) o Mese (il calendario): la scelta resta anche cambiando pagina
  const [mese, setMese] = useState(() => localStorage.getItem("programma-vista") !== "settimana");
  function scegliVista(m: boolean) {
    setMese(m);
    localStorage.setItem("programma-vista", m ? "mese" : "settimana");
  }

  // Quello che chiede la Panoramica vale una volta: se ricarichi la pagina, il modulo non si riapre
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    carica(`/api/trips/${trip.id}/activities`).then((a) => { setActivities(a); setPronto(true); }).catch(fallisce);
    carica(`/api/trips/${trip.id}/bookings`).then((data: Booking[]) => setHotels(data.filter((b) => b.type === "hotel")));
    carica(`/api/trips/${trip.id}/stops`).then(setStops).catch(fallisce);
    carica(`/api/trips/${trip.id}/mappa?cerca=0`).then((d: { punti: Punto[] }) => setCitta(d.punti.filter((p) => p.tipo === "citta")));
  }, [trip.id, trip.cambiato, fallisce]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)
  const cittaDelGiorno = citta.find((c) => c.data <= giorno && giorno <= (c.fine ?? c.data)) ?? null;

  // Nei viaggi lunghi la striscia esce dallo schermo:
  // porto in vista il giorno scelto
  useEffect(() => {
    striscia.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [giorno, mese]);

  function scegliGiorno(g: string) {
    setGiorno(g);
    setAggiungo(null);   // cambiando giorno chiudo modulo e attività aperta
    setAperta(null);
  }

  // Apro il modulo in una parte, con l'ora già messa (si può cambiare)
  function apriModulo(nome: string, ora: string) {
    setChiudo(false);
    setAggiungo(nome);
    setModifico(null);
    setValori({ ...vuoto, time: ora });
    setCategory(null);
    setCoord(null);
  }

  // Apro il modulo su un'attività che c'è già, con dentro i suoi valori.
  // ?? "": dove il valore manca (null) metto un campo vuoto
  function apriModifica(a: Activity) {
    setChiudo(false);
    setModifico(a.id);
    setAggiungo(null);
    setValori({
      title: a.title,
      time: a.time ?? "",
      end_time: a.end_time ?? "",
      place: a.place ?? "",
      transfer: a.transfer ?? "",
      booked: a.booked ?? "",
      transfer_after: a.transfer_after ?? "",
    });
    setCategory(a.category);
    setCoord(a.lat !== null && a.lng !== null ? { lat: a.lat, lng: a.lng } : null);
  }

  // Salva il modulo: se sto modificando un'attività uso PUT, altrimenti POST per crearne una nuova
  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const dati = { ...valori, date: giorno, category, lat: coord?.lat ?? null, lng: coord?.lng ?? null };
    const salvata = modifico
      ? await invia<Activity>(`/api/activities/${modifico}`, "PUT", dati)
      : await invia<Activity>(`/api/trips/${trip.id}/activities`, "POST", dati);
    if (!salvata) return;
    // tolgo la versione vecchia (se c'era), metto quella salvata e riordino per giorno + ora
    setActivities((prima) =>
      [...prima.filter((x) => x.id !== salvata.id), salvata].sort((a, b) =>
        (a.date + (a.time ?? "99:99")).localeCompare(b.date + (b.time ?? "99:99"))
      )
    );
    chiudiModulo();
    setAperta(null);
  }

  // Chiudo il modulo: prima giù la tastiera, poi il modulo risale piano (components/Scende) e solo alla fine sparisce
  function chiudiModulo() {
    daHome.current = false;
    setChiudo(true);
  }
  function annulla() {
    if (daHome.current) {   // aperto dalla Home: torni alla Home
      daHome.current = false;
      navigate(-1);
      return;
    }
    chiudiModulo();
  }
  function fineChiusura() {
    setAggiungo(null);
    setModifico(null);
    setChiudo(false);
  }

  function handleDelete(a: Activity, bottone?: Element) {
    eliminaConAnnulla(`Eliminata "${a.title}"`,
      () => setActivities((prima) => prima.filter((x) => x.id !== a.id)),
      () => setActivities((prima) => [...prima, a].sort((x, y) =>
        (x.date + (x.time ?? "99:99")).localeCompare(y.date + (y.time ?? "99:99")))),
      () => elimina(`/api/activities/${a.id}`), bottone);
  }

  const delGiorno = activities.filter((a) => a.date === giorno);
  const senzaOra = delGiorno.filter((a) => !a.time);
  // Se il giorno scelto è oggi, la prossima attività ha l'ora in rosso
  const adesso = oraAdesso();
  const prossima = giorno === oggi() ? delGiorno.find((a) => a.time && a.time >= adesso) : undefined;

  // L'hotel dove dormi la notte del giorno scelto: entri prima o quel giorno,
  // ed esci dopo. Senza check-out, conta solo la notte del check-in.
  const hotel = hotels.find((h) => h.date <= giorno && (h.end_date ? giorno < h.end_date : giorno === h.date));
  const notti = hotel?.end_date ? giorniTra(hotel.date, hotel.end_date) : 0;
  const ritorno = delGiorno.at(-1)?.transfer_after;   // come torni in hotel dopo l'ultima attività

  // La categoria di un'attività, con nome e icona (undefined se non ce l'ha).
  // Per il cibo il nome dice che pasto è, dall'ora: Colazione, Pranzo o Cena.
  function categoriaDi(a: Activity) {
    const c = CATEGORIE.find((x) => x.categoria === a.category);
    if (c?.categoria !== "cibo" || !a.time) return c;
    if (a.time < "11:00") return { ...c, nome: "Colazione" };
    if (a.time < "17:00") return { ...c, nome: "Pranzo" };
    return { ...c, nome: "Cena", icona: "ciotola" as const };
  }

  // L'elenco delle attività di una sezione.
  // Tocchi una riga e sotto compare "Elimina attività".
  function elenco(lista: Activity[]) {
    return (
      <ul className="attivita">
        {lista.map((a) => (
          <li key={a.id}>
            {/* Come ci arrivi dall'attività prima: una linea a puntini e il mezzo */}
            {a.transfer && <Spostamento testo={a.transfer} />}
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
              {/* L'etichetta nera a destra: cosa hai prenotato */}
              {a.booked && (
                <span className="prenotato">
                  <span className="prenotato-sopra">Prenotato</span>
                  {a.booked}
                </span>
              )}
            </button>
            {modifico === a.id
              ? modulo(a.title, (a.time ?? "") >= "18:00")
              : (
                  <Apre aperta={aperta === a.id}>
                    <div className="azioni">
                      {/* Le coordinate se l'hai scelto dalla ricerca, se no nome + luogo scritti a mano */}
                      {(a.lat !== null && a.lng !== null) || a.place ? (
                        <a className="portami" href={indicazioni(a.lat !== null && a.lng !== null ? { lat: a.lat, lng: a.lng } : `${a.title}, ${a.place}`)} target="_blank" rel="noreferrer">
                          <Icona nome="luogo" size={16} /> Portami lì
                        </a>
                      ) : null}
                      <button className="modifica" onClick={() => apriModifica(a)}>Modifica</button>
                      <button onClick={(e) => handleDelete(a, e.currentTarget)}>Elimina</button>
                    </div>
                  </Apre>
                )}
          </li>
        ))}
      </ul>
    );
  }
  // Il modulo di un'attività, uguale per aggiungerne una nuova e per modificarla.
  // esempio: il testo grigio nel titolo; sera: se mostrare "come torni in hotel"
  function modulo(esempio: string, sera: boolean) {
    return (
      <Scende via={chiudo} onFine={fineChiusura} porta>
      <form className="trip-form modulo" onSubmit={handleSave}>
        <label>
          Cosa fai?
          {/* niente autoFocus: aprendo il modulo lo vedi tutto, la tastiera arriva solo quando tocchi un campo */}
          <input {...campo("title")} placeholder={esempio} required />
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
            <input type="time" {...campo("time")} />
          </label>
          <label>
            Alle (facoltativa)
            <input type="time" {...campo("end_time")} />
          </label>
        </div>
        <label>
          Luogo (facoltativo)
          {/* Scrivi e premi Cerca: scegliendo un risultato, la mappa sa esattamente dov'è */}
          <CampoLuogo
            value={valori.place}
            vicino={cittaDelGiorno}
            placeholder="Es. Fuunji, poi Cerca"
            onChange={(place) => { setValori({ ...valori, place }); setCoord(null); }}
            onScegli={(p) => {
              const quartiere = p.zona?.split(", ")[0];
              setValori({ ...valori, title: valori.title || p.nome, place: [p.nome, quartiere].filter(Boolean).join(", ") });
              setCoord({ lat: p.lat, lng: p.lng });
            }}
          />
          {coord && <span className="campo-luogo-preciso">✓ Posizione esatta sulla mappa</span>}
        </label>
        <div className="modulo-coppia">
          <label>
            Come ci arrivi?
            <input {...campo("transfer")} placeholder="A piedi, 15 minuti" />
          </label>
          <label>
            Prenotato
            <input {...campo("booked")} placeholder="4 posti" />
          </label>
        </div>
        {/* La sera, dopo l'ultima cosa, si torna a dormire */}
        {sera && hotel && (
          <label>
            Poi, come torni in hotel? (facoltativo)
            <input {...campo("transfer_after")} placeholder="A piedi, 5 minuti" />
          </label>
        )}
        <div className="modulo-bottoni">
          <button type="submit">Salva</button>
          <button type="button" className="secondario" onClick={annulla}>
            Annulla
          </button>
        </div>
      </form>
      </Scende>
    );
  }
  if (!pronto) return <Sagome righe={4} />;

  return (
    <>
      {/* Sul computer (da 1200 px) la mappa del giorno a destra */}
      {largo && <aside className="pannello-destra"><Suspense fallback={null}><MappaGiorno tripId={trip.id} giorno={giorno} /></Suspense></aside>}
      <section className="sezione sezione-giorni">
        <div className="vista-giorni">
          <button aria-pressed={!mese} onClick={() => scegliVista(false)}>Settimana</button>
          <button aria-pressed={mese} onClick={() => scegliVista(true)}>Mese</button>
        </div>
        {mese ? (
          <CalendarioCitta
            giorni={giorni}
            stops={stops}
            hotels={hotels}
            scelto={giorno}
            conAttivita={(g) => activities.some((a) => a.date === g)}
            onScegli={scegliGiorno}
          />
        ) : (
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
              {/* il pallino: quel giorno c'è qualcosa in programma */}
              <span className={activities.some((a) => a.date === g) ? "giorno-punto pieno" : "giorno-punto"} />
            </button>
          ))}
        </div>
        )}

        <div className="giorno-titolo">
          <h2>{giornoLungo(giorno)}</h2>
          <span className="conteggio a-destra">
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
            </div>

            {lista.length > 0 && elenco(lista)}

            {/* In fondo alla parte del giorno: il campo grigio, o il modulo se l'hai toccato */}
            {aggiungo === nome ? (
              modulo(esempio, nome === "Sera")
            ) : (
              <button className="campo-aggiungi" onClick={() => apriModulo(nome, ora)}>
                <Icona nome="piu" size={20} />
                Aggiungi un'attività {quando}
              </button>
            )}

            {/* In fondo alla sera: come torni in hotel, e dove dormi */}
            {nome === "Sera" && hotel && ritorno && <Spostamento testo={ritorno} />}
            {nome === "Sera" && hotel && (
              <div className="notte">
                <span className="notte-etichetta">Notte</span>
                <span className="notte-icona">
                  <Icona nome="hotel" />
                </span>
                <span className="attivita-testo">
                  <span className="attivita-titolo">{hotel.title}</span>
                  <span className="attivita-luogo">
                    {[hotel.place, notti > 1 && `notte ${giorniTra(hotel.date, giorno) + 1} di ${notti}`]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
              </div>
            )}
          </section>
        );
      })}

      {/* Posti con la foto vicino a dove sei questo giorno: un tocco e sono nel programma */}
      <Consigli
        key={giorno}
        giorno={giorno}
        titolo="Da scoprire qui vicino"
        onAggiunta={() => carica(`/api/trips/${trip.id}/activities`).then(setActivities)}
      />
    </>
  );
}

// Come ci arrivi: una linea a puntini e il mezzo (a piedi l'omino, altrimenti il treno)
function Spostamento({ testo }: { testo: string }) {
  return (
    <span className="spostamento">
      <span className="spostamento-puntini" />
      <Icona nome={testo.toLowerCase().includes("piedi") ? "piedi" : "treno"} size={15} />
      {testo}
    </span>
  );
}

export default Activities;
