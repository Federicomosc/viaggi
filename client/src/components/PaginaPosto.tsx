// La pagina completa di un posto trovato sulla mappa: foto grande, nome, e per i locali di Hot Pepper
// orari, giorno di chiusura, come arrivare, indirizzo (da mostrare al tassista) e il link con le altre foto.
// Sta al posto della cartina (intestazione, giorni e barra in basso restano); "‹ Mappa" la chiude e torni dov'eri.
import { disegnoDi, indicazioni, suGoogleMaps, type Posto } from "../lib/posti";
import Icona from "./Icona";
import "./PaginaPosto.css";

type Props = {
  posto: Posto;
  salvato: boolean;
  onSalva: () => void;
  onChiudi: () => void;
  indietro?: string;   // dove torna il bottone in alto: la mappa, o l'elenco se l'hai aperta da lì
};

export default function PaginaPosto({ posto, salvato, onSalva, onChiudi, indietro = "Mappa" }: Props) {
  const info = posto.info;
  const foto = info?.fotoGrande ?? posto.foto;
  const righe: [string, string | null][] = info
    ? [
        ["Orari", info.orari],
        ["Chiuso", info.chiuso],
        ["Come arrivare", info.arrivare],
        ["Carta di credito", info.carta],
        ["Si può fumare", info.fumo],
        ["Menu in inglese", info.menuInglese],
        ["Indirizzo", info.indirizzo],
      ]
    : [];

  return (
    <div className="pagina-posto" role="dialog" aria-modal="true" aria-label={posto.nome}>
      <button className="pagina-posto-chiudi" onClick={onChiudi}>‹ {indietro}</button>
      {foto ? (
        <img className="pagina-posto-foto" src={foto} alt="" />
      ) : (
        // Senza foto: il disegno del tipo di posto, e dove vederlo davvero
        <a className="pagina-posto-senza-foto" href={suGoogleMaps(posto)} target="_blank" rel="noreferrer">
          <Icona nome={disegnoDi(posto.tipo)} size={40} />
          <span>Vedi foto e recensioni su Google Maps ↗</span>
        </a>
      )}

      <div className="pagina-posto-corpo">
        <h2>{posto.nome}</h2>
        <p className="pagina-posto-sotto">{[posto.tipo, posto.zona].filter(Boolean).join(" · ")}</p>

        <div className="pagina-posto-azioni">
          {salvato
            ? <span className="pagina-posto-azione fatta">★ Nelle idee</span>
            : <button className="pagina-posto-azione principale" onClick={onSalva}>☆ Salva nelle idee</button>}
          <a className="pagina-posto-azione" href={indicazioni(posto)} target="_blank" rel="noreferrer">
            <Icona nome="luogo" size={16} /> Indicazioni
          </a>
        </div>

        {righe.some(([, v]) => v) && (
          <dl className="pagina-posto-info">
            {righe.filter(([, v]) => v).map(([nome, valore]) => (
              <div key={nome}>
                <dt>{nome}</dt>
                <dd>{valore}</dd>
              </div>
            ))}
          </dl>
        )}

        {/* Su Google Maps ci sono foto e recensioni anche dei posti per cui noi non abbiamo niente */}
        {foto && posto.fonte !== "hotpepper" && (
          <a className="pagina-posto-link" href={suGoogleMaps(posto)} target="_blank" rel="noreferrer">
            Altre foto e recensioni su Google Maps ↗
          </a>
        )}
        {info?.link && (
          <a className="pagina-posto-link" href={info.link} target="_blank" rel="noreferrer">
            Altre foto, menu e prenotazione su Hot Pepper ↗
          </a>
        )}
        {posto.fonte === "hotpepper" && (
          <a className="pagina-posto-credito" href="http://webservice.recruit.co.jp/" target="_blank" rel="noreferrer">
            Powered by ホットペッパー Webサービス
          </a>
        )}
      </div>
    </div>
  );
}
