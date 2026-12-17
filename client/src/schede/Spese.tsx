// =============================================================
//  SCHEDA SPESE: il totale in cima, chi deve a chi (valuta per valuta),
//  i grafici e la lista. Le cifre si vedono nella valuta "Vedi in".
// =============================================================
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { PersonaSpese, Rimborso, Spesa, SpeseViaggio, Trip } from "../lib/types";
import { carica, useFallisce, elimina, invia } from "../lib/api";
import { chiSono } from "../lib/firebase";
import { elencoGiorni, giornoBreve, oggi } from "../lib/date";
import { VALUTE } from "../lib/valute";
import { CATEGORIE, chiDeveAChi, converti, inTutto, inVista, perCategoria, perGiorno, saldi, soldi, type Debito } from "../lib/spese";
import Avatar from "../components/Avatar";
import Icona from "../components/Icona";
import { Apre } from "../components/Scende";
import "./Spese.css";
import { conferma } from "../lib/avvisi";
import Sagome from "../components/Sagome";

const categoria = (id: string) => CATEGORIE.find((c) => c.id === id) ?? CATEGORIE[5];

function Spese() {
  const trip = useViaggio();
  const [dati, setDati] = useState<SpeseViaggio | null>(null);
  const [vista, setVista] = useState(() => localStorage.getItem(`vista-${trip.id}`) ?? "EUR");
  const fallisce = useFallisce();

  const ricarica = () => carica(`/api/trips/${trip.id}/spese`).then(setDati);
  useEffect(() => {
    carica(`/api/trips/${trip.id}/spese`).then(setDati).catch(fallisce);
  }, [trip.id, trip.cambiato, fallisce]);   // cambiato: qualcuno ha modificato il viaggio → dati freschi (TripDetailPage)

  function cambiaVista(v: string) {
    setVista(v);
    localStorage.setItem(`vista-${trip.id}`, v);
  }

  if (!dati) return <Sagome righe={4} />;
  if ("error" in dati) return <p className="caricamento">{String(dati.error)}</p>;

  const io = chiSono()?.uid ?? "";
  const persona = (uid: string) => dati.persone.find((p) => p.uid === uid);
  const nome = (uid: string) => (uid === io ? "Tu" : persona(uid)?.name ?? "?");
  const bilancio = saldi(dati.spese, dati.rimborsi);
  const debiti = chiDeveAChi(bilancio);
  const nelViaggio = dati.persone.filter((p) => p.nel_viaggio).length;

  return (
    <>
      <Testa {...{ trip, dati, vista, cambiaVista, io, nelViaggio }} bilancio={bilancio} />
      {/* Subito sotto lo scontrino, grande e colorato: la cosa che si fa più spesso */}
      <Link to="nuova" className="spese-aggiungi">
        <Icona nome="piu" size={22} />
        Aggiungi una spesa
      </Link>
      {/* Sul computer (da 1200 px) debiti e grafici nel pannello di destra; sul telefono display: contents */}
      <aside className="pannello-destra">
      {nelViaggio > 1 && <Debiti {...{ debiti, nome, persona, io, trip, dati, ricarica }} />}
      {dati.spese.length > 0 && (
        <>
          <section className="sezione">
            <div className="sezione-testa"><h2>Per categoria</h2></div>
            <GraficoCategorie spese={dati.spese} vista={vista} cambi={dati.cambi} />
          </section>
          <section className="sezione">
            <div className="sezione-testa"><h2>Giorno per giorno</h2></div>
            <GraficoGiorni spese={dati.spese} vista={vista} cambi={dati.cambi} trip={trip} />
          </section>
        </>
      )}
      </aside>
      <Lista {...{ dati, vista, nome, persona, io, ricarica }} />
    </>
  );
}

/* ---------------------------------------------------------------- il blocco nero in cima */

// "A testa ........ 42 €"
function RigaScontrino({ nome, valore }: { nome: string; valore: string }) {
  return (
    <p className="st-riga">
      <span>{nome}</span>
      <span className="st-puntini" aria-hidden="true" />
      <span>{valore}</span>
    </p>
  );
}

