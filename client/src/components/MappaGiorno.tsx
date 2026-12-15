// Solo computer: la mappa del giorno accanto al Programma (pannello di destra da 1200 px).
// Le attività del giorno coi numeri in ordine, l'hotel, e il giro tra loro.
import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../schede/Mappa.css";
import { carica } from "../lib/api";
import { useViaggioSeCe } from "../lib/viaggio";
import { vista, type Punto } from "../lib/mappa";
import { giornoLungo } from "../lib/date";

export default function MappaGiorno({ tripId, giorno }: { tripId: number; giorno: string }) {
  const [punti, setPunti] = useState<Punto[] | null>(null);
  const contenitore = useRef<HTMLDivElement>(null);
  const mappa = useRef<L.Map | null>(null);
  const strato = useRef<L.LayerGroup | null>(null);
  const limiti = useRef<L.LatLngBounds | null>(null);

  const cambiato = useViaggioSeCe()?.cambiato;   // qualcuno ha modificato il viaggio: punti freschi
  useEffect(() => {
    carica(`/api/trips/${tripId}/mappa?cerca=0`).then((d: { punti: Punto[] }) => setPunti(d.punti));
  }, [tripId, cambiato]);

  useEffect(() => {
    if (!punti || !contenitore.current || mappa.current) return;
    const m = L.map(contenitore.current, { zoomControl: false });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m);
    m.attributionControl.setPrefix(false);
    mappa.current = m;
    strato.current = L.layerGroup().addTo(m);
    // Se la finestra cambia misura, la cartina si riadatta e rimette il giro al centro
    const misura = new ResizeObserver(() => {
      m.invalidateSize();
      if (limiti.current) m.fitBounds(limiti.current, { padding: [48, 48], maxZoom: 15 });
    });
    misura.observe(contenitore.current);
    return () => { misura.disconnect(); m.remove(); mappa.current = null; };
  }, [punti]);

  const { segni, linea } = vista(punti ?? [], giorno);
  useEffect(() => {
    const m = mappa.current;
    if (!m || !strato.current) return;
    strato.current.clearLayers();
    if (linea.length > 1) L.polyline(linea.map((p) => [p.lat, p.lng]), { className: "mappa-giro", interactive: false }).addTo(strato.current);
    for (const s of segni) {
      const icon = s.numero
        ? L.divIcon({ className: "pin pin-numero", html: String(s.numero), iconSize: [28, 28] })
        : L.divIcon({ className: `pin ${s.tipo === "hotel" ? "pin-hotel" : "pin-citta"}`, html: s.tipo === "hotel" ? "H" : "", iconSize: [26, 26] });
      L.marker([s.lat, s.lng], { icon, title: s.titolo }).addTo(strato.current);
    }
    // Un giorno senza luoghi: inquadro le città del viaggio, invece di un riquadro grigio
    const inquadra = segni.length ? segni : (punti ?? []).filter((p) => p.tipo === "citta");
    limiti.current = inquadra.length ? L.latLngBounds(inquadra.map((s) => [s.lat, s.lng])) : null;
    if (limiti.current) m.fitBounds(limiti.current, { padding: [48, 48], maxZoom: 15 });
  });

  const numerati = segni.filter((s) => s.numero).length;
  return (
    <section className="mappa-giorno">
      <div className="sezione-testa"><h2>{giornoLungo(giorno)}</h2></div>
      <p className="nota">{numerati ? `${numerati} attività sulla mappa, in ordine` : "Nessuna attività con un luogo"}</p>
      <div ref={contenitore} className="mappa-giorno-cartina" />
    </section>
  );
}
