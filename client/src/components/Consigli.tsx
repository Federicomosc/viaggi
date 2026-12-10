// "Da scoprire": posti con la foto intorno a dove sei quel giorno (templi, parchi, musei, vie famose...),
// presi da Wikipedia (lib/posti.ts). Ognuno si salva nelle Idee o si mette subito nel programma.
// Sta nella Panoramica e in fondo a ogni giorno del Programma
import { useEffect, useState } from "react";
import { useOutletContext } from "react-router";
import { carica, invia } from "../lib/api";
import { elencoGiorni } from "../lib/date";
import { centroDelGiorno, giornoVicino, type Punto } from "../lib/mappa";
import { categoriaDa, consigli, type Posto } from "../lib/posti";
import type { Trip } from "../lib/types";
import FoglioProgramma from "./FoglioProgramma";
import "./Consigli.css";

type Props = {
  giorno: string;              // i consigli sono intorno a dove sei questo giorno
  titolo: string;
  onAggiunta?: () => void;     // un consiglio è diventato un'attività: chi mi usa può ricaricare
  viaggio?: Trip;              // dalla Home, che non sta dentro a un viaggio
};

export default function Consigli({ giorno, titolo, onAggiunta, viaggio }: Props) {
  const contesto = useOutletContext<Trip | undefined>();
  const trip = viaggio ?? contesto!;
  const giorni = elencoGiorni(trip.start, trip.end);
  const [punti, setPunti] = useState<Punto[] | null>(null);
  const [posti, setPosti] = useState<Posto[] | null>(null);   // null = li sto cercando
  const [fatti, setFatti] = useState<Record<string, string>>({});   // nome → "★ Nelle idee" o "✓ Nel programma"
  const [aggiungo, setAggiungo] = useState<Posto | null>(null);

  useEffect(() => {
    carica(`/api/trips/${trip.id}/mappa?cerca=0`).then((d: { punti: Punto[] }) => setPunti(d.punti));
  }, [trip.id]);

  const centro = punti && centroDelGiorno(punti, giorno);
  const chiave = centro && `${centro.lat},${centro.lng}`;
  useEffect(() => {
    if (!centro) return;
    let via = false;
    setPosti(null);
    consigli(centro).then((p) => !via && setPosti(p), () => !via && setPosti([]));
    return () => { via = true; };
  }, [chiave]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Senza un posto di riferimento o senza consigli, niente sezione
  if (!centro || !posti?.length) return null;
  // Quelli che hai già (nelle idee o nel programma) non te li consiglio di nuovo
  const gia = new Set(punti!.map((p) => p.titolo));
  const visibili = posti.filter((p) => fatti[p.nome] || !gia.has(p.nome));
  if (!visibili.length) return null;

  async function salva(p: Posto) {
    if (await invia(`/api/trips/${trip.id}/idee`, "POST", p)) setFatti({ ...fatti, [p.nome]: "★ Nelle idee" });
  }

  async function aggiungi(p: Posto, g: string, ora: string) {
    const fatta = await invia(`/api/trips/${trip.id}/activities`, "POST", {
      title: p.nome, place: p.zona ?? "", date: g, time: ora, category: categoriaDa(p.tipo), lat: p.lat, lng: p.lng,
    });
    if (!fatta) return;
    setFatti({ ...fatti, [p.nome]: "✓ Nel programma" });
    setAggiungo(null);
    onAggiunta?.();
  }

  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>{titolo}</h2>
      </div>
      <p className="nota consigli-nota">Intorno a {centro.nome}</p>
      <ul className="consigli">
        {visibili.map((p) => (
          <li key={p.nome} className="consiglio">
            <img src={p.foto!} alt="" loading="lazy" />
            <strong>{p.nome}</strong>
            <span className="consiglio-tipo">{[p.tipo, p.zona].filter(Boolean).join(" · ")}</span>
            <div className="consiglio-bottoni">
              {fatti[p.nome] ? (
                <span className="consiglio-fatto">{fatti[p.nome]}</span>
              ) : (
                <>
                  <button type="button" onClick={() => salva(p)} aria-label={`Salva ${p.nome} nelle idee`}>☆</button>
                  <button type="button" className="principale" onClick={() => setAggiungo(p)}>Aggiungi</button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {aggiungo && (
        <FoglioProgramma
          titolo={aggiungo.nome}
          giorni={giorni}
          consigliato={giornoVicino(punti!, giorni, aggiungo) ?? giorno}
          onAnnulla={() => setAggiungo(null)}
          onAggiungi={(g, ora) => aggiungi(aggiungo, g, ora)}
        />
      )}
    </section>
  );
}
