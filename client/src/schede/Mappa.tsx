// La scheda Mappa: tutto il viaggio (città, hotel, attività), un giorno solo con le attività
// numerate e la strada da una all'altra, o le Idee (posti salvati, non ancora in un giorno).
// In alto si cerca un posto; su ogni posto: indicazioni, "Cosa c'è vicino", salva o metti nel programma.
// Le coordinate le trova il server (luoghi.ts) o OpenStreetMap e Wikipedia (lib/posti.ts); la cartina la disegna Leaflet.
import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { carica, caricaFresco, elimina, invia } from "../lib/api";
import { elencoGiorni, giornoBreve, giornoLungo, giornoSettimana, oggi, periodo } from "../lib/date";
import { giornoVicino, staccaDoppi, vista, type Punto, type Segnaposto } from "../lib/mappa";
import { categoriaDa, consigli, disegnoDi, indicazioni, postiVicini, VICINO, type Posto } from "../lib/posti";
import Icona, { PERCORSI } from "../components/Icona";
import CampoLuogo from "../components/CampoLuogo";
import FoglioProgramma from "../components/FoglioProgramma";
import PaginaPosto from "../components/PaginaPosto";
import ElencoPosti from "../components/ElencoPosti";
import type { Trip } from "../lib/types";
import "./Mappa.css";

