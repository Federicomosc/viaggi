// La scheda Mappa: tutto il viaggio (città, hotel, attività), un giorno solo con le attività
// numerate e la strada da una all'altra, o le Idee (posti salvati, non ancora in un giorno).
// In alto si cerca un posto; su ogni posto: indicazioni, "Cosa c'è vicino", salva o metti nel programma.
// Le coordinate le trova il server (luoghi.ts) o OpenStreetMap e Wikipedia (lib/posti.ts); la cartina la disegna MapLibre.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useViaggio } from "../lib/viaggio";
import * as maplibregl from "maplibre-gl";
import { stileCartina } from "../lib/cartina";
import { carica, caricaFresco, elimina, invia } from "../lib/api";
import { elencoGiorni, giornoBreve, giornoLungo, giornoSettimana, oggi, periodo } from "../lib/date";
import { giornoVicino, gruppiVicini, staccaDoppi, tappe, vista, type Punto, type Segnaposto } from "../lib/mappa";
import { categoriaDa, consigli, disegnoDi, indicazioni, photon, postiVicini, VICINO, type Posto } from "../lib/posti";
import Icona, { PERCORSI } from "../components/Icona";
import CampoLuogo from "../components/CampoLuogo";
import FoglioProgramma from "../components/FoglioProgramma";
import PaginaPosto from "../components/PaginaPosto";
import ElencoPosti from "../components/ElencoPosti";
import { tipoAttivita } from "../lib/attivita";
import "./Mappa.css";
import { avvisa, conferma } from "../lib/avvisi";
import { useChiudiFuori } from "../lib/chiudiFuori";