// EUR → "€", JPY → "¥" (quello che si vede accanto ai prezzi)
const simbolo = (codice: string) =>
  new Intl.NumberFormat("it-IT", { style: "currency", currency: codice, currencyDisplay: "narrowSymbol" })
    .formatToParts(0).find((p) => p.type === "currency")?.value ?? codice;

function Testa({ trip, dati, vista, cambiaVista, io, nelViaggio, bilancio }: {
  trip: Trip; dati: SpeseViaggio; vista: string; cambiaVista: (v: string) => void; io: string; nelViaggio: number; bilancio: ReturnType<typeof saldi>;
}) {
  const totale = dati.spese.reduce((t, s) => t + inVista(s, vista, dati.cambi), 0);
  const giorni = elencoGiorni(trip.start, trip.end).length;
  // il mio saldo, valuta per valuta (senza i resti sotto il centesimo)
  const mio = [...bilancio]
    .map(([valuta, m]) => ({ valuta, x: m.get(io) ?? 0 }))
    .filter(({ valuta, x }) => Math.abs(x) >= 0.5 / 10 ** (VALUTE.find((v) => v.codice === valuta)?.decimali ?? 2));
  const somma = mio.length === 1 ? mio[0].x : inTutto(mio, vista, dati.cambi);

  return (
    // Fatto come uno scontrino: intestazione, totale, righe a puntini, bordo a zigzag (Spese.css)
    <section className="st">
      <div className="st-sopra">
        <p className="st-etichetta">Scontrino · {trip.name}</p>
        {/* La pillola mostra solo la valuta scelta; sopra c'è il select vero, invisibile, che apre la lista */}
        <label className="sv-pillola">
          {simbolo(vista)} {VALUTE.find((v) => v.codice === vista)?.nome ?? vista}
          <select value={vista} onChange={(e) => cambiaVista(e.target.value)} aria-label="Valuta degli importi">
            {VALUTE.map((v) => <option key={v.codice} value={v.codice}>{simbolo(v.codice)}  {v.nome}</option>)}
          </select>
        </label>
      </div>
      <p className="st-totale">{soldi(totale, vista, true)}</p>
      {nelViaggio > 1 && <RigaScontrino nome="A testa" valore={soldi(totale / nelViaggio, vista, true)} />}
      <RigaScontrino nome="Al giorno" valore={soldi(totale / giorni, vista, true)} />
      <p className="st-grazie">*** Grazie e buon viaggio ***</p>
      {/* La valuta in cui vedere tutto: simbolo e nome per esteso, non solo il codice */}
      {nelViaggio > 1 && (
        <div className="st-saldo">
          <div className="st-saldo-riga">
            <span>{mio.length === 0 ? "Sei pari" : somma >= 0 ? "Ti devono" : "Devi"}</span>
            {mio.length > 0 && (
              <strong className={somma >= 0 ? "st-saldo-cifra" : "st-saldo-cifra st-saldo-meno"}>
                {mio.length === 1 ? soldi(Math.abs(somma), mio[0].valuta) : `≈ ${soldi(Math.abs(somma), vista, true)}`}
              </strong>
            )}
          </div>
          {mio.length > 1 && (
            <ul className="st-saldo-valute">
              {mio.map((m) => <li key={m.valuta}>{soldi(Math.abs(m.x), m.valuta)} {m.x > 0 ? "da ricevere" : "da dare"}</li>)}
              <li>totale al cambio di oggi</li>
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- chi deve a chi */

function Debiti({ debiti, nome, persona, io, trip, dati, ricarica }: {
  debiti: Debito[]; nome: (uid: string) => string; persona: (uid: string) => PersonaSpese | undefined;
  io: string; trip: Trip; dati: SpeseViaggio; ricarica: () => void;
}) {
  const [aperto, setAperto] = useState<string | null>(null);   // il debito che stai saldando
  const fuori = (uid: string) => persona(uid)?.nel_viaggio === false;
  return (
    <section className="sezione">
      <div className="sezione-testa">
        <h2>Chi deve a chi</h2>
        {debiti.length > 0 && <span className="conteggio a-destra">{debiti.length} {debiti.length === 1 ? "pagamento" : "pagamenti"}</span>}
      </div>
      {debiti.length === 0 ? (
        <p className="nota">Siete pari. Nessuno deve niente a nessuno.</p>
      ) : (
        <ul className="debiti">
          {debiti.map((d) => {
            const chiave = `${d.da}-${d.a}-${d.valuta}`;
            return (
              <li key={chiave}>
                <div className={d.da === io || d.a === io ? "debito debito-tuo" : "debito"}>
                  <Avatar nome={persona(d.da)?.name ?? "?"} size={32} foto={persona(d.da)?.foto ?? null} />
                  <span className="debito-nomi">
                    <span className="debito-chi">{nome(d.da)} <span className="debito-freccia">→</span> {nome(d.a)}</span>
                    {(fuori(d.da) || fuori(d.a)) && <span className="debito-fuori">{nome(fuori(d.da) ? d.da : d.a)} non è più nel viaggio</span>}
                  </span>
                  <span className="debito-cifra">{soldi(d.importo, d.valuta)}</span>
                  {aperto !== chiave && <button className="salda" onClick={() => setAperto(chiave)}>Salda</button>}
                </div>
                <Apre aperta={aperto === chiave}>
                  <Salda debito={d} nome={nome} trip={trip} cambi={dati.cambi.oggi}
                    chiudi={() => setAperto(null)} fatto={() => { setAperto(null); ricarica(); }} />
                </Apre>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// Salda: quanto e in che valuta paghi. In un'altra valuta si converte al cambio di oggi,
// ma il pagamento si salva nella valuta del debito, così lo chiude
function Salda({ debito, nome, trip, cambi, chiudi, fatto }: {
  debito: Debito; nome: (uid: string) => string; trip: Trip; cambi: Record<string, number> | undefined; chiudi: () => void; fatto: () => void;
}) {
  const [valuta, setValuta] = useState(debito.valuta);
  const [quanto, setQuanto] = useState(String(debito.importo).replace(".", ","));
  const cifra = Number(quanto.replace(",", ".")) || 0;
  const nelDebito = converti(cifra, valuta, debito.valuta, cambi);
  const decimali = VALUTE.find((v) => v.codice === debito.valuta)?.decimali ?? 2;
  const importo = Math.round(nelDebito * 10 ** decimali) / 10 ** decimali;

  function cambiaValuta(v: string) {
    setValuta(v);
    const x = converti(debito.importo, debito.valuta, v, cambi);
    const d = VALUTE.find((c) => c.codice === v)?.decimali ?? 2;
    setQuanto(Number.isFinite(x) ? String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",") : "");
  }

  async function conferma(e: React.FormEvent) {
    e.preventDefault();
    if (!(importo > 0)) return;
    const ok = await invia(`/api/trips/${trip.id}/rimborsi`, "POST", { da: debito.da, a: debito.a, importo, valuta: debito.valuta, data: oggi() });
    if (ok) fatto();
  }

  return (
    <form className="salda-modulo" onSubmit={conferma}>
      <p>{nome(debito.da) === "Tu" ? "Hai dato" : `${nome(debito.da)} ha dato`} a {nome(debito.a) === "Tu" ? "te" : nome(debito.a)}:</p>
      <div className="salda-riga">
        <input inputMode="decimal" value={quanto} onChange={(e) => setQuanto(e.target.value)} aria-label="Quanto" />
        <select value={valuta} onChange={(e) => cambiaValuta(e.target.value)} aria-label="In che valuta">
          {VALUTE.map((v) => <option key={v.codice} value={v.codice} disabled={v.codice !== debito.valuta && !cambi?.[v.codice]}>{v.codice}</option>)}
        </select>
      </div>
      {valuta !== debito.valuta && Number.isFinite(importo) && <p className="nota">= {soldi(importo, debito.valuta)} al cambio di oggi</p>}
      <div className="salda-riga">
        <button type="submit" className="salda" disabled={!(importo > 0)}>Segna come pagato</button>
        <button type="button" className="salda-annulla" onClick={chiudi}>Annulla</button>
      </div>
    </form>
  );
}

/* ---------------------------------------------------------------- i grafici */

function GraficoCategorie({ spese, vista, cambi }: { spese: Spesa[]; vista: string; cambi: SpeseViaggio["cambi"] }) {
  const righe = perCategoria(spese, vista, cambi);
  const totale = righe.reduce((t, r) => t + r.x, 0);
  const max = righe[0]?.x || 1;
  return (
    <ul className="gc">
      {righe.map((r, i) => (
        <li key={r.categoria} className="gc-riga">
          <span className="gc-icona"><Icona nome={categoria(r.categoria).icona} size={18} /></span>
          <span className="gc-nome">{categoria(r.categoria).nome}</span>
          <span className="gc-cifra">{soldi(r.x, vista, true)}</span>
          <span className="gc-perc">{r.x / totale < 0.01 ? "<1" : Math.round((r.x / totale) * 100)}%</span>
          <span className="gc-barra"><span className={i === 0 ? "gc-pieno gc-primo" : "gc-pieno"} style={{ width: `${(r.x / max) * 100}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}

function GraficoGiorni({ spese, vista, cambi, trip }: { spese: Spesa[]; vista: string; cambi: SpeseViaggio["cambi"]; trip: Trip }) {
  const { colonne, prima, dopo } = perGiorno(spese, vista, cambi, elencoGiorni(trip.start, trip.end));
  const max = Math.max(...colonne.map((c) => c.x), 1);
  const top = colonne.reduce((a, b) => (b.x > a.x ? b : a));
  return (
    <div className="gg">
      <div className="gg-colonne" role="img" aria-label="Spese giorno per giorno">
        {colonne.map((c) => (
          <div key={c.g} className="gg-col">
            <span className="gg-cifra">{c === top && c.x > 0 ? soldi(c.x, vista, true) : ""}</span>
            <span className={c === top && c.x > 0 ? "gg-barra gg-top" : "gg-barra"} style={{ height: `${Math.max((c.x / max) * 100, c.x ? 3 : 0)}%` }} />
            <span className="gg-giorno">{Number(c.g.slice(8))}</span>
          </div>
        ))}
      </div>
      {prima > 0 && <p className="gg-prima">Prima di partire: <strong>{soldi(prima, vista, true)}</strong></p>}
      {dopo > 0 && <p className="gg-prima">Dopo il ritorno: <strong>{soldi(dopo, vista, true)}</strong></p>}
    </div>
  );
}

/* ---------------------------------------------------------------- la lista */

type Riga = { tipo: "spesa"; s: Spesa } | { tipo: "rimborso"; r: Rimborso };

function Lista({ dati, vista, nome, persona, io, ricarica }: {
  dati: SpeseViaggio; vista: string; nome: (uid: string) => string; persona: (uid: string) => PersonaSpese | undefined; io: string; ricarica: () => void;
}) {
  const [tutte, setTutte] = useState(false);
  // spese e pagamenti insieme, dal più recente
  const righe: Riga[] = [
    ...dati.spese.map((s) => ({ tipo: "spesa" as const, s })),
    ...dati.rimborsi.map((r) => ({ tipo: "rimborso" as const, r })),
  ].sort((a, b) => (a.tipo === "spesa" ? a.s.data : a.r.data) < (b.tipo === "spesa" ? b.s.data : b.r.data) ? 1 : -1);
  const mostrate = tutte ? righe : righe.slice(0, 6);
  const tra = (uid: string) => (uid === io ? "te" : nome(uid));

  async function annulla(r: Rimborso) {
    if (!(await conferma(`Annullare il pagamento di ${soldi(r.importo, r.valuta)} da ${nome(r.da)} a ${tra(r.a)}?`, "Annulla il pagamento", "Lascia com'è"))) return;
    if (await elimina(`/api/rimborsi/${r.id}`, "Non sono riuscito ad annullarlo. Riprova.")) ricarica();
  }

  return (
    <section className="sezione sl">
      <div className="sezione-testa">
        <h2>Spese</h2>
        <span className="conteggio">{dati.spese.length}</span>
        <Link to="nuova" className="aggiungi"><Icona nome="piu" size={18} />Aggiungi</Link>
      </div>
      {righe.length === 0 && <p className="nota">Nessuna spesa ancora. Aggiungi la prima: un volo, una cena, un biglietto.</p>}
      <ul>
        {mostrate.map((x) => {
          if (x.tipo === "rimborso") {
            const r = x.r;
            return (
              <li key={`r${r.id}`} className="sl-riga">
                <span className="sl-icona"><Icona nome="fatto" size={20} /></span>
                <span className="sl-testo">
                  <span className="sl-titolo">{nome(r.da)} {r.da === io ? "hai" : "ha"} dato {soldi(r.importo, r.valuta)} a {tra(r.a)}</span>
                  <span className="sl-chi">{giornoBreve(r.data)} · pagamento</span>
                </span>
                <button className="sl-annulla" onClick={() => annulla(r)}>Annulla</button>
              </li>
            );
          }
          const s = x.s;
          const mia = s.quote.find((q) => q.uid === io)?.importo ?? 0;
          const pagata = s.pagatori.filter((p) => p.uid === io).reduce((t, p) => t + p.importo, 0);
          const netto = inVista({ ...s, importo: pagata - mia }, vista, dati.cambi);
          const zero = Math.abs(pagata - mia) < 0.5 / 10 ** (VALUTE.find((v) => v.codice === s.valuta)?.decimali ?? 2);
          const fuori = [...s.pagatori, ...s.quote].some((p) => persona(p.uid)?.nel_viaggio === false);
          return (
            <li key={s.id}>
              <Link to={String(s.id)} className="sl-riga">
                <span className="sl-icona"><Icona nome={categoria(s.categoria).icona} size={20} /></span>
                <span className="sl-testo">
                  <span className="sl-titolo">{s.titolo}</span>
                  <span className="sl-chi">
                    {giornoBreve(s.data)} · <span className="sl-intero">{s.pagatori.map((p) => (p.uid === io ? "hai pagato tu" : `ha pagato ${nome(p.uid)}`)).join(", ")}</span>
                  </span>
                  {(s.divisione !== "uguale" || s.quote.length < dati.persone.filter((p) => p.nel_viaggio).length) && <span className="sl-chi">{divisione(s, nome, tra)}</span>}
                  {fuori && <span className="sl-chi">c'è chi non è più nel viaggio</span>}
                </span>
                <span className="sl-cifre">
                  <span className="sl-cifra">{soldi(inVista(s, vista, dati.cambi), vista)}</span>
                  {s.valuta !== vista && <span className="sl-originale">{soldi(s.importo, s.valuta)}</span>}
                  {!zero && <span className={netto > 0 ? "sl-tua sl-tua-piu" : "sl-tua"}>{netto > 0 ? "ti devono " : "tua parte "}{soldi(Math.abs(netto), vista)}</span>}
                  {zero && mia === 0 && <span className="sl-tua">non ti riguarda</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {righe.length > 6 && (
        <button className="sl-tutte" onClick={() => setTutte(!tutte)}>
          {tutte ? "Mostra meno" : `Vedi tutto (${righe.length})`}
        </button>
      )}
    </section>
  );
}

function divisione(s: Spesa, nome: (uid: string) => string, tra: (uid: string) => string) {
  if (s.divisione === "percentuali") return s.quote.map((q) => `${nome(q.uid)} ${q.valore}%`).join(", ");
  if (s.divisione === "importi") return "importi diversi";
  if (s.divisione === "quote") return s.quote.map((q) => `${nome(q.uid)} ${q.valore} ${q.valore === 1 ? "parte" : "parti"}`).join(", ");
  const nomi = s.quote.map((q) => tra(q.uid));   // "tra te e Marco"
  return nomi.length === 1 ? `solo ${nomi[0]}` : `tra ${nomi.slice(0, -1).join(", ")} e ${nomi.at(-1)}`;
}

export default Spese;