const svg = (d: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// I pezzi di cartina coi colori del tema: ognuno ricolorato una volta sola, appena arriva.
// (Un filtro CSS su tutta la cartina veniva ricalcolato a ogni movimento del dito, e la mappa scattava)
class CartinaColorata extends L.TileLayer {
  declare options: L.TileLayerOptions & { colori: string };
  constructor(indirizzo: string, opzioni: L.TileLayerOptions & { colori: string }) {
    super(indirizzo, opzioni);
  }
  createTile(coords: L.Coords, done: L.DoneCallback) {
    const tela = document.createElement("canvas");
    tela.width = tela.height = 256;
    const foto = new Image();
    foto.crossOrigin = "anonymous";   // OpenStreetMap lo permette: senza, la tela non si potrebbe disegnare
    foto.onload = () => {
      const g = tela.getContext("2d")!;
      g.filter = this.options.colori;   // shortcut: Safari prima della 18 ignora il filtro, e lì la cartina resta coi colori normali
      g.drawImage(foto, 0, 0);
      done(undefined, tela);
    };
    foto.onerror = () => done(new Error("pezzo di cartina non arrivato"), tela);
    foto.src = this.getTileUrl(coords);
    return tela;
  }
}

// Il segnaposto sulla cartina: numero per le attività del giorno, letto per l'hotel, stella per le idee,
// anello per i posti trovati, pallino per il resto
function icona(s: Segnaposto) {
  if (s.tipo === "hotel") return L.divIcon({ className: "pin pin-hotel", html: svg(PERCORSI.hotel), iconSize: [30, 30] });
  if (s.numero) return L.divIcon({ className: "pin pin-numero", html: String(s.numero), iconSize: [28, 28] });
  if (s.tipo === "idea") return L.divIcon({ className: "pin pin-idea", html: "★", iconSize: [26, 26] });
  if (s.tipo === "trovato") return L.divIcon({ className: "pin pin-trovato", iconSize: [24, 24] });
  if (s.tipo === "citta") return L.divIcon({ className: "pin pin-citta", iconSize: [16, 16] });
  return L.divIcon({ className: "pin pin-punto", iconSize: [12, 12] });
}

// Quando: "dom 11 aprile · 10:30", o "12–16 aprile" per città e hotel. Idee e posti trovati: nessun giorno
function quando(s: Segnaposto) {
  if (s.tipo === "idea" || s.tipo === "trovato") return "";
  if (s.tipo === "attivita") return [giornoBreve(s.data), s.ora].filter(Boolean).join(" · ");
  return [[s.data, s.fine] as const, ...(s.altreDate ?? [])].map(([da, a]) => (a ? periodo(da, a, false) : giornoBreve(da))).join(", ");
}

// Tipo di posto e zona, e se il punto è solo indicativo
const dove = (s: Segnaposto) =>
  [s.etichetta, s.sotto, s.preciso ? null : "posizione indicativa"].filter(Boolean).join(" · ");

// Il disegno nella scheda quando non c'è la foto: hotel, o il tipo di posto (cibo, visita, shopping)
function disegno(s: Segnaposto) {
  if (s.tipo === "hotel") return "hotel" as const;
  return s.tipo === "idea" || s.tipo === "trovato" ? disegnoDi(s.etichetta) : ("luogo" as const);
}

// Leaflet legge le stringhe come HTML: i testi scritti dagli utenti vanno passati come nodo
const testo = (t: string) => Object.assign(document.createElement("span"), { textContent: t });

// Il fumetto quando tocchi un segnaposto. Il testo è scritto dagli utenti: niente HTML
function fumetto(s: Segnaposto) {
  const div = document.createElement("div");
  div.appendChild(document.createElement("strong")).textContent = s.titolo;
  for (const riga of [quando(s), dove(s)].filter(Boolean)) div.appendChild(document.createElement("span")).textContent = riga;
  return div;
}

// Un posto trovato (ricerca o "vicino") come segnaposto della mappa
const daPosto = (p: Posto, i: number): Punto => ({
  tipo: "trovato", id: i, titolo: p.nome, sotto: p.zona, etichetta: p.tipo, foto: p.foto, area: p.area, data: "", fine: null, ora: null, preciso: true, lat: p.lat, lng: p.lng,
});

export default function Mappa() {
  const trip = useOutletContext<Trip>();
  const giorni = elencoGiorni(trip.start, trip.end);
  const [dati, setDati] = useState<{ punti: Punto[]; mancano: number }>();
  // null = tutto il viaggio, "idee", o un giorno. Durante il viaggio si apre su oggi
  const [giorno, setGiorno] = useState<string | null>(giorni.includes(oggi()) ? oggi() : null);

  // I posti trovati con la ricerca o con "Cosa c'è vicino": finché ci sono, la mappa mostra loro
  const [trovati, setTrovati] = useState<{ titolo: string; posti: Posto[] } | null>(null);
  const [salvati, setSalvati] = useState<number[]>([]);    // quali dei trovati hai già messo nelle Idee
  const [cerca, setCerca] = useState("");
  const [centro, setCentro] = useState<{ lat: number; lng: number } | null>(null);   // la ricerca preferisce i posti qui
  const [vicinoAperto, setVicinoAperto] = useState(false);    // i bottoni Mangiare, Caffè... del posto scelto
  const [cercoQui, setCercoQui] = useState<string | null>(null);   // il bottone in alto che sta cercando
  const zona = useRef<{ centro: { lat: number; lng: number }; mezzo: number } | null>(null);   // dove ha cercato l'ultimo bottone
  // Hai spostato tu la mappa (col dito o la rotella), non l'app volando su un posto: col bottone acceso, si cerca lì
  const spostataDaTe = useRef(false);
  const dopoSpostamento = useRef(() => {});
  const attesa = useRef(0);
  const [inProgramma, setInProgramma] = useState<Segnaposto | null>(null);   // l'idea nel foglio "Metti nel programma"
  const [aperto, setAperto] = useState<number | null>(null);   // il posto trovato aperto a pagina intera
  const [elenco, setElenco] = useState(false);   // i posti trovati in un elenco, al posto della cartina
  useEffect(() => { if (!trovati) setElenco(false); }, [trovati]);   // niente più posti: si torna alla cartina

  const contenitore = useRef<HTMLDivElement>(null);
  const mappa = useRef<L.Map>(null);
  const strato = useRef<L.LayerGroup>(null);
  const segnaposti = useRef<L.Marker[]>([]);
  const io = useRef<L.Marker | null>(null);   // il puntino blu: dove sei tu
  const schede = useRef<HTMLUListElement>(null);
  const [scelto, setScelto] = useState<number | null>(null);   // il posto aperto: fumetto sulla cartina e scheda accesa
  // La vista già inquadrata: quando arrivano altri luoghi la cartina non salta.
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

  // Dopo una modifica (idea salvata, messa nel programma): i punti di nuovo, freschi
  const ricarica = () => carica(`/api/trips/${trip.id}/mappa?cerca=0`).then(setDati);

  // La mappa sta ferma a tutto schermo: la pagina sotto non scorre finché sei qui
  useEffect(() => {
    const prima = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = prima; };
  }, []);

  // La cartina si crea una volta sola, appena arrivano i dati
  const pronta = !!dati;
  useEffect(() => {
    if (!pronta || !contenitore.current) return;
    // zoomSnap 0.5: col pizzico si ferma anche a metà, senza lo scatto al livello intero
    const m = L.map(contenitore.current, { zoomControl: false, zoomSnap: 0.5, wheelPxPerZoomLevel: 120 });
    // shortcut: le cartine gratuite di OpenStreetMap vanno bene per pochi utenti;
    // con l'app pubblicata e tanti utenti, passare a un servizio con chiave (es. MapTiler)
    const tema = document.documentElement.dataset.tema;
    const scuro = tema === "scuro" || (tema !== "chiaro" && matchMedia("(prefers-color-scheme: dark)").matches);
    new CartinaColorata("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
      keepBuffer: 4,              // tiene pronti i pezzi intorno: trascinando non compaiono riquadri vuoti
      updateWhenZooming: false,   // durante il pizzico ingrandisce quelli che ha, e carica i nuovi alla fine
      colori: scuro
        ? "invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.85) saturate(0.4)"   // scura, con l'acqua ancora blu
        : "saturate(0.45) contrast(0.95)",                                               // chiara, coi colori tenui
    }).addTo(m);
    m.attributionControl.setPrefix(false);   // via "Leaflet": non è obbligatorio, e lascia posto agli altri crediti
    // Chi sta muovendo la mappa? Se all'inizio il dito è giù (o hai appena girato la rotella), sei tu
    const el = contenitore.current;
    let premuto = false, rotella = 0;
    const giu = () => { premuto = true; }, su = () => { premuto = false; }, gira = () => { rotella = Date.now(); };
    el.addEventListener("pointerdown", giu);
    el.addEventListener("pointerup", su);
    el.addEventListener("pointercancel", su);
    el.addEventListener("wheel", gira, { passive: true });
    m.on("movestart", () => { if (premuto || Date.now() - rotella < 400) spostataDaTe.current = true; });
    m.on("moveend", () => {
      setCentro(m.getCenter());
      if (spostataDaTe.current) { spostataDaTe.current = false; dopoSpostamento.current(); }
    });
    mappa.current = m;
    // Se cambia la misura della cartina (es. pannello accanto sul computer), Leaflet ricarica i pezzi mancanti
    const misura = new ResizeObserver(() => m.invalidateSize());
    misura.observe(contenitore.current);
    strato.current = L.layerGroup().addTo(m);
    inquadrata.current = null;
    return () => {
      m.remove();
      misura.disconnect();
      mappa.current = null;
      el.removeEventListener("pointerdown", giu);
      el.removeEventListener("pointerup", su);
      el.removeEventListener("pointercancel", su);
      el.removeEventListener("wheel", gira);
    };
  }, [pronta]);

  const { segni, linea }: { segni: Segnaposto[]; linea: Punto[] } = trovati ? { segni: trovati.posti.map(daPosto), linea: [] } : vista(dati?.punti ?? [], giorno);
  const staccati = staccaDoppi(segni);
  const chiaveVista = trovati ? `trovati:${trovati.titolo}` : giorno ?? "tutto";

  // Ogni volta che cambia cosa guardi: via i segnaposti di prima, su quelli nuovi, e la cartina li inquadra
  useEffect(() => {
    const m = mappa.current;
    if (!m || !strato.current || !dati) return;
    strato.current.clearLayers();
    // Locali di Hot Pepper sulla mappa: le sue regole chiedono questa scritta, in basso accanto a OpenStreetMap
    const credito = '<a href="http://webservice.recruit.co.jp/" target="_blank" rel="noreferrer">Powered by ホットペッパー Webサービス</a>';
    m.attributionControl.removeAttribution(credito);
    if (trovati?.posti.some((p) => p.fonte === "hotpepper")) m.attributionControl.addAttribution(credito);
    const vistaNuova = inquadrata.current !== chiaveVista;
    // Segnaposti nuovi: nessuno è aperto. Tranne tra i posti trovati, dove hai appena salvato un'idea
    if (vistaNuova || !trovati) {
      setScelto(null);
      setVicinoAperto(false);
    }

    if (linea.length > 1)
      L.polyline(staccaDoppi(linea).map((p) => [p.lat, p.lng]), { className: giorno ? "mappa-giro" : "mappa-percorso", interactive: false })
        .addTo(strato.current);

    segnaposti.current = staccati.map((s, i) => {
      const segno = L.marker([s.lat, s.lng], { icon: icona(s), title: s.titolo, zIndexOffset: s.numero ? 300 : s.tipo === "hotel" ? 200 : 0 })
        .bindPopup(fumetto(s), { closeButton: false, offset: [0, -8] })
        .on("click", () => accendi(i))
        .addTo(strato.current!);
      // Su tutto il viaggio, il nome delle città sempre scritto accanto
      if (!giorno && !trovati && s.tipo === "citta") segno.bindTooltip(testo(s.titolo), { permanent: true, direction: "right", className: "mappa-etichetta", offset: [10, 0] });
      return segno;
    });

    if (!vistaNuova) return;   // sono solo arrivati altri luoghi: la cartina resta dov'è
    const giaVista = inquadrata.current !== null;
    inquadrata.current = chiaveVista;
    // Hai cercato una città o una zona: la cartina ci vola sopra e la inquadra tutta, come su Mappe
    const area = staccati.length === 1 ? staccati[0].area : undefined;
    if (area) {
      m.flyToBounds(area, { padding: [44, 44], maxZoom: 15 });
    } else if (staccati.length) {
      const confini = L.latLngBounds(staccati.map((s) => [s.lat, s.lng]));
      const come = { padding: [44, 44] as L.PointTuple, maxZoom: 16, duration: 0.6 };
      if (giaVista) m.flyToBounds(confini, come);
      else m.fitBounds(confini, come);
    } else {
      // Un giorno senza posti: la città dove sei quel giorno (o, se non c'è, tutto il viaggio)
      const citta = dati.punti.find((p) => p.tipo === "citta" && giorno && p.data <= giorno && giorno <= (p.fine ?? p.data));
      if (citta && giaVista) m.flyTo([citta.lat, citta.lng], 12, { duration: 0.6 });
      else if (citta) m.setView([citta.lat, citta.lng], 12);
      else if (!giaVista && dati.punti.length) m.fitBounds(L.latLngBounds(dati.punti.map((p) => [p.lat, p.lng])), { padding: [44, 44] });
      else if (!giaVista) m.setView([35, 20], 2);   // nessun posto nel viaggio: il mondo
    }
    // staccati e linea vengono da dati, giorno e trovati
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, giorno, trovati]);

  // Il segnaposto del posto scelto: più grande, pieno e pulsante, sopra gli altri (così si vede dov'è)
  useEffect(() => {
    segnaposti.current.forEach((segno, i) => {
      segno.getElement()?.classList.toggle("pin-scelto", i === scelto);
      segno.setZIndexOffset(i === scelto ? 1000 : staccati[i]?.numero ? 300 : staccati[i]?.tipo === "hotel" ? 200 : 0);
    });
  });

  // Tocchi un segnaposto: si accende la sua scheda, e la fila scorre fino a lei
  function accendi(i: number) {
    setScelto(i);
    setVicinoAperto(false);
    schede.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  // Tocchi una scheda: la cartina va lì e apre il fumetto
  function vai(i: number) {
    const segno = segnaposti.current[i];
    accendi(i);
    mappa.current?.flyTo(segno.getLatLng(), Math.max(mappa.current.getZoom(), 15), { duration: 0.6 });
    segno.openPopup();
  }

  function mostraTrovati(titolo: string, posti: Posto[]) {
    setSalvati([]);
    setTrovati({ titolo, posti });
  }

  // "Cosa c'è vicino": i posti di quel tipo intorno al posto scelto
  async function cercaVicino(s: Segnaposto, categoria: (typeof VICINO)[number]) {
    setVicinoAperto(false);
    try {
      const posti = categoria.cerca ? await postiVicini(s, categoria.cerca) : await consigli(s, 1500);
      if (posti.length) mostraTrovati(`${categoria.nome} vicino a ${s.titolo}`, posti);
      else alert(`Non ho trovato "${categoria.nome}" qui vicino.`);
    } catch {
      alert("La ricerca non ha funzionato. Riprova tra poco.");
    }
  }

  // I bottoni sotto la ricerca: quei posti nella parte di mappa che stai guardando.
  // Toccando di nuovo quello acceso, torni al viaggio
  const inZona = (c: (typeof VICINO)[number]) => `${c.nome} in questa zona`;
  // qui = la stai già guardando e hai spostato la mappa: si cerca di nuovo nella parte che vedi ora, senza avvisi
  async function cercaInZona(c: (typeof VICINO)[number], qui = false) {
    const m = mappa.current;
    if (!m || cercoQui) return;
    if (qui) return cercaQui(c, m);
    if (trovati?.titolo === inZona(c)) return setTrovati(null);
    // Dove cercare: se un altro bottone è acceso, nella stessa zona (la mappa intanto si è spostata sui suoi posti).
    // Se hai appena cercato una città, lì, anche se la mappa ci sta ancora volando.
    // Altrimenti nella parte di mappa che vedi (da vicino: da lontano sarebbe tutto un paese).
    // Zona e città valgono solo se le stai ancora guardando: se nel frattempo sei andato altrove ("dove sono"), si cerca lì
    const vedi = (p: { lat: number; lng: number }) => m.getBounds().contains([p.lat, p.lng]);
    const citta = trovati?.posti.length === 1 && vedi(trovati.posti[0]) ? trovati.posti[0] : null;
    const stessaZona = VICINO.some((v) => trovati?.titolo === inZona(v)) && zona.current && vedi(zona.current.centro) ? zona.current : null;
    if (!stessaZona && !citta?.area && m.getZoom() < 10) return alert("Avvicinati a una città (o cercala qui sopra), poi riprova.");
    const confini = citta?.area ? L.latLngBounds(citta.area) : m.getBounds();
    const { centro, mezzo } = stessaZona ?? {
      centro: citta?.area ? { lat: citta.lat, lng: citta.lng } : confini.getCenter(),
      // Mezza altezza della zona in gradi, tra circa 500 m e 5 km
      mezzo: Math.min(0.05, Math.max(0.015, (confini.getNorth() - confini.getSouth()) / 2)),
    };
    zona.current = { centro, mezzo };
    setCercoQui(c.nome);
    try {
      // Wikipedia: almeno 1 km intorno, se no in un quartiere tranquillo non trova niente
      const posti = c.cerca ? await postiVicini(centro, c.cerca, mezzo) : await consigli(centro, Math.round(Math.min(10000, Math.max(2000, mezzo * 111000 * 1.5))));
      if (posti.length) mostraTrovati(inZona(c), posti);
      else alert(`Non ho trovato "${c.nome}" in questa zona. Prova ad allontanarti un po'.`);
    } catch {
      alert("La ricerca non ha funzionato. Riprova tra poco.");
    } finally {
      setCercoQui(null);
    }
  }

  // "Dove sono": chiede la posizione al telefono, mette il puntino blu e ci va
  function vaiDaMe() {
    if (!navigator.geolocation) return alert("Questo telefono non dice dove sei.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const m = mappa.current;
        if (!m) return;
        const qui = L.latLng(coords.latitude, coords.longitude);
        io.current ??= L.marker(qui, { icon: L.divIcon({ className: "pin-io", iconSize: [18, 18] }), interactive: false, zIndexOffset: 2000 });
        io.current.setLatLng(qui).addTo(m);
        m.once("moveend", () => {
          // Con un bottone acceso (Mangiare…) cerca anche qui; una città o una ricerca rimasta lontana si toglie
          if (VICINO.some((v) => trovati?.titolo === inZona(v))) return dopoSpostamento.current();
          if (trovati && !trovati.posti.some((p) => m.getBounds().contains([p.lat, p.lng]))) {
            inquadrata.current = giorno ?? "tutto";   // la vista di dopo è già "inquadrata": la cartina resta su di te
            setTrovati(null);
          }
        });
        m.flyTo(qui, Math.max(m.getZoom(), 16), { duration: 0.8 });
      },
      () => alert("Non riesco a sapere dove sei. Controlla di aver dato il permesso di usare la posizione."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function cercaQui(c: (typeof VICINO)[number], m: L.Map) {
    if (m.getZoom() < 10) return;   // da troppo lontano sarebbe tutto un paese
    const b = m.getBounds();
    const centro = b.getCenter();
    const mezzo = Math.min(0.05, Math.max(0.015, (b.getNorth() - b.getSouth()) / 2));
    // Spostata di poco (meno di un terzo della zona già cercata): i posti sono già quelli giusti
    const z = zona.current;
    if (z && Math.abs(centro.lat - z.centro.lat) < z.mezzo / 3 && Math.abs(centro.lng - z.centro.lng) < z.mezzo / 3 && Math.abs(mezzo - z.mezzo) < z.mezzo / 3) return;
    zona.current = { centro, mezzo };
    setCercoQui(c.nome);
    try {
      const posti = c.cerca ? await postiVicini(centro, c.cerca, mezzo) : await consigli(centro, Math.round(Math.min(10000, Math.max(2000, mezzo * 111000 * 1.5))));
      if (posti.length) {
        setScelto(null);
        mostraTrovati(inZona(c), posti);   // stesso titolo: la mappa resta dove l'hai messa tu
      }
    } catch {
      // niente avviso: è partita da sola, riprova al prossimo spostamento
    } finally {
      setCercoQui(null);
    }
  }

  // Spostata la mappa col bottone acceso: si cerca quando ti fermi (non a ogni piccolo movimento)
  dopoSpostamento.current = () => {
    const c = VICINO.find((v) => trovati?.titolo === inZona(v));
    if (!c) return;
    clearTimeout(attesa.current);
    attesa.current = window.setTimeout(() => cercaInZona(c, true), 600);
  };

  // Salva un posto trovato nelle Idee del viaggio
  async function salva(i: number) {
    const p = trovati!.posti[i];
    const fatta = await invia(`/api/trips/${trip.id}/idee`, "POST", p);
    if (!fatta) return;
    setSalvati((prima) => [...prima, i]);
    ricarica();
  }

  async function togliIdea(s: Segnaposto) {
    if (!confirm(`Togliere "${s.titolo}" dalle idee?`)) return;
    if (await elimina(`/api/idee/${s.id}`)) ricarica();
  }

  // L'idea diventa un'attività di quel giorno (con le sue coordinate esatte), e lascia le Idee
  async function mettiInProgramma(g: string, ora: string) {
    const idea = inProgramma!;
    const fatta = await invia(`/api/trips/${trip.id}/activities`, "POST", {
      title: idea.titolo, place: idea.sotto ?? "", date: g, time: ora, category: categoriaDa(idea.etichetta), lat: idea.lat, lng: idea.lng,
    });
    if (!fatta) return;
    await elimina(`/api/idee/${idea.id}`);
    setInProgramma(null);
    await ricarica();
    setGiorno(g);   // vedi il giorno con il posto nuovo al suo numero
  }

  if (!dati) return <section className="sezione"><p className="nota">Cerco i luoghi sulla mappa…</p></section>;

  const conPosti = (g: string) => dati.punti.some((p) => p.tipo === "attivita" && p.data === g);
  const quanteIdee = dati.punti.filter((p) => p.tipo === "idea").length;
  // Nella fila di tutto il viaggio: città, hotel e idee (le attività si vedono giorno per giorno)
  const righe = staccati.map((s, i) => ({ s, i })).filter(({ s }) => trovati || giorno || s.tipo !== "attivita");
  const attivitaTotali = dati.punti.filter((p) => p.tipo === "attivita").length;
  const sceltoOra = scelto !== null ? staccati[scelto] : null;

  return (
    <section className="mappa">
      {/* I giorni: Tutto, Idee, poi uno per giorno (col pallino se ha attività sulla mappa) */}
      <div className="giorni mappa-giorni">
        <button className="giorno mappa-tutto" aria-pressed={!trovati && giorno === null} onClick={() => { setTrovati(null); setGiorno(null); }}>
          <span className="giorno-nome">viaggio</span>
          <span className="giorno-numero">Tutto</span>
          <span className="giorno-punto" />
        </button>
        <button className="giorno mappa-tutto" aria-pressed={!trovati && giorno === "idee"} onClick={() => { setTrovati(null); setGiorno("idee"); }}>
          <span className="giorno-nome">★ {quanteIdee || ""}</span>
          <span className="giorno-numero">Idee</span>
          <span className="giorno-punto" />
        </button>
        {giorni.map((g) => (
          <button key={g} className="giorno" aria-pressed={!trovati && giorno === g} onClick={() => { setTrovati(null); setGiorno(g); }}>
            <span className="giorno-nome">{giornoSettimana(g)}</span>
            <span className="giorno-numero">{Number(g.slice(8))}</span>
            <span className={conPosti(g) ? "giorno-punto pieno" : "giorno-punto"} />
          </button>
        ))}
      </div>

      <div className="mappa-spazio">
        <div ref={contenitore} className="mappa-cartina" />

        {/* Cerca un posto: i suggerimenti preferiscono quelli nella parte di mappa che stai guardando */}
        <div className="mappa-cerca">
          <CampoLuogo
            value={cerca}
            onChange={setCerca}
            vicino={centro}
            placeholder="Cerca un posto: ramen, museo…"
            onScegli={(p) => { setCerca(""); mostraTrovati(p.nome, [p]); }}
          />
        </div>

        {/* Cosa c'è qui: i consigli per la parte di mappa che stai guardando.
            Dopo "Cosa c'è vicino" gli stessi bottoni cercano intorno al posto scelto (una fila sola, non due) */}
        <div className={vicinoAperto && sceltoOra ? "mappa-filtri vicino" : "mappa-filtri"}>
          {vicinoAperto && sceltoOra && <span className="mappa-filtri-dove">Vicino a {sceltoOra.titolo}:</span>}
          {VICINO.map((c) => (
            <button
              key={c.nome}
              className="mappa-filtro"
              aria-pressed={!vicinoAperto && trovati?.titolo === inZona(c)}
              onClick={() => (vicinoAperto && sceltoOra ? cercaVicino(sceltoOra, c) : cercaInZona(c))}
            >
              {cercoQui === c.nome ? "Cerco…" : c.nome}
            </button>
          ))}
        </div>

        {/* La pillola per tornare al viaggio. Non serve se è acceso un bottone qui sopra: si tocca quello */}
        {trovati && !VICINO.some((c) => trovati.titolo === inZona(c)) && (
          <button className="mappa-trovati" onClick={() => setTrovati(null)}>
            {trovati.titolo} <span aria-hidden="true">✕</span>
          </button>
        )}
        {!trovati && dati.mancano > 0 && <p className="mappa-avviso">Cerco altri {dati.mancano} luoghi…</p>}

        <div className="mappa-sotto">
          {/* Al centro: tutti i posti trovati in un elenco. A destra: vai dove sono */}
          <div className="mappa-riga">
            {trovati && trovati.posti.length > 1 && (
              <button className="mappa-elenco" onClick={() => setElenco(true)}>☰ Elenco · {trovati.posti.length}</button>
            )}
            <button className="mappa-qui" onClick={vaiDaMe} aria-label="Vai dove sono">
              <Icona nome="posizione" size={20} />
            </button>
          </div>
          {/* Cosa puoi fare con il posto scelto */}
          {sceltoOra && (
            <div className="mappa-azioni">
              {sceltoOra.tipo === "trovato" && (
                salvati.includes(scelto!)
                  ? <span className="mappa-azione fatta">★ Nelle idee</span>
                  : <button className="mappa-azione principale" onClick={() => salva(scelto!)}>☆ Salva nelle idee</button>
              )}
              {sceltoOra.tipo === "idea" && (
                <>
                  <button className="mappa-azione principale" onClick={() => setInProgramma(sceltoOra)}>Metti nel programma</button>
                </>
              )}
              {sceltoOra.tipo === "trovato" && (
                <button className="mappa-azione" onClick={() => setAperto(scelto)}>Dettagli ›</button>
              )}
              <a className="mappa-azione" href={indicazioni(sceltoOra)} target="_blank" rel="noreferrer">
                <Icona nome="luogo" size={16} /> Indicazioni
              </a>
              {/* Accende i bottoni in alto per cercare intorno a questo posto; ritoccato li rimette come prima */}
              <button className="mappa-azione" aria-pressed={vicinoAperto} onClick={() => setVicinoAperto(!vicinoAperto)}>
                Cosa c'è vicino {vicinoAperto ? "↑" : ""}
              </button>
              {sceltoOra.tipo === "idea" && (
                <button className="mappa-azione" onClick={() => togliIdea(sceltoOra)}>Togli dalle idee</button>
              )}
            </div>
          )}
          {/* I posti, come schede sopra la cartina: si scorrono di lato */}
          <ul className="mappa-schede" ref={schede} aria-label={trovati?.titolo ?? (giorno === "idee" ? "Idee" : giorno ? giornoLungo(giorno) : "Tutto il viaggio")}>
            {righe.length === 0 && (
              <li className="mappa-scheda mappa-scheda-vuota">
                {giorno === "idee"
                  ? "Nessuna idea per ora. Cerca un posto qui sopra, o tocca un posto della mappa e poi “Cosa c'è vicino”."
                  : `Nessun luogo ${giorno ? "per questo giorno" : ""}. Aggiungi un'attività con il luogo nel Programma.`}
              </li>
            )}
            {righe.map(({ s, i }) => (
              <li key={`${s.tipo}${s.id}`} data-i={i}>
                {/* Primo tocco: la mappa va lì. Secondo tocco su un posto trovato: la sua pagina */}
                <button className={scelto === i ? "mappa-scheda accesa" : "mappa-scheda"} onClick={() => (scelto === i && s.tipo === "trovato" ? setAperto(i) : vai(i))}>
                  {/* Idee e posti trovati: la foto, se c'è, se no il disegno del tipo di posto */}
                  {s.foto ? (
                    <img className="mappa-foto" src={s.foto} alt="" loading="lazy" />
                  ) : (
                    <span className={`mappa-segno mappa-segno-${s.numero ? "numero" : s.tipo}`}>
                      {s.numero ?? <Icona nome={disegno(s)} size={18} />}
                    </span>
                  )}
                  <span className="mappa-testo">
                    <strong>{s.titolo}</strong>
                    <span>{[s.tipo === "attivita" ? s.ora : quando(s), dove(s)].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              </li>
            ))}
            {!trovati && !giorno && attivitaTotali > 0 && (
              <li className="mappa-scheda mappa-scheda-vuota">Scegli un giorno in alto per vedere le sue attività in ordine.</li>
            )}
          </ul>
        </div>

        {elenco && trovati && (
          <>
            <ElencoPosti titolo={trovati.titolo} posti={trovati.posti} centro={centro} onApri={setAperto} />
            <button className="mappa-elenco mappa-elenco-sopra" onClick={() => setElenco(false)}>
              <Icona nome="mappa" size={16} /> Mappa
            </button>
          </>
        )}

        {aperto !== null && trovati?.posti[aperto] && (
          <PaginaPosto
            posto={trovati.posti[aperto]}
            salvato={salvati.includes(aperto)}
            onSalva={() => salva(aperto)}
            onChiudi={() => setAperto(null)}
            indietro={elenco ? "Elenco" : "Mappa"}
          />
        )}

        {inProgramma && (
          <FoglioProgramma
            titolo={inProgramma.titolo}
            giorni={giorni}
            consigliato={giornoVicino(dati.punti, giorni, inProgramma)}
            onAnnulla={() => setInProgramma(null)}
            onAggiungi={mettiInProgramma}
          />
        )}
      </div>
    </section>
  );
}
