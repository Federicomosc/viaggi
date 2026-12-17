// =============================================================
//  MODULO DI UNA SPESA: nuova (spese/nuova) o da modificare (spese/12).
//  Importo e valuta, cosa, chi ha pagato, come si divide.
// =============================================================
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { useViaggio } from "../lib/viaggio";
import type { CategoriaSpesa, Divisione, PersonaSpese, Spesa, SpeseViaggio } from "../lib/types";
import { carica, useFallisce, elimina, invia } from "../lib/api";
import { chiSono } from "../lib/firebase";
import { oggi } from "../lib/date";
import { VALUTE, decimali } from "../lib/valute";
import { CATEGORIE, converti, partiDi, soldi } from "../lib/spese";
import Avatar from "../components/Avatar";
import Icona from "../components/Icona";
import "./ModuloSpesa.css";
import { conferma } from "../lib/avvisi";
import Sagome from "../components/Sagome";

const MODI: { id: Divisione; nome: string }[] = [
  { id: "uguale", nome: "Uguale" },
  { id: "importi", nome: "Importi" },
  { id: "percentuali", nome: "%" },
  { id: "quote", nome: "Quote" },
];

// "1.234,50" o "1234.5" → 1234.5
function numero(x: string) {
  const t = x.replace(/\s/g, "");
  return Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t) || 0;
}
const testo = (x: number) => String(x).replace(".", ",");

