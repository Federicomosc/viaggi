// Solo computer: la mappa del giorno accanto al Programma (pannello di destra da 1200 px).
// Le attività del giorno coi numeri in ordine, l'hotel, e il giro tra loro.
// Stessa cartina della scheda Mappa (lib/cartina.ts). Si scarica a parte (lazy in Activities): il telefono non la usa.
import { useEffect, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import { stileCartina } from "../lib/cartina";
import "../schede/Mappa.css";
import { carica } from "../lib/api";
import { useViaggioSeCe } from "../lib/viaggio";
import { vista, type Punto, type Segnaposto } from "../lib/mappa";
import { giornoLungo } from "../lib/date";
import { PERCORSI } from "./Icona";

// MapLibre vuole [lng, lat]; i nostri punti sono {lat, lng}
const lngLat = (p: { lat: number; lng: number }): [number, number] => [p.lng, p.lat];
const INQUADRA = { padding: 48, maxZoom: 15 };

// Il segnaposto, come nella scheda Mappa: numero per le attività, letto per l'hotel, pallino per le città
function segnaposto(s: Segnaposto) {
  const [classe, misura, dentro] =
    s.numero ? ["pin-numero", 28, String(s.numero)]
    : s.tipo === "hotel" ? ["pin-hotel", 30, `<svg width="16" height="16" viewBox="0 0 24 24"><path d="${PERCORSI.hotel}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`]
    : ["pin-citta", 16, ""];
  const el = document.createElement("div");
  el.className = `pin ${classe}`;
  el.style.width = el.style.height = `${misura}px`;
  el.innerHTML = dentro;   // solo numeri e disegni nostri
  el.title = s.titolo;
  return el;
}

export default function MappaGiorno({ tripId, giorno }: { tripId: number; giorno: string }) {
  const [punti, setPunti] = useState<Punto[] | null>(null);
  const contenitore = useRef<HTMLDivElement>(null);
  const [mappa, setMappa] = useState<maplibregl.Map | null>(null);   // c'è quando la cartina è pronta per linee e segni
  const limiti = useRef<maplibregl.LngLatBounds | null>(null);

  const cambiato = useViaggioSeCe()?.cambiato;   // qualcuno ha modificato il viaggio: punti freschi
  useEffect(() => {
    carica(`/api/trips/${tripId}/mappa?cerca=0`).then((d: { punti: Punto[] }) => setPunti(d.punti));
  }, [tripId, cambiato]);

  // La cartina, una volta sola
  useEffect(() => {
    const el = contenitore.current!;
    let m: maplibregl.Map | null = null;
    let misura: ResizeObserver | null = null;
    let via = false;
    stileCartina().then((stile) => {
      if (via) return;
      const c = new maplibregl.Map({
        container: el, style: stile, center: [20, 35], zoom: 1, maxZoom: 18.5,
        attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
      });
      m = c;
      c.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
      c.on("load", () => {
        // Il giro del giorno: puntini d'accento, come nella scheda Mappa
        c.addSource("giro", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        c.addLayer({ id: "giro", type: "line", source: "giro", layout: { "line-cap": "round" },
          paint: { "line-color": getComputedStyle(el).getPropertyValue("--rosso").trim(), "line-width": 3.5, "line-dasharray": [0, 2.4] } });
        setMappa(c);
      });
      // Se la finestra cambia misura, la cartina si riadatta e rimette il giro al centro
      misura = new ResizeObserver(() => {
        c.resize();
        if (limiti.current) c.fitBounds(limiti.current, { ...INQUADRA, duration: 0 });
      });
      misura.observe(el);
    });
    return () => { via = true; misura?.disconnect(); m?.remove(); };
  }, []);

  const { segni } = vista(punti ?? [], giorno);

  // I segni e il giro del giorno; cambiando giorno la cartina vola sul nuovo
  useEffect(() => {
    if (!mappa || !punti) return;
    const { segni, linea } = vista(punti, giorno);
    (mappa.getSource("giro") as maplibregl.GeoJSONSource).setData({
      type: "FeatureCollection",
      features: linea.length > 1 ? [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: linea.map(lngLat) } }] : [],
    });
    const messi = segni.map((s) => new maplibregl.Marker({ element: segnaposto(s) }).setLngLat(lngLat(s)).addTo(mappa));
    // Un giorno senza luoghi: inquadro le città del viaggio, invece di un riquadro vuoto
    const inquadra = segni.length ? segni : punti.filter((p) => p.tipo === "citta");
    limiti.current = inquadra.length ? inquadra.reduce((b, s) => b.extend(lngLat(s)), new maplibregl.LngLatBounds()) : null;
    if (limiti.current) mappa.fitBounds(limiti.current, { ...INQUADRA, duration: 700 });
    return () => messi.forEach((x) => x.remove());
  }, [mappa, punti, giorno]);

  const numerati = segni.filter((s) => s.numero).length;
  return (
    <section className="mappa-giorno">
      <div className="sezione-testa"><h2>{giornoLungo(giorno)}</h2></div>
      <p className="nota">{numerati ? `${numerati} attività sulla mappa, in ordine` : "Nessuna attività con un luogo"}</p>
      <div ref={contenitore} className="mappa-giorno-cartina" />
    </section>
  );
}
