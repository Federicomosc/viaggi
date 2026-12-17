// Mentre i dati arrivano: sagome grigie della forma delle righe vere, che pulsano piano (come Instagram o l'App Store).
// Al posto di una lista vuota, che sembrerebbe "non hai niente", o di "Caricamento...".
// righe: quante righe finte. Quando arrivano i dati, le sezioni vere compaiono sfumando (.sezione in index.css).
import "./Sagome.css";

export default function Sagome({ righe = 3 }: { righe?: number }) {
  return (
    <section className="sezione sagome" aria-busy="true" aria-label="Caricamento">
      <span className="sagoma sagoma-titolo" />
      {Array.from({ length: righe }, (_, i) => (
        <div className="sagoma-riga" key={i}>
          <span className="sagoma sagoma-quadro" />
          <span className="sagoma-testi">
            <span className="sagoma" />
            <span className="sagoma corta" />
          </span>
        </div>
      ))}
    </section>
  );
}
