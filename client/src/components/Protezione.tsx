// Il paracadute: se una parte dell'app si rompe, o i suoi dati non arrivano (vedi useFallisce in lib/api.ts),
// al suo posto compare un riquadro con un bottone, invece della pagina nera. Il resto (testata, barra in basso) resta.
import { Component, type ReactNode } from "react";
import "./Protezione.css";

// percorso: cambiando pagina, il riquadro sparisce. pagina: prende tutta la pagina (lascia lo spazio della tacca dell'iPhone)
type Props = { children: ReactNode; percorso?: string; pagina?: boolean };
type Stato = { errore: unknown; percorso?: string };

export default class Protezione extends Component<Props, Stato> {
  state: Stato = { errore: null, percorso: this.props.percorso };

  static getDerivedStateFromError(errore: unknown) {
    return { errore };
  }

  static getDerivedStateFromProps(p: Props, s: Stato) {
    return p.percorso !== s.percorso ? { errore: null, percorso: p.percorso } : null;
  }

  render() {
    const { errore } = this.state;
    if (!errore) return this.props.children;
    // Niente rete (o il server irraggiungibile): riprovare ha senso. Altrimenti è un pezzo rotto: si ricarica l'app
    const rete = errore instanceof Error && /fetch|load failed|network/i.test(errore.message);
    return (
      <div className={this.props.pagina ? "protezione pagina" : "protezione"} role="alert">
        <p className="protezione-titolo">{rete ? "Non riesco a caricare questa pagina" : "Qualcosa non è andato"}</p>
        <p className="protezione-sotto">{rete ? "Controlla la connessione e riprova." : "Ricarica l'app: se succede ancora, riprova più tardi."}</p>
        <button className="protezione-bottone" onClick={() => (rete ? this.setState({ errore: null }) : location.reload())}>
          {rete ? "Riprova" : "Ricarica"}
        </button>
      </div>
    );
  }
}