function ModuloSpesa() {
  const trip = useViaggio();
  const { spesaId } = useParams();
  const navigate = useNavigate();
  const io = chiSono()?.uid ?? "";
  // Aperto dalla Home ("Aggiungi" → Spesa): finito o annullato, torni alla Home
  const location = useLocation();
  const indietro = () => (location.state?.da === "home" ? navigate(-1) : navigate("../spese"));

  const [dati, setDati] = useState<SpeseViaggio | null>(null);
  const [persone, setPersone] = useState<PersonaSpese[]>([]);

  const [importo, setImporto] = useState("");
  const [valuta, setValuta] = useState("EUR");
  const [titolo, setTitolo] = useState("");
  const [categoria, setCategoria] = useState<CategoriaSpesa>("cibo");
  const [data, setData] = useState(() => (oggi() >= trip.start && oggi() <= trip.end ? oggi() : trip.start));

  const [piuPagatori, setPiuPagatori] = useState(false);
  const [pagatore, setPagatore] = useState(io);
  const [pagati, setPagati] = useState<Record<string, string>>({});

  const [modo, setModo] = useState<Divisione>("uguale");
  const [dentro, setDentro] = useState<Record<string, boolean>>({});
  const [valori, setValori] = useState<Record<string, string>>({});
  const [parti, setParti] = useState<Record<string, number>>({});
  const [salvo, setSalvo] = useState(false);
  const fallisce = useFallisce();

  useEffect(() => {
    carica(`/api/trips/${trip.id}/spese`).then((d: SpeseViaggio) => {
      if (!d.spese) return;
      setDati(d);
      const s: Spesa | undefined = d.spese.find((x) => String(x.id) === spesaId);
      // chi è nel viaggio, più chi è già in questa spesa (anche se ne è uscito)
      const lista = d.persone.filter((p) => p.nel_viaggio || s?.pagatori.some((x) => x.uid === p.uid) || s?.quote.some((x) => x.uid === p.uid));
      setPersone(lista);
      setDentro(Object.fromEntries(lista.filter((p) => p.nel_viaggio).map((p) => [p.uid, true])));
      setParti(Object.fromEntries(lista.filter((p) => p.nel_viaggio).map((p) => [p.uid, 1])));
      if (!s) {
        if (d.spese[0]) setValuta(d.spese[0].valuta);   // la valuta dell'ultima spesa
        return;
      }
      setImporto(testo(s.importo));
      setValuta(s.valuta);
      setTitolo(s.titolo);
      setCategoria(s.categoria);
      setData(s.data);
      if (s.pagatori.length === 1) setPagatore(s.pagatori[0].uid);
      else {
        setPiuPagatori(true);
        setPagati(Object.fromEntries(s.pagatori.map((p) => [p.uid, testo(p.importo)])));
      }
      setModo(s.divisione);
      setDentro(Object.fromEntries(lista.map((p) => [p.uid, s.quote.some((q) => q.uid === p.uid)])));
      setParti(Object.fromEntries(lista.map((p) => [p.uid, s.quote.find((q) => q.uid === p.uid)?.valore ?? 0])));
      setValori(Object.fromEntries(s.quote.map((q) => [q.uid, testo(q.valore)])));
    }).catch(fallisce);
  }, [trip.id, spesaId, fallisce]);

  if (!dati) return <Sagome righe={3} />;
  if (spesaId && !dati.spese.some((s) => String(s.id) === spesaId)) {
    return (
      <p className="caricamento">Spesa non trovata. <Link to="../spese">Torna alle spese</Link></p>
    );
  }

  const totale = numero(importo);
  const nome = (p: PersonaSpese) => (p.uid === io ? "Tu" : p.name);
  const simbolo = soldi(0, valuta).replace(/[\d\s,.]/g, "");

  // Le quote come le salva il server
  const quote =
    modo === "uguale" ? persone.filter((p) => dentro[p.uid]).map((p) => ({ uid: p.uid, valore: 1 }))
    : modo === "quote" ? persone.filter((p) => parti[p.uid] > 0).map((p) => ({ uid: p.uid, valore: parti[p.uid] }))
    : persone.filter((p) => numero(valori[p.uid] ?? "") > 0).map((p) => ({ uid: p.uid, valore: numero(valori[p.uid]) }));
  const pesiGiusti = modo !== "percentuali" || Math.abs(quote.reduce((t, q) => t + q.valore, 0) - 100) <= 0.001;   // con le % sbagliate le cifre ingannerebbero
  const perPersona = new Map(totale > 0 && quote.length && pesiGiusti ? partiDi(totale, valuta, modo, quote).map((x) => [x.uid, x.importo]) : []);

  // Cosa non torna, in parole (sotto mezzo centesimo è uguale, come sul server)
  const mezza = 0.5 / 10 ** decimali(valuta);
  const sommaPagati = persone.reduce((t, p) => t + numero(pagati[p.uid] ?? ""), 0);
  const sommaValori = quote.reduce((t, q) => t + q.valore, 0);
  let problema = "";
  if (!totale) problema = "Scrivi quanto hai speso";
  else if (piuPagatori && Math.abs(sommaPagati - totale) >= mezza)
    problema = sommaPagati < totale ? `Chi ha pagato: mancano ${soldi(totale - sommaPagati, valuta)}` : `Chi ha pagato: ${soldi(sommaPagati - totale, valuta)} di troppo`;
  else if (quote.length === 0) problema = modo === "importi" || modo === "percentuali" ? "Scrivi quanto spetta a ognuno" : "Scegli almeno una persona";
  else if (modo === "importi" && Math.abs(sommaValori - totale) >= mezza)
    problema = sommaValori < totale ? `Restano ${soldi(totale - sommaValori, valuta)} da dividere` : `${soldi(sommaValori - totale, valuta)} di troppo`;
  else if (modo === "percentuali" && Math.abs(sommaValori - 100) > 0.001) problema = `Le percentuali fanno ${testo(Math.round(sommaValori * 100) / 100)}%, devono fare 100%`;

  async function salva(e: React.FormEvent) {
    e.preventDefault();
    if (problema || salvo) return;
    const pagatori = piuPagatori
      ? persone.filter((p) => numero(pagati[p.uid] ?? "") > 0).map((p) => ({ uid: p.uid, importo: numero(pagati[p.uid]) }))
      : [{ uid: pagatore, importo: totale }];
    const corpo = { titolo, categoria, data, importo: totale, valuta, divisione: modo, pagatori, quote };
    setSalvo(true);
    const ok = spesaId ? await invia(`/api/spese/${spesaId}`, "PUT", corpo) : await invia(`/api/trips/${trip.id}/spese`, "POST", corpo);
    setSalvo(false);
    if (ok) indietro();
  }

  async function cancella() {
    if (!(await conferma(`Eliminare "${titolo || "questa spesa"}"? I conti di tutti cambiano.`))) return;
    if (await elimina(`/api/spese/${spesaId}`)) indietro();
  }

  // Un'idea di quanto fa nella valuta "Vedi in", col cambio più vicino che abbiamo
  const vista = localStorage.getItem(`vista-${trip.id}`) ?? "EUR";
  const stima = converti(totale, valuta, vista, dati.cambi[data] ?? dati.cambi.oggi);

  return (
    <form className="ns" onSubmit={salva}>
      <div className="ns-barra">
        {location.state?.da === "home"
          ? <button type="button" className="ns-indietro" onClick={indietro}><Icona nome="indietro" size={20} />Home</button>
          : <Link to="../spese" className="ns-indietro"><Icona nome="indietro" size={20} />Spese</Link>}
        <h2>{spesaId ? "Modifica spesa" : "Nuova spesa"}</h2>
      </div>

      {/* ---------- Quanto ---------- */}
      <section className="sezione ns-quanto">
        <div className="ns-importo">
          <select value={valuta} onChange={(e) => setValuta(e.target.value)} aria-label="Valuta">
            {VALUTE.map((v) => <option key={v.codice} value={v.codice}>{v.codice}</option>)}
          </select>
          <input inputMode="decimal" placeholder="0" value={importo} onChange={(e) => setImporto(e.target.value)} aria-label="Importo" autoFocus={!spesaId} />
        </div>
        {totale > 0 && valuta !== vista && Number.isFinite(stima) && <p className="ns-cambio">≈ {soldi(stima, vista)}</p>}
        <input className="ns-titolo" placeholder="Cosa? Es. Cena a Shibuya" value={titolo} onChange={(e) => setTitolo(e.target.value)} aria-label="Cosa" />
        <div className="ns-chips" role="group" aria-label="Categoria">
          {CATEGORIE.map((c) => (
            <button key={c.id} type="button" className="ns-chip" aria-pressed={categoria === c.id} onClick={() => setCategoria(c.id)}>
              <Icona nome={c.icona} size={16} />{c.nome}
            </button>
          ))}
        </div>
        <label className="ns-data">
          <Icona nome="calendario" size={18} />
          <input type="date" value={data} onChange={(e) => setData(e.target.value)} aria-label="Giorno" required />
        </label>
      </section>

      {/* ---------- Chi ha pagato ---------- */}
      <section className="sezione">
        <div className="sezione-testa">
          <h2>Chi ha pagato</h2>
          {persone.length > 1 && (
            <button type="button" className="aggiungi" onClick={() => setPiuPagatori(!piuPagatori)}>
              {piuPagatori ? "Una persona" : "Più persone"}
            </button>
          )}
        </div>
        {!piuPagatori ? (
          <div className="ns-chips" role="group" aria-label="Chi ha pagato">
            {persone.map((p) => (
              <button key={p.uid} type="button" className="ns-chip ns-chip-persona" aria-pressed={pagatore === p.uid} onClick={() => setPagatore(p.uid)}>
                <Avatar nome={p.name} size={22} foto={p.foto} />{nome(p)}
              </button>
            ))}
          </div>
        ) : (
          <ul className="ns-persone">
            {persone.map((p) => (
              <li key={p.uid} className="ns-persona">
                <Avatar nome={p.name} size={32} foto={p.foto} />
                <span className="ns-persona-nome">{nome(p)}</span>
                <span className="ns-campo">
                  <input inputMode="decimal" placeholder="0" value={pagati[p.uid] ?? ""} onChange={(e) => setPagati({ ...pagati, [p.uid]: e.target.value })} aria-label={`Quanto ha pagato ${p.name}`} />
                  <span>{simbolo}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------- Come si divide ---------- */}
      <section className="sezione">
        <div className="sezione-testa"><h2>Come si divide</h2></div>
        <div className="ns-modi" role="radiogroup" aria-label="Come si divide">
          {MODI.map((x) => (
            <button key={x.id} type="button" role="radio" aria-checked={modo === x.id} onClick={() => setModo(x.id)}>{x.nome}</button>
          ))}
        </div>
        <ul className="ns-persone">
          {persone.map((p) => {
            const quanto = perPersona.get(p.uid) ?? 0;
            return (
              <li key={p.uid} className={modo === "uguale" && !dentro[p.uid] ? "ns-persona ns-fuori" : "ns-persona"}>
                {modo === "uguale" && (
                  <button type="button" className="ns-spunta" role="checkbox" aria-checked={Boolean(dentro[p.uid])} aria-label={`${p.name} c'entra`} onClick={() => setDentro({ ...dentro, [p.uid]: !dentro[p.uid] })}>
                    {dentro[p.uid] && <Icona nome="fatto" size={16} />}
                  </button>
                )}
                <Avatar nome={p.name} size={32} foto={p.foto} />
                <span className="ns-persona-nome">{nome(p)}{!p.nel_viaggio && <small> · non è più nel viaggio</small>}</span>
                {(modo === "importi" || modo === "percentuali") && (
                  <span className="ns-campo">
                    <input inputMode="decimal" placeholder="0" value={valori[p.uid] ?? ""} onChange={(e) => setValori({ ...valori, [p.uid]: e.target.value })} aria-label={`Parte di ${p.name}`} />
                    <span>{modo === "percentuali" ? "%" : simbolo}</span>
                  </span>
                )}
                {modo === "quote" && (
                  <span className="ns-passi">
                    <button type="button" aria-label="Una parte in meno" onClick={() => setParti({ ...parti, [p.uid]: Math.max(0, (parti[p.uid] ?? 0) - 1) })}>−</button>
                    <span>{parti[p.uid] ?? 0}</span>
                    <button type="button" aria-label="Una parte in più" onClick={() => setParti({ ...parti, [p.uid]: (parti[p.uid] ?? 0) + 1 })}><Icona nome="piu" size={16} /></button>
                  </span>
                )}
                {modo !== "importi" && <span className="ns-quanto-va">{quanto ? soldi(quanto, valuta) : "—"}</span>}
              </li>
            );
          })}
        </ul>
        <p className={problema ? "ns-stato ns-stato-no" : "ns-stato"}>
          {problema || <><Icona nome="fatto" size={16} /> I conti tornano</>}
        </p>
      </section>

      <div className="sezione ns-salva">
        <button type="submit" disabled={Boolean(problema) || salvo}>{spesaId ? "Salva le modifiche" : "Salva la spesa"}</button>
        {spesaId && <button type="button" className="ns-elimina" onClick={cancella}>Elimina la spesa</button>}
      </div>
    </form>
  );
}

export default ModuloSpesa;
