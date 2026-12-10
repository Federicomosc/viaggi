// Tutti i posti trovati sulla mappa in un elenco, da ordinare: consigliati, prezzo, più vicini.
// Sta al posto della cartina (la barra in basso resta); si torna alla cartina col bottone "Mappa" in basso.
// Tocchi un posto e si apre la sua pagina, sopra l'elenco.
import { useState } from "react";
import { disegnoDi, type Posto } from "../lib/posti";
import Icona from "./Icona";
import "./PaginaPosto.css";

type Props = {
  titolo: string;
  posti: Posto[];
  centro: { lat: number; lng: number } | null;   // da qui si misura "più vicini"
  onApri: (i: number) => void;
};

const ORDINI = ["Consigliati", "Prezzo", "Più vicini"] as const;

// Distanza in metri, alla buona (va bene per qualche km)
const metri = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
  Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) * 111000;

const distanza = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10}\u00a0m` : `${(m / 1000).toFixed(1).replace(".", ",")}\u00a0km`)   // \u00a0: "1,9 km" non va a capo a metà;

export default function ElencoPosti({ titolo, posti, centro, onApri }: Props) {
  const [ordine, setOrdine] = useState<(typeof ORDINI)[number]>("Consigliati");
  const righe = posti.map((p, i) => ({ p, i, m: centro ? metri(p, centro) : null }));
  // "Consigliati" = l'ordine in cui arrivano (Hot Pepper li manda già dal più consigliato). Senza prezzo: in fondo
  if (ordine === "Prezzo") righe.sort((a, b) => (a.p.costo ?? Infinity) - (b.p.costo ?? Infinity));
  if (ordine === "Più vicini") righe.sort((a, b) => (a.m ?? 0) - (b.m ?? 0));
  const conPrezzo = posti.some((p) => p.costo);

  return (
    <div className="elenco">
        <h2>{titolo}</h2>
        <p className="pagina-posto-sotto">{posti.length} posti nella zona della mappa</p>
        <div className="elenco-ordini" role="group" aria-label="Ordina">
          {ORDINI.filter((o) => o !== "Prezzo" || conPrezzo).map((o) => (
            <button key={o} className="elenco-ordine" aria-pressed={ordine === o} onClick={() => setOrdine(o)}>{o}</button>
          ))}
        </div>
        <ul className="elenco-posti">
          {righe.map(({ p, i, m }) => (
            <li key={i}>
              {/* Il prezzo: la fascia di Hot Pepper ("¥2001–3000"), che sta all'inizio di zona */}
              <button className="elenco-posto" onClick={() => onApri(i)}>
                {p.foto ? <img src={p.info?.fotoGrande ?? p.foto} alt="" loading="lazy" /> : <span className="elenco-senza-foto" aria-hidden="true"><Icona nome={disegnoDi(p.tipo)} size={28} /></span>}
                <span className="elenco-testo">
                  <strong>{p.nome}</strong>
                  <span>{[p.tipo, p.zona?.match(/^¥[\d–]+/)?.[0], m !== null ? distanza(m) : null].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {posti.some((p) => p.fonte === "hotpepper") && (
          <a className="pagina-posto-credito" href="http://webservice.recruit.co.jp/" target="_blank" rel="noreferrer">
            Powered by ホットペッパー Webサービス
          </a>
        )}
    </div>
  );
}