const svg = (d: string) =>
  `<svg width="16" height="16" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;


// MapLibre vuole [lng, lat]; i nostri punti e le aree sono [lat, lng]
const lngLat = (p: { lat: number; lng: number }): [number, number] => [p.lng, p.lat];
const daArea = (a: [[number, number], [number, number]]) => new maplibregl.LngLatBounds([a[0][1], a[0][0]], [a[1][1], a[1][0]]);

// Il segnaposto sulla cartina: numero per le attività del giorno, letto per l'hotel, stella per le idee,
// anello per i posti trovati, pallino per il resto
function icona(s: Segnaposto) {
  const [classe, misura, dentro] =
    s.tipo === "hotel" ? ["pin-hotel", 30, svg(PERCORSI.hotel)]
    : s.numero ? ["pin-numero", 28, String(s.numero)]
    : s.tipo === "idea" ? ["pin-idea", 26, "★"]
    : s.tipo === "trovato" ? ["pin-trovato", 30, svg(PERCORSI[disegnoDi(s.etichetta)])]
    : s.tipo === "citta" ? ["pin-citta", 16, ""]
    : ["pin-punto", 12, ""];
  const el = document.createElement("div");
  el.className = `pin ${classe}`;
  el.style.width = el.style.height = `${misura}px`;
  el.innerHTML = dentro;   // solo numeri e disegni nostri: i testi degli utenti vanno con textContent
  el.title = s.titolo;
  return el;
}

// Sopra gli altri: numeri del giorno, poi hotel, poi il resto (il posto scelto sopra tutti)
// Le città stanno sopra i cerchi dei gruppi (4), così il loro nome si legge sempre
const sopraAltri = (s: Segnaposto | undefined) => (s?.tipo === "citta" ? "5" : s?.numero ? "3" : s?.tipo === "hotel" ? "2" : "1");

// Quanti giorni resti in una città (contando tutte le volte che ci torni): chi resta di più vince il posto per il nome
const giorniIn = (s: Segnaposto) =>
  [[s.data, s.fine] as const, ...(s.altreDate ?? [])].reduce((n, [da, a]) => n + (a ? (Date.parse(a) - Date.parse(da)) / 864e5 : 0) + 1, 0);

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

// Foglio basso: sotto la testa, la fila delle schede e l'onda della barra in basso (le tappe sono più alte: hanno i giorni)
const FILA_POSTI = 116;
const SOTTO_TAPPA = 32;   // sotto la scheda della città, prima dell'onda della barra

export default function Mappa() {
  const trip = useViaggio();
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
  // Hai spostato la mappa dopo questa ricerca: si può rifare nella zona nuova (con altri posti trovati, non vale più)
  const [rifareSu, setRifareSu] = useState<typeof trovati>(null);
  const daRifare = !!trovati && rifareSu === trovati;
  const testoInZona = useRef<string | null>(null);   // l'ultima parola cercata con Cerca nella zona che vedi ("ramen")
  const daAprire = useRef<{ tipo: string; id: number } | null>(null);   // un posto del viaggio scelto dalla ricerca
  const [inProgramma, setInProgramma] = useState<Segnaposto | null>(null);   // l'idea nel foglio "Metti nel programma"
  const [aperto, setAperto] = useState<number | null>(null);   // il posto trovato aperto a pagina intera
  const [elenco, setElenco] = useState(false);   // i posti trovati in un elenco, al posto della cartina
  useEffect(() => { if (!trovati) setElenco(false); }, [trovati]);

  const contenitore = useRef<HTMLDivElement>(null);
  const mappa = useRef<maplibregl.Map>(null);
  const [caricata, setCaricata] = useState(false);
  const [tred, setTred] = useState(false);
  // Il foglio in basso: 0 = basso (il posto scelto e la fila delle schede), 1 = metà, 2 = alto (l'elenco quasi a tutto schermo)
  const [livello, setLivello] = useState<0 | 1 | 2>(0);
  const [trascino, setTrascino] = useState<number | null>(null);   // l'altezza mentre lo tiri col dito
  const [misure, setMisure] = useState({ spazio: 600, testa: 120 });
  const spazio = useRef<HTMLDivElement>(null);
  const testa = useRef<HTMLDivElement>(null);
  const sopra = useRef<HTMLDivElement>(null);
  const obiettivo = useRef(0);   // l'altezza a cui il foglio sta andando: margini() la usa subito, senza aspettare l'animazione
  const [giorniAperti, setGiorniAperti] = useState(false);   // la fila dei giorni, sotto la ricerca
  const [cercando, setCercando] = useState(false);           // hai toccato la ricerca: sotto compaiono i filtri   // la cartina inclinata, con gli edifici in rilievo   // la cartina ha il suo stile: si possono disegnare linee
  const crediti = useRef<{ controllo: maplibregl.AttributionControl; hotpepper: boolean } | null>(null);
  const segnaposti = useRef<maplibregl.Marker[]>([]);
  const gruppi = useRef<maplibregl.Marker[]>([]);   // i cerchi col numero: tanti posti vicini insieme
  const raggruppa = useRef(() => {});
  const io = useRef<maplibregl.Marker | null>(null);   // il puntino blu: dove sei tu
  const schede = useRef<HTMLUListElement>(null);
  const [tappaScelta, setTappaScelta] = useState<number | null>(null);   // su tutto il viaggio: la città aperta nel foglio
  const inquadraDopo = useRef<{ confini: maplibregl.LngLatBounds; prima: number } | null>(null);   // "Idee qui": dove guardare e da quale idea parte la fila
  const tappaDopo = useRef<number | null>(null);   // "‹ Kyoto" dalla vista di un giorno: la tappa da riaprire
  // Quanto è alta davvero la scheda di una città (cambia da telefono a telefono): il foglio basso la mostra tutta
  const [altaTappa, setAltaTappa] = useState(176);
  const misuraTappa = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const osserva = new ResizeObserver(() => setAltaTappa(el.offsetHeight));
    osserva.observe(el);
    return () => osserva.disconnect();
  }, []);
  // Scorrere tra i giorni col dito (vedi muoviGiorno)
  const scivolo = useRef<{ x: number; y: number; via: boolean } | null>(null);
  const scivolato = useRef(false);
  const [spostaX, setSpostaX] = useState(0);
  const [entra, setEntra] = useState<"destra" | "sinistra" | null>(null);
  const schedeMosse = useRef(false);   // la fila delle schede l'hai mossa tu (dito o rotella), non l'app
  const fermaSchede = useRef(0);
  const [scelto, setScelto] = useState<number | null>(null);   // il posto aperto: fumetto sulla cartina e scheda accesa
  const [cosApre, setCosApre] = useState<number | null>(null);   // "Cos'è?": la pagina dell'attività aperta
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
  }, [trip.id, trip.cambiato]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)

  // Dopo una modifica (idea salvata, messa nel programma): i punti di nuovo, freschi
  const ricarica = () => carica(`/api/trips/${trip.id}/mappa?cerca=0`).then(setDati);

  // (La pagina sotto non scorre mentre la mappa è aperta: lo decide TripDetailPage,
  // perché sul telefono questa scheda resta pronta anche quando sei in un'altra)

  // Lo spazio libero della cartina: non coperto dalla ricerca in alto né dalle schede in basso.
  // Lì dentro si inquadrano i posti, così nessuno finisce sotto un bottone
  function margini() {
    const cart = contenitore.current?.getBoundingClientRect();
    if (!cart) return { top: 40, bottom: 40, left: 40, right: 40 };
    const r = sopra.current?.getBoundingClientRect();
    const foglio = contenitore.current!.parentElement!.querySelector(".mappa-foglio")?.getBoundingClientRect();
    // Copre la cartina solo se le sta sopra (sul computer ricerca ed elenco sono accanto, non sopra)
    const copre = (x?: DOMRect) => !!x && x.left < cart.right && x.right > cart.left && x.height > 0;
    let top = copre(r) ? Math.max(0, r!.bottom - cart.top) + 20 : 40;
    let bottom = copre(foglio) ? obiettivo.current + 70 : 40;   // 70: sopra il foglio ci sono 3D e "dove sono"
    // Cartina troppo bassa per tutto quel margine: se ne tiene un po' meno
    const resta = cart.height - top - bottom;
    if (resta < 120) { const via = (120 - resta) / 2; top = Math.max(20, top - via); bottom = Math.max(20, bottom - via); }
    return { top, bottom, left: 40, right: 40 };
  }

  // Prima di ogni movimento: lo spazio libero diventa il "centro" della cartina.
  // (Il padding passato a flyTo/easeTo MapLibre se lo ricorda e lo somma al successivo: meglio fissarlo qui, una volta)
  function libera(m: maplibregl.Map) {
    m.setPadding(margini());
    return m;
  }

  // La cartina si crea una volta sola, appena arrivano i dati
  const pronta = !!dati;
  useEffect(() => {
    if (!pronta || !contenitore.current) return;
    const el = contenitore.current;
    let m: maplibregl.Map | null = null;
    let misura: ResizeObserver | null = null;
    let via = false;
    stileCartina().then((stile) => {
      if (via) return;
      m = new maplibregl.Map({
        container: el,
        style: stile,
        center: [20, 35],
        zoom: 1,
        attributionControl: false,
        dragRotate: false,      // niente mappa girata o inclinata per sbaglio con due dita
        pitchWithRotate: false,
        touchPitch: false,
        maxZoom: 18.5,
      });
      m.touchZoomRotate.disableRotation();
      crediti.current = { controllo: new maplibregl.AttributionControl({ compact: false }), hotpepper: false };
      m.addControl(crediti.current.controllo, "bottom-right");
      // Hai spostato tu la mappa (col dito o la rotella): MapLibre lo dice con l'evento originale
      m.on("movestart", (e) => { if (e.originalEvent) spostataDaTe.current = true; });
      m.on("zoomend", () => raggruppa.current());
      m.on("moveend", () => {
        setCentro(m!.getCenter());
        if (spostataDaTe.current) { spostataDaTe.current = false; dopoSpostamento.current(); }
      });
      m.on("load", () => {
        const colore = (v: string) => getComputedStyle(el).getPropertyValue(v).trim();
        m!.addSource("linea", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        // Il percorso tra le città (tratteggio scuro) e il giro del giorno (puntini d'accento)
        m!.addLayer({ id: "percorso", type: "line", source: "linea", filter: ["!", ["get", "giro"]],
          paint: { "line-color": colore("--nero"), "line-width": 2, "line-dasharray": [2.5, 3.5] } });
        m!.addLayer({ id: "giro", type: "line", source: "linea", filter: ["get", "giro"],
          layout: { "line-cap": "round" }, paint: { "line-color": colore("--rosso"), "line-width": 3.5, "line-dasharray": [0, 2.4] } });
        mappa.current = m;
        setCaricata(true);
      });
      // Se cambia la misura della cartina (es. pannello accanto sul computer), MapLibre si adatta
      misura = new ResizeObserver(() => m?.resize());
      misura.observe(el);
      inquadrata.current = null;
    });
    return () => {
      via = true;
      misura?.disconnect();
      m?.remove();
      mappa.current = null;
      setCaricata(false);
    };
  }, [pronta]);

  const { segni, linea }: { segni: Segnaposto[]; linea: Punto[] } = trovati ? { segni: trovati.posti.map(daPosto), linea: [] } : vista(dati?.punti ?? [], giorno);
  // Tutto il viaggio = il percorso: sulla cartina solo le città (hotel e idee si vedono nei giorni e in Idee)
  const tutto = !trovati && giorno === null;
  const staccati = staccaDoppi(tutto ? segni.filter((s) => s.tipo === "citta") : segni);
  // Nella vista di un giorno, un posto senza indirizzo preciso (scalo, volo, check-in) non ha segnaposto:
  // finirebbe al centro della città, sopra gli altri. La sua scheda resta nella fila, e lì la cartina sta ferma
  const vago = (s: { preciso: boolean }) => !trovati && !!giorno && giorno !== "idee" && !s.preciso;
  const percorso = tappe(dati?.punti ?? [], giorni);
  const chiaveVista = trovati ? `trovati:${trovati.titolo}` : giorno ?? "tutto";

  // Tocchi un segnaposto: si accende la sua scheda, e la fila scorre fino a lei
  function accendi(i: number) {
    schedeMosse.current = false;   // la fila ora scorre da sola fino alla scheda: non è una scelta tua
    setScelto(i);
    setVicinoAperto(false);
    const k = tutto ? percorso.findIndex((t) => t.citta.titolo === staccati[i]?.titolo) : -1;
    if (k >= 0) setTappaScelta(k);
    schede.current?.querySelector(tutto ? `[data-t="${k}"]` : `[data-i="${i}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }

  // Tocchi una scheda: la cartina va lì (nello spazio libero) e apre il fumetto
  function vai(i: number) {
    const segno = segnaposti.current[i];
    const m = mappa.current;
    if (!segno || !m) return;
    setLivello(0);
    obiettivo.current = misure.testa + FILA_POSTI;
    schedeMosse.current = false;   // il tocco era una scelta, non uno scorrimento della fila
    accendi(i);
    chiudiFumetti(segno);
    if (vago(staccati[i])) return;
    libera(m).flyTo({ center: segno.getLngLat(), zoom: Math.max(m.getZoom(), 14), duration: 900 });
    if (!segno.getPopup()?.isOpen()) segno.togglePopup();
  }

  // Il fumetto del posto di prima si chiude: resta solo quello che guardi ora
  function chiudiFumetti(tranne?: maplibregl.Marker) {
    segnaposti.current.forEach((x) => { if (x !== tranne && x.getPopup()?.isOpen()) x.togglePopup(); });
  }

  // Ogni volta che cambia cosa guardi: via i segnaposti di prima, su quelli nuovi, e la cartina li inquadra
  useEffect(() => {
    const m = mappa.current;
    if (!m || !caricata || !dati) return;
    const vistaNuova = inquadrata.current !== chiaveVista;
    // Cambia la vista: quelli di prima svaniscono piano (i nuovi compaiono sfumando, tutti insieme).
    // Sono solo arrivati altri luoghi: si cambiano senza farli lampeggiare
    const vecchi = segnaposti.current;
    if (vistaNuova) {
      vecchi.forEach((s) => s.getElement().classList.add("pin-esce"));
      setTimeout(() => vecchi.forEach((s) => s.remove()), 300);
    } else vecchi.forEach((s) => s.remove());
    // Locali di Hot Pepper sulla mappa: le sue regole chiedono questa scritta, in basso accanto a OpenStreetMap
    const hotpepper = !!trovati?.posti.some((p) => p.fonte === "hotpepper");
    if (crediti.current && crediti.current.hotpepper !== hotpepper) {
      m.removeControl(crediti.current.controllo);
      const controllo = new maplibregl.AttributionControl({
        compact: false,
        customAttribution: hotpepper ? '<a href="http://webservice.recruit.co.jp/" target="_blank" rel="noreferrer">Powered by ホットペッパー Webサービス</a>' : undefined,
      });
      m.addControl(controllo, "bottom-right");
      crediti.current = { controllo, hotpepper };
    }
    // Segnaposti nuovi: nessuno è aperto. Tranne tra i posti trovati, dove hai appena salvato un'idea
    if (vistaNuova || !trovati) {
      setScelto(null);
      setCosApre(null);
      setTappaScelta(null);
      setVicinoAperto(false);
    }

    (m.getSource("linea") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: linea.length > 1
        ? [{ type: "Feature", properties: { giro: !!giorno }, geometry: { type: "LineString", coordinates: staccaDoppi(linea.filter((p) => !vago(p))).map(lngLat) } }]
        : [],
    });

    segnaposti.current = staccati.map((s, i) => {
      const el = icona(s);
      el.style.zIndex = sopraAltri(s);
      if (!vistaNuova) el.classList.add("pin-subito");
      if (vago(s)) el.classList.add("pin-vago");
      // Sul percorso la città ha il numero della sua tappa, come la scheda nel foglio
      if (tutto && s.tipo === "citta") {
        el.classList.add("pin-tappa");
        el.style.width = el.style.height = "26px";
        el.textContent = String(percorso.findIndex((t) => t.citta.titolo === s.titolo) + 1);
      }
      // Su tutto il viaggio, il nome delle città sempre scritto accanto
      if (!giorno && !trovati && s.tipo === "citta")
        el.appendChild(Object.assign(document.createElement("span"), { className: "mappa-etichetta", textContent: s.titolo }));
      const segno = new maplibregl.Marker({ element: el })
        .setLngLat(lngLat(s))
        .setPopup(new maplibregl.Popup({ closeButton: false, offset: 16, maxWidth: "none" }).setDOMContent(fumetto(s)))
        .addTo(m);
      el.addEventListener("click", () => accendi(i));
      return segno;
    });
    raggruppa.current();

    // Dalla ricerca hai scelto un posto del viaggio: la cartina va lì e lo apre (invece di inquadrare tutto)
    const k = daAprire.current ? staccati.findIndex((s) => s.tipo === daAprire.current!.tipo && s.id === daAprire.current!.id) : -1;
    if (k >= 0) {
      daAprire.current = null;
      inquadrata.current = chiaveVista;
      vai(k);
      return;
    }

    if (!vistaNuova) return;   // sono solo arrivati altri luoghi: la cartina resta dov'è
    const giaVista = inquadrata.current !== null;
    inquadrata.current = chiaveVista;
    libera(m);
    // In più, sopra lo spazio libero: ai lati il posto per i nomi delle città (vanno a destra, o a sinistra se a destra non c'è posto)
    const padding = { top: 0, bottom: 0, left: tutto ? 50 : 0, right: tutto ? 70 : 0 };
    // Morbida e senza fretta; la prima volta di colpo
    const come = { padding, duration: giaVista ? 1000 : 0 };
    // "‹ Kyoto": di nuovo sul percorso, con Kyoto aperta e la cartina sulla città
    if (tappaDopo.current !== null && tutto) {
      const k = tappaDopo.current;
      tappaDopo.current = null;
      const i = staccati.findIndex((s) => s.tipo === "citta" && s.titolo === percorso[k]?.citta.titolo);
      if (i >= 0) { setScelto(i); setTappaScelta(k); }
      requestAnimationFrame(() => schede.current?.querySelector(`[data-t="${k}"]`)?.scrollIntoView({ inline: "center", block: "nearest" }));
      if (percorso[k]) m.flyTo({ center: lngLat(percorso[k].citta), zoom: 10, duration: 1200 });
      return;
    }
    schede.current?.scrollTo({ left: 0, top: 0 });   // vista nuova: l'elenco riparte dall'inizio
    if (inquadraDopo.current) {
      const { confini, prima } = inquadraDopo.current;
      inquadraDopo.current = null;
      m.fitBounds(confini, { ...come, padding: 0, maxZoom: 14 });
      const k = staccati.findIndex((s) => s.tipo === "idea" && s.id === prima);
      schede.current?.querySelector(`[data-i="${k}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
      return;
    }
    // Hai cercato una città o una zona: la cartina ci vola sopra e la inquadra tutta, come su Mappe
    const area = staccati.length === 1 ? staccati[0].area : undefined;
    if (area) {
      m.fitBounds(daArea(area), { ...come, maxZoom: 14 });
    } else if (staccati.some((s) => !vago(s))) {
      const confini = new maplibregl.LngLatBounds();
      staccati.filter((s) => !vago(s)).forEach((s) => confini.extend(lngLat(s)));
      m.fitBounds(confini, { ...come, maxZoom: 15 });
    } else {
      // Un giorno senza posti: la città dove sei quel giorno (o, se non c'è, tutto il viaggio)
      const citta = dati.punti.find((p) => p.tipo === "citta" && giorno && p.data <= giorno && giorno <= (p.fine ?? p.data));
      if (citta) m.flyTo({ center: lngLat(citta), zoom: 11, duration: come.duration });   // flyTo: padding no (sostituirebbe quello di libera)
      else if (!giaVista && dati.punti.length) {
        const confini = new maplibregl.LngLatBounds();
        dati.punti.forEach((p) => confini.extend(lngLat(p)));
        m.fitBounds(confini, come);
      } else if (!giaVista) m.jumpTo({ center: [20, 35], zoom: 1 });   // nessun posto nel viaggio: il mondo
    }
    // staccati e linea vengono da dati, giorno e trovati
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, giorno, trovati, caricata]);

  // Da lontano i posti vicini diventano un cerchio col numero: lo tocchi e la cartina si avvicina.
  // Sempre da soli: le città (col nome), il posto scelto e, nella vista di un giorno, le attività numerate.
  // Poi i nomi delle città: se uno coprirebbe un altro, si nasconde (torna avvicinandosi)
  raggruppa.current = () => {
    const m = mappa.current;
    if (!m) return;
    gruppi.current.forEach((g) => g.remove());
    gruppi.current = [];
    const unGiorno = !trovati && giorno !== null && giorno !== "idee";
    const tutti = segnaposti.current.map((segno, i) => {
      segno.getElement().classList.remove("pin-nascosto");
      return { i, p: m.project(segno.getLngLat()), s: staccati[i] };
    });
    if (unGiorno) return;
    const nascondi = (i: number) => segnaposti.current[i].getElement().classList.add("pin-nascosto");
    // Le città, prima quelle dove resti di più. Una città attaccata a un'altra già tenuta entra nel suo conteggio
    const citta: { i: number; p: maplibregl.Point; membri: number[] }[] = [];
    const resto: typeof tutti = [];
    for (const t of [...tutti].sort((a, b) => (b.s && b.s.tipo === "citta" ? giorniIn(b.s) : -1) - (a.s && a.s.tipo === "citta" ? giorniIn(a.s) : -1))) {
      if (t.s?.tipo !== "citta" || !segnaposti.current[t.i].getElement().querySelector(".mappa-etichetta")) { resto.push(t); continue; }
      // Sul percorso ogni tappa resta col suo numero: si unisce a un'altra solo se i cerchi si coprirebbero
      const vicina = citta.find((c) => c.p.dist(t.p) < (tutto ? 22 : 40));
      if (vicina && t.i !== scelto) { vicina.membri.push(t.i); nascondi(t.i); }
      else citta.push({ i: t.i, p: t.p, membri: [] });
    }
    // Gli altri posti: attaccati a una città si contano accanto al suo nome ("Kyoto 26"); se no, in un cerchio col numero
    const liberi: typeof tutti = [];
    for (const t of resto.sort((a, b) => a.i - b.i)) {
      if (t.i === scelto) continue;   // il posto scelto resta sempre visibile
      const vicina = citta.reduce<(typeof citta)[number] | null>((v, c) => (c.p.dist(t.p) < 44 && (!v || c.p.dist(t.p) < v.p.dist(t.p)) ? c : v), null);
      if (vicina) { vicina.membri.push(t.i); nascondi(t.i); }
      else liberi.push(t);
    }
    for (const chi of gruppiVicini(liberi.map((t) => t.p), 34)) {
      if (chi.length < 2) continue;
      const membri = chi.map((k) => liberi[k].i);
      membri.forEach(nascondi);
      const confini = new maplibregl.LngLatBounds();
      membri.forEach((i) => confini.extend(segnaposti.current[i].getLngLat()));
      const el = Object.assign(document.createElement("button"), { className: "pin pin-gruppo", textContent: String(membri.length) });
      el.setAttribute("aria-label", `${membri.length} posti qui vicino: avvicina`);
      el.style.zIndex = "4";
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        libera(m).fitBounds(confini, { maxZoom: 16, duration: 900 });
      });
      gruppi.current.push(new maplibregl.Marker({ element: el }).setLngLat(confini.getCenter()).addTo(m));
    }
    for (const c of citta) {
      const nome = segnaposti.current[c.i].getElement().querySelector<HTMLElement>(".mappa-etichetta")!;
      // Toccando il nome di una città che ne contiene altre, la cartina si avvicina e si separano
      nome.classList.toggle("si-tocca", c.membri.length > 0);
      nome.onclick = c.membri.length
        ? (e) => {
            e.stopPropagation();
            const confini = new maplibregl.LngLatBounds();
            [c.i, ...c.membri].forEach((i) => confini.extend(segnaposti.current[i].getLngLat()));
            libera(m).fitBounds(confini, { maxZoom: 16, duration: 900 });
          }
        : null;
    }
    // I nomi delle città: prima quelle dove resti di più, ognuno solo se non ne copre uno già scritto
    const scritti: DOMRect[] = [];
    const perGiorni = segnaposti.current.map((segno, i) => ({ segno, giorni: staccati[i] ? giorniIn(staccati[i]) : 0 }));
    perGiorni.sort((a, b) => b.giorni - a.giorni).forEach(({ segno }) => {
      const nome = segno.getElement().querySelector<HTMLElement>(".mappa-etichetta");
      if (!nome || segno.getElement().classList.contains("pin-nascosto")) return;   // città già contata in un'altra
      // A destra del pallino; se lì copre un altro nome, a sinistra (purché non copra il pallino di un'altra città); se no, nascosto
      const pallini = segnaposti.current.filter((x) => x !== segno && !x.getElement().classList.contains("pin-nascosto") && x.getElement().querySelector(".mappa-etichetta"))
        .map((x) => x.getElement().getBoundingClientRect());
      const sopra = (r: DOMRect, a: DOMRect) => r.left < a.right + 4 && r.right + 4 > a.left && r.top < a.bottom + 2 && r.bottom + 2 > a.top;
      const libero = (anchePallini: boolean) => {
        const r = nome.getBoundingClientRect();
        const ok = !scritti.some((a) => sopra(r, a)) && !(anchePallini && pallini.some((a) => sopra(r, a)));
        if (ok) scritti.push(r);
        return ok;
      };
      nome.classList.remove("nascosta", "a-sinistra");
      if (libero(false)) return;
      nome.classList.add("a-sinistra");
      if (!libero(true)) { nome.classList.remove("a-sinistra"); nome.classList.add("nascosta"); }
    });
  };
  useEffect(() => raggruppa.current(), [scelto]);

  // Il segnaposto del posto scelto: più grande, pieno e pulsante, sopra gli altri (così si vede dov'è)
  useEffect(() => {
    segnaposti.current.forEach((segno, i) => {
      const el = segno.getElement();
      el.classList.toggle("pin-scelto", i === scelto);
      el.style.zIndex = i === scelto ? "10" : sopraAltri(staccati[i]);
    });
  });

  // Scorri le schede col dito: quando ti fermi, la scheda al centro si accende e la cartina va sul suo posto
  // (solo se le hai mosse tu: quando scorrono da sole perché hai toccato un segnaposto, no)
  function schedeScorrono() {
    // Solo la fila ferma: mentre tiri il foglio l'elenco si sposta da solo (per tenere ferma la scheda) e non va contato
    if (!schedeMosse.current || livello !== 0 || trascino !== null) return;
    clearTimeout(fermaSchede.current);
    // Conta dove la fila si ferma davvero: anche dopo il dito o la rotella continua un po' (si aggancia alla scheda)
    fermaSchede.current = window.setTimeout(() => {
      const fila = schede.current;
      const m = mappa.current;
      if (!fila || !m) return;
      const mezzo = fila.getBoundingClientRect().left + fila.clientWidth / 2;
      let vicina: HTMLElement | null = null, distanza = Infinity;
      fila.querySelectorAll<HTMLElement>("[data-i], [data-t]").forEach((li) => {
        const r = li.getBoundingClientRect();
        const d = Math.abs(r.left + r.width / 2 - mezzo);
        if (d < distanza) { distanza = d; vicina = li; }
      });
      const t = (vicina as HTMLElement | null)?.dataset.t;
      if (t !== undefined) {
        const k = Number(t);
        if (k === tappaScelta) return;
        setTappaScelta(k);
        const c = staccati.findIndex((s) => s.tipo === "citta" && s.titolo === percorso[k].citta.titolo);
        if (c >= 0) setScelto(c);
        // La città si vede già (es. tutto il Giappone): si accende solo il suo pallino. Se no la cartina ci va
        const q = m.project(lngLat(percorso[k].citta));
        const l = margini();
        const dentro = q.x > l.left && q.x < m.getContainer().clientWidth - l.right && q.y > l.top && q.y < m.getContainer().clientHeight - l.bottom;
        if (!dentro) libera(m).easeTo({ center: lngLat(percorso[k].citta), duration: 900 });
        return;
      }
      const i = Number((vicina as HTMLElement | null)?.dataset.i);
      if (Number.isNaN(i) || i === scelto || !segnaposti.current[i]) return;
      setScelto(i);
      setVicinoAperto(false);
      chiudiFumetti();
      if (!vago(staccati[i])) libera(m).easeTo({ center: segnaposti.current[i].getLngLat(), duration: 800 });
    }, 180);
  }

  // Le misure che servono al foglio: lo spazio della mappa e la parte di sopra del foglio (che cambia col posto scelto)
  useEffect(() => {
    const osserva = new ResizeObserver(() =>
      setMisure({ spazio: spazio.current?.clientHeight ?? 600, testa: testa.current?.offsetHeight ?? 120 }));
    if (spazio.current) osserva.observe(spazio.current);
    if (testa.current) osserva.observe(testa.current);
    return () => osserva.disconnect();
  }, [!!dati]);   // eslint-disable-line react-hooks/exhaustive-deps
  const altezze = [misure.testa + (tutto ? altaTappa + SOTTO_TAPPA : FILA_POSTI), Math.round(misure.spazio * 0.5), misure.spazio - 66];
  obiettivo.current = altezze[livello];
  // Fila di lato (foglio basso) o elenco: mentre tiri su il foglio diventa elenco appena passa un po' sopra la fila,
  // così le città si vedono già col dito ancora giù
  const inFila = trascino !== null ? trascino < altezze[0] + 50 : livello === 0;
  // Fila ⇄ elenco: la scheda che guardavi (li.fermo) resta dov'era, le altre compaiono intorno sfumando
  const eraFila = useRef(inFila);
  useLayoutEffect(() => {
    if (eraFila.current === inFila) return;
    eraFila.current = inFila;
    const ul = schede.current, li = ul?.querySelector<HTMLElement>(":scope > li.fermo");
    if (!ul || !li) return;
    const l = li.getBoundingClientRect(), u = ul.getBoundingClientRect();
    if (inFila) { ul.scrollLeft += l.left - u.left - 16; ul.scrollTop = 0; }   // niente scorrimento in giù rimasto dall'elenco
    else ul.scrollTop += l.top - u.top;
  }, [inFila]);

  // Tiri il foglio col dito: segue il dito; lasciandolo va all'altezza più vicina
  // (o alla prossima nella direzione in cui l'hai lanciato). Un tocco senza trascinare resta un tocco
  const tiro = useRef<{ y: number; h: number; t: number; mosso: boolean } | null>(null);
  function tiraGiu(e: React.PointerEvent) {
    if (e.button !== 0) return;
    tiro.current = { y: e.clientY, h: altezze[livello], t: e.timeStamp, mosso: false };
    const muovi = (ev: PointerEvent) => {
      const t = tiro.current!;
      const dy = ev.clientY - t.y;
      if (!t.mosso && Math.abs(dy) < 6) return;
      t.mosso = true;
      setTrascino(Math.max(altezze[0] - 40, Math.min(altezze[2], t.h - dy)));
    };
    const lascia = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", muovi);
      window.removeEventListener("pointerup", lascia);
      window.removeEventListener("pointercancel", lascia);
      const t = tiro.current!;
      if (!t.mosso) return;
      // Il "click" di fine trascinamento arriva subito, se arriva: dopo, i tocchi tornano normali
      setTimeout(() => { t.mosso = false; }, 0);
      const h = t.h - (ev.clientY - t.y);
      const velocita = -(ev.clientY - t.y) / Math.max(1, ev.timeStamp - t.t);   // px/ms, verso l'alto positiva
      let nuovo = altezze.reduce((m, a, i) => (Math.abs(a - h) < Math.abs(altezze[m] - h) ? i : m), 0) as 0 | 1 | 2;
      if (Math.abs(velocita) > 0.5) nuovo = Math.max(0, Math.min(2, livello + (velocita > 0 ? 1 : -1))) as 0 | 1 | 2;
      setTrascino(null);
      setLivello(nuovo);
    };
    window.addEventListener("pointermove", muovi);
    window.addEventListener("pointerup", lascia);
    window.addEventListener("pointercancel", lascia);
  }
  // Dopo un trascinamento, il "click" che arriva alla fine non deve premere un bottone
  const fermaClick = (e: React.MouseEvent) => { if (tiro.current?.mosso) { e.stopPropagation(); e.preventDefault(); tiro.current.mosso = false; } };

  // Il foglio torna basso (fila di lato): la fila va subito sulla scheda del posto scelto
  useEffect(() => {
    if (livello !== 0 || scelto === null) return;
    schede.current?.querySelector(`[data-i="${scelto}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [livello]);

  // La ricerca e i filtri: si chiudono toccando fuori (la cartina, il foglio)
  useChiudiFuori(sopra, cercando || giorniAperti, () => { setCercando(false); setGiorniAperti(false); });


  // Tocchi una tappa: la cartina vola sulla città (abbastanza vicina da vederla), il foglio scende e mostra i suoi giorni
  function vaiTappa(k: number) {
    const m = mappa.current;
    const t = percorso[k];
    if (!m || !t) return;
    setLivello(0);
    obiettivo.current = misure.testa + altaTappa + SOTTO_TAPPA;
    schedeMosse.current = false;
    const i = staccati.findIndex((s) => s.tipo === "citta" && s.titolo === t.citta.titolo);
    if (i >= 0) accendi(i);
    setTappaScelta(k);
    libera(m).flyTo({ center: lngLat(t.citta), zoom: Math.max(m.getZoom(), 10), duration: 1400 });
  }

  // "Idee qui": la vista delle idee, inquadrata sulle idee di quella città
  function ideeDi(k: number) {
    const confini = new maplibregl.LngLatBounds();
    percorso[k].idee.forEach((p) => confini.extend(lngLat(p)));
    inquadraDopo.current = { confini, prima: percorso[k].idee[0].id };
    setLivello(0);
    obiettivo.current = misure.testa + FILA_POSTI;
    setGiorno("idee");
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
      else avvisa(`Non ho trovato "${categoria.nome}" qui vicino.`);
    } catch {
      avvisa("La ricerca non ha funzionato. Riprova tra poco.");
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
    const vedi = (p: { lat: number; lng: number }) => m.getBounds().contains(lngLat(p));
    const citta = trovati?.posti.length === 1 && vedi(trovati.posti[0]) ? trovati.posti[0] : null;
    const stessaZona = VICINO.some((v) => trovati?.titolo === inZona(v)) && zona.current && vedi(zona.current.centro) ? zona.current : null;
    if (!stessaZona && !citta?.area && m.getZoom() < 9) return avvisa("Avvicinati a una città (o cercala qui sopra), poi riprova.");
    const confini = citta?.area ? daArea(citta.area) : m.getBounds();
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
      else avvisa(`Non ho trovato "${c.nome}" in questa zona. Prova ad allontanarti un po'.`);
    } catch {
      avvisa("La ricerca non ha funzionato. Riprova tra poco.");
    } finally {
      setCercoQui(null);
    }
  }

  // 3D: la cartina si inclina e si avvicina abbastanza da vedere gli edifici (ci sono da vicino).
  // In 3D si può anche girare con due dita; tornando in piano, di nuovo col nord in alto
  function cambiaTred() {
    const m = mappa.current;
    if (!m) return;
    const acceso = !tred;
    setTred(acceso);
    if (acceso) {
      m.dragRotate.enable();
      m.touchZoomRotate.enableRotation();
      m.touchPitch.enable();
      libera(m).easeTo({ pitch: 60, zoom: Math.max(m.getZoom(), 15.5), duration: 1200 });
    } else {
      m.dragRotate.disable();
      m.touchZoomRotate.disableRotation();
      m.touchPitch.disable();
      m.easeTo({ pitch: 0, bearing: 0, duration: 1000 });
    }
  }

  // "Dove sono": chiede la posizione al telefono, mette il puntino blu e ci va
  function vaiDaMe() {
    if (!navigator.geolocation) return avvisa("Questo telefono non dice dove sei.");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const m = mappa.current;
        if (!m) return;
        const qui: [number, number] = [coords.longitude, coords.latitude];
        if (!io.current) {
          const el = Object.assign(document.createElement("div"), { className: "pin-io" });
          el.style.cssText = "width:18px;height:18px;z-index:20;pointer-events:none";
          io.current = new maplibregl.Marker({ element: el });
        }
        io.current.setLngLat(qui).addTo(m);
        m.once("moveend", () => {
          // Con un bottone acceso (Mangiare…) cerca anche qui; una città o una ricerca rimasta lontana si toglie
          if (VICINO.some((v) => trovati?.titolo === inZona(v))) return dopoSpostamento.current();
          if (trovati && !trovati.posti.some((p) => m.getBounds().contains(lngLat(p)))) {
            inquadrata.current = giorno ?? "tutto";   // la vista di dopo è già "inquadrata": la cartina resta su di te
            setTrovati(null);
          }
        });
        libera(m).flyTo({ center: qui, zoom: Math.max(m.getZoom(), 15), duration: 1000 });
      },
      () => avvisa("Non riesco a sapere dove sei. Controlla di aver dato il permesso di usare la posizione."),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  async function cercaQui(c: (typeof VICINO)[number], m: maplibregl.Map) {
    if (m.getZoom() < 9) return;   // da troppo lontano sarebbe tutto un paese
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

  // Premi Cerca nella mappa: tutti i posti con quel nome nella parte di mappa che vedi ("ramen" → i ramen qui).
  // Da troppo lontano, o se qui ce n'è uno solo, la ricerca normale con la lista
  const titoloTesto = (t: string) => `“${t}” in questa zona`;
  async function cercaTestoQui(testo: string, rifai = false) {
    const m = mappa.current;
    if (!m || m.getZoom() < 8) return false;   // più lontano la zona è troppo grande: meglio la ricerca normale
    const b = m.getBounds();
    try {
      const posti = await photon(testo, { dentro: [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], vicino: b.getCenter(), quanti: 30 });
      if (posti.length < 2 && !rifai) return false;
      if (!posti.length) { avvisa(`Qui non ho trovato "${testo}". Prova ad allontanarti un po'.`); return true; }
      testoInZona.current = testo;
      setScelto(null);
      mostraTrovati(titoloTesto(testo), posti);
      return true;
    } catch {
      return false;
    }
  }

  // La ricerca nella zona che è accesa ora: un bottone (Mangiare…) o una parola cercata
  const ricercaAccesa = () => {
    const c = VICINO.find((v) => trovati?.titolo === inZona(v));
    if (c) return () => cercaInZona(c, true);
    const t = testoInZona.current;
    if (t && trovati?.titolo === titoloTesto(t)) return () => cercaTestoQui(t, true);
    return null;
  };

  // Spostata la mappa con una ricerca nella zona accesa: compare "Cerca in questa zona"
  dopoSpostamento.current = () => { if (ricercaAccesa()) setRifareSu(trovati); };

  // I posti del viaggio per i suggerimenti della ricerca: toccandone uno, la cartina va lì
  const nostri = (dati?.punti ?? []).map((p) => ({
    titolo: p.titolo,
    sotto: p.tipo === "citta" ? "Città" : p.tipo === "hotel" ? "Hotel" : p.tipo === "idea" ? "Idea" : giornoBreve(p.data),
    vai: () => {
      daAprire.current = { tipo: p.tipo, id: p.id };
      setTrovati(null);
      setGiorno(p.tipo === "attivita" ? p.data : p.tipo === "idea" ? "idee" : null);
      // Già nella vista giusta: i segnaposti non cambiano, quindi si apre subito
      const k = staccati.findIndex((s) => s.tipo === p.tipo && s.id === p.id);
      if (k >= 0 && !trovati && giorno === (p.tipo === "attivita" ? p.data : p.tipo === "idea" ? "idee" : null)) {
        daAprire.current = null;
        vai(k);
      }
    },
  }));

  // Salva un posto trovato nelle Idee del viaggio
  async function salva(i: number) {
    const p = trovati!.posti[i];
    const fatta = await invia(`/api/trips/${trip.id}/idee`, "POST", p);
    if (!fatta) return;
    setSalvati((prima) => [...prima, i]);
    ricarica();
  }

  async function togliIdea(s: Segnaposto) {
    if (!(await conferma(`Togliere "${s.titolo}" dalle idee?`, "Togli"))) return;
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
  // Le schede dei posti di un giorno, delle idee o della ricerca (su tutto il viaggio ci sono le tappe)
  const righe = staccati.map((s, i) => ({ s, i }));
  // La scheda che stai guardando nella fila: passando all'elenco resta ferma (le altre entrano a cascata da lei)
  const ancora = tutto ? (tappaScelta ?? 0) : Math.max(0, righe.findIndex((r) => r.i === scelto));
  const sceltoOra = scelto !== null ? staccati[scelto] : null;
  // La tappa di un giorno: quella dove dormi quella notte (l'ultimo giorno, quella che lasci)
  const unGiorno = giorno && giorno !== "idee" ? giorno : null;
  const dormi = unGiorno ? percorso.findIndex((t) => t.citta.data <= unGiorno && unGiorno < (t.citta.fine ?? t.citta.data)) : -1;
  const tappaDelGiorno = dormi >= 0 || !unGiorno ? dormi : percorso.findIndex((t) => t.giorni.includes(unGiorno));
  // Foglio a metà o tutto su, nella vista di un giorno: scorri col dito a sinistra (giorno dopo) o a destra (giorno prima).
  // L'elenco segue il dito; lasciandolo oltre 70px arriva il giorno nuovo, che entra dal lato giusto
  const accanto = (verso: 1 | -1) => (unGiorno ? giorni[giorni.indexOf(unGiorno) + verso] : undefined);
  function cambiaGiorno(verso: 1 | -1) {
    const g = accanto(verso);
    if (!g) return;
    setEntra(verso === 1 ? "destra" : "sinistra");
    setGiorno(g);
  }
  function inizia(e: React.PointerEvent) {
    scivolo.current = { x: e.clientX, y: e.clientY, via: false };
  }
  function muoviGiorno(e: React.PointerEvent) {
    const t = scivolo.current;
    if (!t) return;
    const dx = e.clientX - t.x;
    if (!t.via) {
      if (Math.abs(e.clientY - t.y) > 12) { scivolo.current = null; return; }   // scorri l'elenco in giù: non è per i giorni
      if (Math.abs(dx) < 12) return;
      t.via = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    // Non c'è un giorno da quella parte: si sposta poco, come un elastico
    setSpostaX(accanto(dx < 0 ? 1 : -1) ? dx : dx * 0.25);
  }
  function lasciaGiorno(e: React.PointerEvent) {
    const t = scivolo.current;
    scivolo.current = null;
    if (!t?.via) return;
    scivolato.current = true;   // il "click" che arriva adesso non apre una scheda (dopo, i tocchi tornano normali)
    setTimeout(() => { scivolato.current = false; }, 0);
    const dx = e.clientX - t.x;
    setSpostaX(0);
    if (Math.abs(dx) > 70) cambiaGiorno(dx < 0 ? 1 : -1);
  }

  function tornaATappa(k: number) {
    tappaDopo.current = k;
    setTrovati(null);
    setGiorno(null);
  }

  // Cosa stai guardando, per il bottone in alto e il titolo del foglio
  const guardi = giorno === "idee" ? "★ Idee" : giorno ? giornoLungo(giorno) : "Tutto il viaggio";
  const filtroAcceso = !!trovati && VICINO.some((c) => trovati.titolo === inZona(c));
  const filtriVisti = cercando || filtroAcceso || (vicinoAperto && !!sceltoOra);
  const altezza = trascino ?? altezze[livello];

  return (
    <section className="mappa">
      <div className="mappa-spazio" ref={spazio}>
        <div ref={contenitore} className="mappa-cartina" />

        {/* In alto, una colonna sola: ricerca e giorno; sotto, quando servono, i giorni, i filtri e le pillole */}
        <div className="mappa-sopra" ref={sopra}>
          <div className="mappa-barra">
            {/* Cerca un posto: i suggerimenti preferiscono quelli nella parte di mappa che stai guardando */}
            <div className="mappa-cerca" onFocus={() => { setCercando(true); setGiorniAperti(false); }}>
              <CampoLuogo
                value={cerca}
                onChange={setCerca}
                vicino={centro}
                placeholder="Cerca un posto: ramen, museo…"
                onScegli={(p) => { setCerca(""); setCercando(false); mostraTrovati(p.nome, [p]); }}
                nostri={nostri}
                onCerca={async (t) => { const fatta = await cercaTestoQui(t); if (fatta) setCercando(false); return fatta; }}
              />
            </div>
            <button className="mappa-quando" aria-expanded={giorniAperti} onClick={() => { setGiorniAperti(!giorniAperti); setCercando(false); }}>
              <Icona nome="calendario" size={16} />
              <span>{giorno === "idee" ? "Idee" : giorno ? giornoBreve(giorno).replace(/ \S+$/, "") : "Tutto"}</span>
            </button>
          </div>

          {/* I giorni: Tutto, Idee, poi uno per giorno (col pallino se ha attività sulla mappa). Sul telefono si aprono col bottone */}
          <div className={giorniAperti ? "mappa-apre aperto" : "mappa-apre"}>
            <div className="mappa-apre-dentro">
              <div className="giorni mappa-giorni">
                <button className="giorno mappa-tutto" aria-pressed={!trovati && giorno === null} onClick={() => { setTrovati(null); setGiorno(null); setGiorniAperti(false); }}>
                  <span className="giorno-nome">viaggio</span>
                  <span className="giorno-numero">Tutto</span>
                  <span className="giorno-punto" />
                </button>
                <button className="giorno mappa-tutto" aria-pressed={!trovati && giorno === "idee"} onClick={() => { setTrovati(null); setGiorno("idee"); setGiorniAperti(false); }}>
                  <span className="giorno-nome">★ {quanteIdee || ""}</span>
                  <span className="giorno-numero">Idee</span>
                  <span className="giorno-punto" />
                </button>
                {giorni.map((g) => (
                  <button key={g} className="giorno" aria-pressed={!trovati && giorno === g} onClick={() => { setTrovati(null); setGiorno(g); setGiorniAperti(false); }}>
                    <span className="giorno-nome">{giornoSettimana(g)}</span>
                    <span className="giorno-numero">{Number(g.slice(8))}</span>
                    <span className={conPosti(g) ? "giorno-punto pieno" : "giorno-punto"} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Cosa c'è qui: i consigli per la parte di mappa che stai guardando. Sul telefono solo cercando, o con uno acceso.
              Dopo "Cosa c'è vicino" gli stessi bottoni cercano intorno al posto scelto (una fila sola, non due) */}
          <div className={filtriVisti ? "mappa-apre aperto" : "mappa-apre"}>
            <div className="mappa-apre-dentro">
              <div className={vicinoAperto && sceltoOra ? "mappa-filtri vicino" : "mappa-filtri"}>
                {vicinoAperto && sceltoOra && <span className="mappa-filtri-dove">Vicino a {sceltoOra.titolo}:</span>}
                {VICINO.map((c) => (
                  <button
                    key={c.nome}
                    className="mappa-filtro"
                    aria-pressed={!vicinoAperto && trovati?.titolo === inZona(c)}
                    onClick={() => { setCercando(false); return vicinoAperto && sceltoOra ? cercaVicino(sceltoOra, c) : cercaInZona(c); }}
                  >
                    {cercoQui === c.nome ? "Cerco…" : c.nome}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Hai spostato la mappa: la stessa ricerca, nella parte che vedi ora */}
          {daRifare && (
            <button className="mappa-trovati mappa-rifai" onClick={() => { setRifareSu(null); ricercaAccesa()?.(); }}>
              ↻ Cerca in questa zona
            </button>
          )}
          {/* La pillola per tornare al viaggio. Non serve se è acceso un bottone qui sopra: si tocca quello */}
          {!daRifare && trovati && !VICINO.some((c) => trovati.titolo === inZona(c)) && (
            <button className="mappa-trovati" onClick={() => setTrovati(null)}>
              {trovati.titolo} <span aria-hidden="true">✕</span>
            </button>
          )}
          {!trovati && dati.mancano > 0 && <p className="mappa-avviso">Cerco altri {dati.mancano} luoghi…</p>}
        </div>

        {/* Il foglio in basso: si tira su e giù. Basso: il posto scelto e le schede di lato; su: l'elenco */}
        <div
          className={`mappa-foglio livello-${livello}${inFila ? " in-fila" : ""}${trascino !== null ? " tiro" : ""}`}
          style={{ "--altezza": `${altezza}px` } as React.CSSProperties}
          onClickCapture={fermaClick}
        >
          {/* 3D e "dove sono": salgono e scendono col foglio */}
          <div className="mappa-riga">
            <div className="mappa-tasti">
              <button className="mappa-qui mappa-3d" onClick={cambiaTred} aria-pressed={tred} aria-label={tred ? "Cartina in piano" : "Cartina in 3D"}>
                {tred ? "2D" : "3D"}
              </button>
              <button className="mappa-qui" onClick={vaiDaMe} aria-label="Vai dove sono">
                <Icona nome="posizione" size={20} />
              </button>
            </div>
          </div>

          <div className="mappa-foglio-testa" ref={testa} onPointerDown={tiraGiu}>
            {/* La maniglia: anche toccandola il foglio sale o scende */}
            <button className="mappa-maniglia" aria-label={livello === 2 ? "Abbassa l'elenco" : "Alza l'elenco"} onClick={() => setLivello(livello === 2 ? 0 : ((livello + 1) as 1 | 2))} />
            <div className="mappa-foglio-titolo">
              {/* Dai posti cercati si torna a quello che guardavi prima (il percorso, un giorno o le idee) */}
              {trovati && (
                <button className="mappa-indietro" onClick={() => { setRifareSu(null); setTrovati(null); }}>
                  ‹ {giorno === null ? "Percorso" : giorno === "idee" ? "Idee" : giornoBreve(giorno).replace(/ \S+$/, "")}
                </button>
              )}
              {/* Dal giorno si torna alla sua città, dalle idee al percorso */}
              {!trovati && tappaDelGiorno >= 0 && (
                <button className="mappa-indietro" onClick={() => tornaATappa(tappaDelGiorno)}>‹ {percorso[tappaDelGiorno].citta.titolo}</button>
              )}
              {!trovati && giorno === "idee" && (
                <button className="mappa-indietro" onClick={() => setGiorno(null)}>‹ Percorso</button>
              )}
              <strong>{trovati?.titolo.replace(/ in questa zona$/, "") ?? (tutto ? "Il percorso" : guardi)}</strong>
              <span>
                {tutto ? `${percorso.length} tappe · ${giorni.length} giorni`
                  : unGiorno && !trovati && sceltoOra?.numero ? `${sceltoOra.numero} di ${righe.filter((r) => r.s.numero).length}`
                  : righe.length === 1 ? "1 posto" : `${righe.length} posti`}
              </span>
              {/* Evento prima / dopo: la fila scorre e la cartina lo segue (il giorno si cambia da "sab 17" in alto o col dito sull'elenco) */}
              {!trovati && unGiorno && inFila && righe.length > 1 && (
                <span className="mappa-frecce">
                  <button aria-label="Evento prima" disabled={ancora <= 0} onClick={() => vai(righe[ancora - 1].i)}>
                    <Icona nome="indietro" size={16} />
                  </button>
                  <button aria-label="Evento dopo" disabled={ancora >= righe.length - 1} onClick={() => vai(righe[ancora + 1].i)}>
                    <Icona nome="avanti" size={16} />
                  </button>
                </span>
              )}
              {trovati && trovati.posti.length > 1 && (
                <button className="mappa-elenco" onClick={() => setElenco(true)}>Ordina e foto</button>
              )}
            </div>
            {/* Cosa puoi fare con il posto scelto */}
            {!tutto && sceltoOra && (
              <div className="mappa-azioni">
                {sceltoOra.tipo === "trovato" && (
                  salvati.includes(scelto!)
                    ? <span className="mappa-azione fatta">★ Nelle idee</span>
                    : <button className="mappa-azione principale" onClick={() => salva(scelto!)}>☆ Salva nelle idee</button>
                )}
                {sceltoOra.tipo === "idea" && (
                  <button className="mappa-azione principale" onClick={() => setInProgramma(sceltoOra)}>Metti nel programma</button>
                )}
                {sceltoOra.tipo === "trovato" && (
                  <button className="mappa-azione" onClick={() => setAperto(scelto)}>Dettagli ›</button>
                )}
                {sceltoOra.tipo === "attivita" && (
                  <button className="mappa-azione" onClick={() => setCosApre(scelto)}>Cos'è?</button>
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
          </div>

          {/* I posti: col foglio basso una fila che si scorre di lato, col foglio alzato un elenco */}
          <ul
            className={["mappa-schede", tutto && "mappa-tappe", entra && `entra-${entra}`, spostaX !== 0 && "scivola"].filter(Boolean).join(" ")}
            style={spostaX ? { translate: `${spostaX}px 0`, opacity: 1 - Math.min(0.6, Math.abs(spostaX) / 300) } : undefined}
            ref={schede}
            onPointerDown={(e) => { schedeMosse.current = true; if (!inFila && unGiorno) inizia(e); }}
            onPointerMove={muoviGiorno}
            onPointerUp={lasciaGiorno}
            onPointerCancel={() => { scivolo.current = null; setSpostaX(0); }}
            onClickCapture={(e) => { if (scivolato.current) { e.stopPropagation(); scivolato.current = false; } }}
            onAnimationEnd={(e) => { if (e.target === e.currentTarget) setEntra(null); }}
            onWheel={() => { schedeMosse.current = true; }}
            onScroll={schedeScorrono}
            aria-label={trovati?.titolo ?? guardi}>
            {/* Tutto il viaggio: le tappe in ordine, unite da una linea come le fermate di un treno */}
            {tutto && percorso.map((t, k) => (
              <li key={`${t.citta.id}-${t.citta.data}`} data-t={k} className={k === ancora ? "fermo" : undefined} style={{ "--n": Math.min(Math.abs(k - ancora), 8) } as React.CSSProperties}>
                <div ref={k === 0 && inFila ? misuraTappa : undefined} className={tappaScelta === k ? "mappa-scheda mappa-tappa accesa" : "mappa-scheda mappa-tappa"}>
                  <div className="mappa-tappa-sopra">
                    {/* Numero, nome, date e notti, dove dormi: tocchi e la cartina va lì */}
                    <button className="mappa-tappa-testa" onClick={() => vaiTappa(k)}>
                      <span className="mappa-segno mappa-segno-tappa">{k + 1}</span>
                      <span className="mappa-tappa-nome">
                        <strong>{t.citta.titolo}</strong>
                        <span>{periodo(t.citta.data, t.citta.fine ?? t.citta.data, false)} · {t.notti === 1 ? "1 notte" : `${t.notti} notti`}</span>
                        <span className={t.hotel ? "mappa-tappa-hotel" : "mappa-tappa-hotel manca"}>
                          <Icona nome="hotel" size={14} />
                          <span>{t.hotel?.titolo ?? "Nessun hotel"}</span>
                        </span>
                      </span>
                    </button>
                    {/* Le idee: una pillola in alto a destra, lontana dai giorni */}
                    {t.idee.length > 0 && (
                      <button className="mappa-tappa-idee" onClick={() => ideeDi(k)} aria-label={`${t.idee.length} idee a ${t.citta.titolo}`}>
                        <span aria-hidden="true">★</span>{t.idee.length}
                      </button>
                    )}
                  </div>
                  {/* I suoi giorni: toccandone uno si apre (il puntino: ha delle attività) */}
                  <div className="mappa-tappa-giorni">
                    {t.giorni.map((g) => (
                      <button key={g} className={conPosti(g) ? "mappa-tappa-giorno pieno" : "mappa-tappa-giorno"} onClick={() => setGiorno(g)}>
                        <span>{giornoSettimana(g)}</span>
                        <b>{Number(g.slice(8))}</b>
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            ))}
            {!tutto && righe.length === 0 && (
              <li className="mappa-scheda mappa-scheda-vuota">
                {giorno === "idee"
                  ? "Nessuna idea per ora. Cerca un posto qui sopra, o tocca un posto della mappa e poi “Cosa c'è vicino”."
                  : `Nessun luogo ${giorno ? "per questo giorno" : ""}. Aggiungi un'attività con il luogo nel Programma.`}
              </li>
            )}
            {!tutto && righe.map(({ s, i }, n) => (
              <li key={`${s.tipo}${s.id}`} data-i={i} className={n === ancora ? "fermo" : undefined} style={{ "--n": Math.min(Math.abs(n - ancora), 8) } as React.CSSProperties}>
                {/* Primo tocco: la mappa va lì. Secondo tocco su un posto trovato: la sua pagina */}
                <button className={scelto === i ? "mappa-scheda accesa" : "mappa-scheda"} onClick={() => (scelto === i && s.tipo === "trovato" ? setAperto(i) : vai(i))}>
                  {/* Un'attività: l'ora grande a sinistra, come in un'agenda (senza ora, l'icona del suo tipo).
                      Idee e posti trovati: la foto, se c'è, se no il disegno del tipo di posto */}
                  {s.tipo === "attivita" && s.ora ? (
                    <span className="mappa-ora">{s.ora}</span>
                  ) : s.tipo === "attivita" ? (
                    <span className="mappa-segno"><Icona nome={tipoAttivita(s.categoria, s.ora)?.icona ?? "luogo"} size={18} /></span>
                  ) : s.foto ? (
                    <img className="mappa-foto" src={s.foto} alt="" loading="lazy" />
                  ) : (
                    <span className={`mappa-segno mappa-segno-${s.numero ? "numero" : s.tipo}`}>
                      {s.numero ?? <Icona nome={disegno(s)} size={18} />}
                    </span>
                  )}
                  <span className="mappa-testo">
                    {/* Che cos'è: l'icona e il tipo, come nel Programma ("Pranzo", "Visita") */}
                    {s.tipo === "attivita" && tipoAttivita(s.categoria, s.ora) && (
                      <span className="mappa-tipo">
                        <Icona nome={tipoAttivita(s.categoria, s.ora)!.icona} size={14} />
                        {tipoAttivita(s.categoria, s.ora)!.nome}
                      </span>
                    )}
                    <strong>{s.titolo}</strong>
                    <span>{[s.tipo === "attivita" ? null : quando(s), dove(s)].filter(Boolean).join(" · ")}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {/* Un pallino per posto, quello che guardi lungo e rosso: si capisce che le schede si scorrono */}
          {!trovati && unGiorno && inFila && righe.length > 1 && (
            <div className="mappa-pallini" aria-hidden="true">
              {righe.map(({ i }, n) => <span key={i} className={n === ancora ? "acceso" : undefined} />)}
            </div>
          )}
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

        {/* "Cos'è?" di un'attività: Wikipedia sul posto (solo se il posto è preciso) e quello che hai scritto nel Programma */}
        {cosApre !== null && staccati[cosApre]?.tipo === "attivita" && (() => {
          const s = staccati[cosApre];
          return (
            <PaginaPosto
              key={`${s.tipo}${s.id}`}
              posto={{ nome: s.titolo, zona: s.sotto, tipo: tipoAttivita(s.categoria, s.ora)?.nome ?? null, lat: s.lat, lng: s.lng }}
              cerca={s.preciso ? s.sotto?.split(",")[0] || s.titolo.split(":")[0] : undefined}
              dettagli={[
                ["Quando", [giornoLungo(s.data), s.ora].filter(Boolean).join(", ")],
                ["Come ci arrivi", s.arrivo],
                ["Prenotato", s.prenotato],
              ]}
              onChiudi={() => setCosApre(null)}
            />
          );
        })()}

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
