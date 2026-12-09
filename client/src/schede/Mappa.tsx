// La scheda Mappa: tutto il viaggio (città, hotel, attività) o un giorno solo,
// con le attività numerate nell'ordine in cui le fai e la strada da una all'altra.
// Le coordinate le trova il server (luoghi.ts); la cartina la disegna Leaflet.
import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { carica, caricaFresco } from "../lib/api";
import { elencoGiorni, giornoBreve, giornoLungo, giornoSettimana, oggi, periodo } from "../lib/date";
import { staccaDoppi, vista, type Punto, type Segnaposto } from "../lib/mappa";
import Icona, { PERCORSI } from "../components/Icona";
import type { Trip } from "../lib/types";
import "./Mappa.css";

const svg = (d: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// Il segnaposto sulla cartina: numero per le attività del giorno, letto per l'hotel, pallino per il resto
function icona(s: Segnaposto) {
  if (s.tipo === "hotel") return L.divIcon({ className: "pin pin-hotel", html: svg(PERCORSI.hotel), iconSize: [30, 30] });
  if (s.numero) return L.divIcon({ className: "pin pin-numero", html: String(s.numero), iconSize: [28, 28] });
  if (s.tipo === "citta") return L.divIcon({ className: "pin pin-citta", iconSize: [16, 16] });
  return L.divIcon({ className: "pin pin-punto", iconSize: [12, 12] });
}

// Quando: "dom 11 aprile · 10:30", o "12–16 aprile" per città e hotel (con le altre volte, se ci torni)
function quando(s: Segnaposto) {
  if (s.tipo === "attivita") return [giornoBreve(s.data), s.ora].filter(Boolean).join(" · ");
  return [[s.data, s.fine] as const, ...(s.altreDate ?? [])].map(([da, a]) => (a ? periodo(da, a, false) : giornoBreve(da))).join(", ");
}

// La zona, e se il punto è solo indicativo
const dove = (s: Segnaposto) =>
  [s.sotto, s.preciso ? null : "posizione indicativa"].filter(Boolean).join(" · ");

// Leaflet legge le stringhe come HTML: i testi scritti dagli utenti vanno passati come nodo
const testo = (t: string) => Object.assign(document.createElement("span"), { textContent: t });

// Il fumetto quando tocchi un segnaposto. Il testo è scritto dagli utenti: niente HTML
function fumetto(s: Segnaposto) {
  const div = document.createElement("div");
  div.appendChild(document.createElement("strong")).textContent = s.titolo;
  for (const riga of [quando(s), dove(s)].filter(Boolean)) div.appendChild(document.createElement("span")).textContent = riga;
  return div;
}

export default function Mappa() {
  const trip = useOutletContext<Trip>();
  const giorni = elencoGiorni(trip.start, trip.end);
  const [dati, setDati] = useState<{ punti: Punto[]; mancano: number }>();
  // Durante il viaggio si apre su oggi; prima e dopo, su tutto il viaggio
  const [giorno, setGiorno] = useState<string | null>(giorni.includes(oggi()) ? oggi() : null);

  const contenitore = useRef<HTMLDivElement>(null);
  const mappa = useRef<L.Map>(null);
  const strato = useRef<L.LayerGroup>(null);
  const segnaposti = useRef<L.Marker[]>([]);
  const schede = useRef<HTMLUListElement>(null);
  const [scelto, setScelto] = useState<number | null>(null);   // il posto aperto: fumetto sulla cartina e scheda accesa
  // La vista già inquadrata ("tutto" o il giorno): quando arrivano altri luoghi la cartina non salta.
  // null = mai inquadrata: la prima volta si inquadra di colpo, poi vola
  const inquadrata = useRef<string | null>(null);

  // Subito i luoghi già noti; quelli nuovi il server li cerca un po' alla volta (uno al secondo),
  // e la cartina si riempie mentre li trova
  useEffect(() => {
    let via = false;
    (async () => {
      let d = await carica(`/api/trips/${trip.id}/mappa?cerca=0`);
      if (!via) setDati(d);
      while (!via && d.mancano > 0) {
        const prima = d.mancano;
        d = await caricaFresco(`/api/trips/${trip.id}/mappa?cerca=5`);
        if (!via) setDati(d);
        if (d.mancano >= prima) break;   // non ne trova più (servizio giù): si riprova la prossima volta
      }
    })();
    return () => { via = true; };
  }, [trip.id]);

  // La mappa sta ferma a tutto schermo: la pagina sotto non scorre finché sei qui
  useEffect(() => {
    const prima = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = prima; };
  }, []);

  // La cartina si crea una volta sola, appena ci sono i punti
  const ciSonoPunti = !!dati?.punti.length;
  useEffect(() => {
    if (!ciSonoPunti || !contenitore.current) return;
    const m = L.map(contenitore.current, { zoomControl: false });
    // shortcut: le cartine gratuite di OpenStreetMap vanno bene per pochi utenti;
    // con l'app pubblicata e tanti utenti, passare a un servizio con chiave (es. MapTiler)
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(m);
    mappa.current = m;
    strato.current = L.layerGroup().addTo(m);
    inquadrata.current = null;
    return () => { m.remove(); mappa.current = null; };
  }, [ciSonoPunti]);

  const { segni, linea } = vista(dati?.punti ?? [], giorno);
  const staccati = staccaDoppi(segni);

  // Ogni volta che cambi giorno: via i segnaposti di prima, su quelli nuovi, e la cartina li inquadra
  useEffect(() => {
    const m = mappa.current;
    if (!m || !strato.current || !dati) return;
    strato.current.clearLayers();
    setScelto(null);   // i segnaposti sono nuovi: nessuno è aperto
    const vistaNuova = inquadrata.current !== (giorno ?? "tutto");

    if (linea.length > 1)
      L.polyline(staccaDoppi(linea).map((p) => [p.lat, p.lng]), { className: giorno ? "mappa-giro" : "mappa-percorso", interactive: false })
        .addTo(strato.current);

    segnaposti.current = staccati.map((s, i) => {
      const segno = L.marker([s.lat, s.lng], { icon: icona(s), title: s.titolo, zIndexOffset: s.numero ? 300 : s.tipo === "hotel" ? 200 : 0 })
        .bindPopup(fumetto(s), { closeButton: false, offset: [0, -8] })
        .on("click", () => accendi(i))
        .addTo(strato.current!);
      // Su tutto il viaggio, il nome delle città sempre scritto accanto
      if (!giorno && s.tipo === "citta") segno.bindTooltip(testo(s.titolo), { permanent: true, direction: "right", className: "mappa-etichetta", offset: [10, 0] });
      return segno;
    });

    if (!vistaNuova) return;   // sono solo arrivati altri luoghi: la cartina resta dov'è
    const giaVista = inquadrata.current !== null;
    inquadrata.current = giorno ?? "tutto";
    if (staccati.length) {
      const confini = L.latLngBounds(staccati.map((s) => [s.lat, s.lng]));
      const come = { padding: [44, 44] as L.PointTuple, maxZoom: 15, duration: 0.6 };
      if (giaVista) m.flyToBounds(confini, come);
      else m.fitBounds(confini, come);
    } else {
      // Un giorno senza posti: la città dove sei quel giorno (o, se non c'è, tutto il viaggio)
      const citta = dati.punti.find((p) => p.tipo === "citta" && giorno && p.data <= giorno && giorno <= (p.fine ?? p.data));
      if (citta && giaVista) m.flyTo([citta.lat, citta.lng], 12, { duration: 0.6 });
      else if (citta) m.setView([citta.lat, citta.lng], 12);
      else if (!giaVista) m.fitBounds(L.latLngBounds(dati.punti.map((p) => [p.lat, p.lng])), { padding: [44, 44] });
    }
    // staccati e linea vengono da dati e giorno
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, giorno]);

  // Tocchi un segnaposto: si accende la sua scheda, e la fila scorre fino a lei
  function accendi(i: number) {
    setScelto(i);
    schede.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  // Tocchi una scheda: la cartina va lì e apre il fumetto
  function vai(i: number) {
    const segno = segnaposti.current[i];
    accendi(i);
    mappa.current?.flyTo(segno.getLatLng(), Math.max(mappa.current.getZoom(), 15), { duration: 0.6 });
    segno.openPopup();
  }

  if (!dati) return <section className="sezione"><p className="nota">Cerco i luoghi sulla mappa…</p></section>;

  if (!ciSonoPunti)
    return (
      <section className="sezione">
        <p className="nota">
          {dati.mancano ? `Cerco i luoghi sulla mappa… ne mancano ${dati.mancano}` :
            "Ancora niente da mostrare: aggiungi le tappe del percorso, un hotel o un'attività con il luogo."}
        </p>
      </section>
    );

  const conPosti = (g: string) => dati.punti.some((p) => p.tipo === "attivita" && p.data === g);
  // Nell'elenco di tutto il viaggio: città e hotel (le attività si vedono giorno per giorno)
  const righe = staccati.map((s, i) => ({ s, i })).filter(({ s }) => giorno || s.tipo !== "attivita");
  const attivitaTotali = dati.punti.filter((p) => p.tipo === "attivita").length;

  return (
    <section className="mappa">
      {/* I giorni: Tutto, poi uno per giorno (col pallino se ha attività sulla mappa) */}
      <div className="giorni mappa-giorni">
        <button className="giorno mappa-tutto" aria-pressed={giorno === null} onClick={() => setGiorno(null)}>
          <span className="giorno-nome">viaggio</span>
          <span className="giorno-numero">Tutto</span>
          <span className="giorno-punto" />
        </button>
        {giorni.map((g) => (
          <button key={g} className="giorno" aria-pressed={giorno === g} onClick={() => setGiorno(g)}>
            <span className="giorno-nome">{giornoSettimana(g)}</span>
            <span className="giorno-numero">{Number(g.slice(8))}</span>
            <span className={conPosti(g) ? "giorno-punto pieno" : "giorno-punto"} />
          </button>
        ))}
      </div>

      <div className="mappa-spazio">
        <div ref={contenitore} className="mappa-cartina" />

        {dati.mancano > 0 && <p className="mappa-avviso">Cerco altri {dati.mancano} luoghi…</p>}

        {/* I posti, come schede sopra la cartina: si scorrono di lato */}
        <ul className="mappa-schede" ref={schede} aria-label={giorno ? giornoLungo(giorno) : "Tutto il viaggio"}>
          {righe.length === 0 && (
            <li className="mappa-scheda mappa-scheda-vuota">
              Nessun luogo {giorno ? "per questo giorno" : ""}. Aggiungi un'attività con il luogo nel Programma.
            </li>
          )}
          {righe.map(({ s, i }) => (
            <li key={`${s.tipo}${s.id}`} data-i={i}>
              <button className={scelto === i ? "mappa-scheda accesa" : "mappa-scheda"} onClick={() => vai(i)}>
                <span className={`mappa-segno mappa-segno-${s.numero ? "numero" : s.tipo}`}>
                  {s.numero ?? <Icona nome={s.tipo === "hotel" ? "hotel" : "luogo"} size={18} />}
                </span>
                <span className="mappa-testo">
                  <strong>{s.titolo}</strong>
                  <span>{[s.tipo === "attivita" ? s.ora : quando(s), dove(s)].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
          {!giorno && attivitaTotali > 0 && (
            <li className="mappa-scheda mappa-scheda-vuota">Scegli un giorno in alto per vedere le sue attività in ordine.</li>
          )}
        </ul>
      </div>
    </section>
  );
}
