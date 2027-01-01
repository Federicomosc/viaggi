// =============================================================
//  SINCRO: tiene uguali il viaggio sullo schermo e quello sul server.
//  L'interfaccia cambia il viaggio T e chiama salva(). Qui si confronta T con l'ultima versione
//  che il server conosce e si mandano solo le righe diverse, una alla volta e in ordine:
//  così due persone possono cambiare cose diverse dello stesso viaggio senza cancellarsi a vicenda.
//  Ogni riga fa per sé: se una non va, le altre partono lo stesso.
//    senza rete, o server occupato → resta in attesa e si riprova, sempre più di rado
//    un compagno ha cambiato la stessa cosa → `conflitti`: resta in attesa finché la persona sceglie
//    il server dice di no → `bozze`: la versione scritta resta da parte, da correggere
//  Le attese sopravvivono alla chiusura dell'app (sospesi.ts). I test stanno in sincro.test.ts.
// =============================================================
import { COLLEZIONI, righe, type Riga, type Viaggio } from "./dati.ts";
import { ErroreServer } from "./errore.ts";

export type Chiedi = (url: string, metodo?: string, corpo?: object | Blob, codice?: string) => Promise<unknown>;
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- le cose del viaggio di kippu.js, che è JavaScript */
type Cosa = any;
// campi: li avete cambiati in due modi diversi · eliminata: tu l'hai cambiata, un altro l'ha tolta · elimina: tu l'hai tolta, un altro l'ha cambiata
export type Conflitto = { tipo: "campi" | "eliminata" | "elimina"; riga: Riga; adesso: Riga["corpo"] };
// Una modifica che il server non accetta: `cosa` è com'era scritta nell'interfaccia, per riaprirla nel suo modulo
export type Bozza = { riga: Riga; cosa: Cosa; messaggio: string };
// Tutto quello che serve per riprendere da dove si era rimasti
export type Ripresa = {
  T: Viaggio; noto: [string, string][]; ids: [string, string][];
  trattenute?: [string, { fino: number; cosa: Cosa }][]; forse?: [string, Riga["corpo"][]][];
  conflitti?: [string, Conflitto][]; bozze?: [string, Bozza][]; codici?: [string, string][];
};
export type Avvisi = {
  inAttesa?(): void;       // qualcosa non è partito: si riprova dopo
  finito?(): void;         // fine di un giro, bene o male (anche di quelli partiti da soli)
  cambiato?(): void;       // un conflitto o una bozza in più o in meno
  ricarica?(): void;       // il server ha una versione diversa da quella sullo schermo
  fuori?(): void;          // questo viaggio non è più tuo, o non c'è più
};

// Non è un no: si riprova. Con i primi non parte niente, con gli altri è ferma solo quella riga
const FERMI = [0, 401, 429, 503];
export const temporaneo = (s = 0) => FERMI.includes(s) || s === 408 || s === 425 || s >= 500;
// Campi che hanno senso solo insieme: se due persone ne cambiano due diversi, si chiede
const INSIEME: Record<string, string[]> = {
  trips: ["start", "end"], stops: ["start", "end"], activities: ["date", "time", "end_time"],
  bookings: ["date", "end_date", "depart_time", "arrive_time", "zona_partenza", "zona_arrivo"],
  spese: ["importo", "valuta", "divisione", "pagatori", "quote"],
};
const PRIMA_ATTESA = 5_000, ULTIMA_ATTESA = 300_000;
const chiave = (r: { tabella: string; id: string }) => `${r.tabella}:${r.id}`;
const uguale = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
// Quello che c'è sul server è quello che avevo mandato io? Vuoto è vuoto, ma 0 e «no» sono valori: contro un campo tolto da un altro non tornano
const forma = (v: unknown) => (v == null || v === "" ? null : typeof v === "boolean" ? Number(v) : v);
// Un file messo in un biglietto senza sapere se è arrivato: anche se l'hai già tolto, là può essere rimasto, e visibile a tutti
const forseSpostato = (r: Riga, mandati?: Riga["corpo"][]) => r.tabella === "allegati" && !!mandati?.some((f) => f.biglietto);
const COMUNI = ["stops", "bookings", "activities"];   // le tabelle che stanno nei piani

export class Sincro {
  T: Viaggio;
  private chiedi: Chiedi;
  private avvisi: Avvisi;
  private noto = new Map<string, string>();              // le righe come le conosce il server
  private ids = new Map<string, string>();               // id provvisorio → id del server
  private trattenute = new Map<string, { fino: number; cosa: Cosa }>();   // eliminazioni da mandare solo dopo quest'ora ("Annulla")
  private forse = new Map<string, Riga["corpo"][]>();    // mandate ma senza risposta: il server potrebbe averle salvate
  private codici = new Map<string, string>();            // il codice contro i doppioni di una riga ricreata
  conflitti = new Map<string, Conflitto>();
  bozze = new Map<string, Bozza>();
  private corsa: Promise<void> | null = null;
  private ancora = false;
  private daRicaricare = false;
  private chiusa = false;
  private tentativi = 0;
  fermo: number | null = null;   // perché non parte: 0 = niente rete, se no il numero dell'errore. null = tutto bene
  private sveglia?: ReturnType<typeof setTimeout>;

  constructor(T: Viaggio, chiedi: Chiedi, avvisi: Avvisi = {}, ripresa?: Ripresa) {
    this.T = T;
    this.chiedi = chiedi;
    this.avvisi = avvisi;
    if (!ripresa) {
      this.registra();
      return;
    }
    this.noto = new Map(ripresa.noto);
    this.ids = new Map(ripresa.ids);
    this.trattenute = new Map(ripresa.trattenute);
    this.forse = new Map(ripresa.forse);
    this.conflitti = new Map(ripresa.conflitti);
    this.bozze = new Map(ripresa.bozze);
    this.codici = new Map(ripresa.codici);
  }

  idServer = (tabella: string, id: string) => this.ids.get(`${tabella}:${id}`) ?? id;

  private adesso() {
    return new Map(righe(this.T, this.idServer).map((r) => [chiave(r), r]));
  }

  // Quello che c'è adesso in T è già sul server (appena caricato, o un file appena mandato).
  // Con `sola` vale per una riga sola
  registra(sola?: string) {
    for (const [k, r] of this.adesso()) if (!sola || k === sola) this.noto.set(k, JSON.stringify(r.corpo));
  }

  daMandare() {
    const ora = this.adesso();
    const cambiate = [...ora].filter(([k, r]) => this.cambiata(k, r));
    // anche una riga nuova di cui non si sa se è arrivata: se intanto l'hai tolta, va tolta anche là
    const tolte = [...new Set([...this.noto.keys(), ...[...this.forse.keys()].filter((k) => this.incerta(k))])].filter((k) => !ora.has(k));
    return { cambiate, tolte };
  }
  private cambiata = (k: string, r: Riga) => this.noto.get(k) !== JSON.stringify(r.corpo) || forseSpostato(r, this.forse.get(k));
  private incerta = (k: string) => this.forse.has(k) && !this.noto.has(k);

  // Le modifiche non ancora arrivate. Il segno che dice in quale piano sta una riga non conta: per chi guarda la modifica è una
  get quante() {
    const { cambiate, tolte } = this.daMandare();
    return [...cambiate.map(([k]) => k), ...tolte].filter((k) => !k.startsWith("segni:piano/")).length;
  }
  // Le righe che si perderebbero buttando via tutto adesso, e quelle fra loro che aspettano una scelta della persona
  get soloQui() {
    const { cambiate, tolte } = this.daMandare(), scelte = [...this.conflitti.keys(), ...this.bozze.keys()];
    return { righe: [...new Set([...cambiate.map(([k]) => k), ...tolte, ...scelte])].filter((k) => !k.startsWith("segni:piano/")), scelte };
  }
  get inSospeso() {
    const { cambiate, tolte } = this.daMandare();
    return !!this.corsa || cambiate.length + tolte.length > 0;
  }
  // C'è qualcosa che sta solo su questo telefono: va tenuto anche se si chiude l'app
  get daTenere() {
    return this.inSospeso || this.bozze.size > 0;
  }
  get mandando() {
    return !!this.corsa;
  }
  // Sta mandando, o ha modifiche che partiranno da sole: non è il momento di cambiare quello che c'è sullo schermo
  get inMoto() {
    const { cambiate, tolte } = this.daMandare();
    return !!this.corsa || [...cambiate.map(([k]) => k), ...tolte].some((k) => !this.conflitti.has(k));
  }

  // Una copia, non T: mentre la si scrive sul telefono T può cambiare ancora
  ripresa(): Ripresa {
    const { T, noto, ids, trattenute, forse, conflitti, bozze, codici } = this;
    return structuredClone({ T, noto: [...noto], ids: [...ids], trattenute: [...trattenute], forse: [...forse], conflitti: [...conflitti], bozze: [...bozze], codici: [...codici] });
  }

  // Un'eliminazione che si può ancora annullare. `cosa` serve a rimetterla, anche dopo aver riaperto l'app
  trattieni(k: string, millisecondi: number, cosa: Cosa = this.trattenute.get(k)?.cosa) {
    this.trattenute.set(k, { fino: Date.now() + millisecondi, cosa });
    if (this.sveglia) this.svegliaTrattenute();
  }
  // Chi esce non può più annullare: le eliminazioni partono subito
  nonAspettare() {
    for (const t of this.trattenute.values()) t.fino = 0;
  }
  get annullabili() {
    const ora = this.adesso();
    return [...this.trattenute].filter(([k, t]) => t.fino > Date.now() && !ora.has(k)).map(([k, t]) => ({ chiave: k, ...t }));
  }

  // L'impronta del viaggio con gli id del server: due impronte uguali = sullo schermo non cambierebbe niente
  impronta() {
    const r = righe(this.T, this.idServer).map((q) => [q.tabella, this.idServer(q.tabella, q.id), { ...q.corpo, biglietto: q.corpo.biglietto && this.idServer("bookings", q.corpo.biglietto) }]);
    return JSON.stringify([r.map((q) => JSON.stringify(q)).sort(), this.T.members, this.T.invito, this.T.money.map((m: { rate: number }) => m.rate).sort()]);
  }

  // Spegne tutto: il viaggio è stato ricaricato, o la persona è uscita
  ferma() {
    this.chiusa = true;
    clearTimeout(this.sveglia);
  }

  // Manda le differenze. Se sta già mandando, alla fine rifà il giro
  salva(): Promise<void> {
    clearTimeout(this.sveglia);
    if (this.chiusa) return Promise.resolve();
    if (this.corsa) {
      this.ancora = true;
      return this.corsa;
    }
    this.corsa = this.giro().finally(() => {
      this.corsa = null;
      this.avvisi.finito?.();
      if (this.chiusa || !this.daRicaricare) return;
      this.daRicaricare = false;
      this.avvisi.ricarica?.();
    });
    return this.corsa;
  }

  private async giro() {
    let ferme: boolean, aspetta = 0, perche = 0;
    do {
      this.ancora = false;
      ferme = false;
      // false = questa riga non è arrivata, ma le altre possono partire
      const prova = async (k: string, r: Riga, fai: () => Promise<void>) => {
        if (this.conflitti.has(k)) return false;
        try {
          await fai();
          if (this.bozze.delete(k)) this.avvisi.cambiato?.();
          return true;
        } catch (e) {
          const no = e as ErroreServer;
          if (FERMI.includes(no.stato ?? 0)) throw e;
          if (temporaneo(no.stato)) {
            ferme = true;
            perche = no.stato;
            aspetta = Math.max(aspetta, (no.dopo ?? 0) * 1000);
          }
          else await this.rifiutata(k, r, no);
          return false;
        }
      };
      const manda = (k: string, r: Riga) => prova(k, r, () => this.spedisci(k, r));
      // Un figlio (il file di un biglietto, il piano di una tappa, un promemoria) aspetta che sia nato il padre
      const orfana = (r: Riga) => {
        if (r.tabella === "allegati") {
          const era = JSON.parse(this.noto.get(`allegati:${r.id}`) ?? "{}").biglietto;   // il biglietto tolto si può ancora annullare: i suoi file restano lì con lui
          return this.aspetta(`bookings:${era}`) || !!r.corpo.biglietto && !this.nata("bookings", r.corpo.biglietto);
        }
        return r.tabella === "segni" && [...this.adesso().values()].some((p) => p.tabella !== "segni" && !this.nata(p.tabella, p.id) && r.corpo.chiave.endsWith(p.id));
      };
      try {
        const { cambiate, tolte } = this.daMandare();
        const nuova = (k: string, r: Riga) => !this.noto.has(k) && COMUNI.includes(r.tabella);
        const mandaSegni = async (quali: (k: string) => boolean) => {
          for (const [k, r] of this.daMandare().cambiate) if (r.tabella === "segni" && quali(k) && !orfana(r)) await manda(k, r);
        };
        // Se l'app si chiude a metà, il server non deve restare con le cose di un piano sparse negli altri. Quindi:
        // le date del viaggio, i nomi dei piani, ogni riga nuova col suo piano, gli altri segni, e solo dopo le modifiche.
        // Un viaggio che si accorcia prima si allarga e basta: si accorcia alla fine, quando le sue cose sono già state spostate
        const viaggio = cambiate.find(([, r]) => r.tabella === "trips");
        if (viaggio) {
          const [k, r] = viaggio, noto = JSON.parse(this.noto.get(k) ?? "{}");
          const largo = { ...r, corpo: { ...r.corpo, start: noto.start < r.corpo.start ? noto.start : r.corpo.start, end: noto.end > r.corpo.end ? noto.end : r.corpo.end } };
          if (this.cambiata(k, largo)) await manda(k, largo);
        }
        const nomi = (k: string) => /^segni:piano\/.$/.test(k);
        await mandaSegni(nomi);
        for (const [k, r] of cambiate) if (nuova(k, r)) {
          await manda(k, r);
          await mandaSegni((q) => q === `segni:piano/${r.tabella}${this.idServer(r.tabella, r.id)}`);
        }
        await mandaSegni(() => true);
        for (const [k, r] of cambiate) if (!["segni", "trips"].includes(r.tabella) && this.cambiata(k, r) && !orfana(r)) await manda(k, r);
        const ore = this.adesso();
        for (const k of tolte.sort((a, b) => Number(a.startsWith("segni:")) - Number(b.startsWith("segni:")))) {
          if (!ore.has(k)) await prova(k, this.rigaNota(k), () => this.elimina(k));   // `has`: rimessa con "Annulla" mentre si mandava
        }
        if (viaggio && !this.ancora) {
          const resto = this.daMandare();
          if (resto.cambiate.length + resto.tolte.length === 1 && resto.cambiate[0]?.[0] === viaggio[0]) await manda(...resto.cambiate[0]);
        }
      } catch (e) {
        if (!("stato" in (e as object))) throw e;   // un errore nostro, non del server
        if ((e as ErroreServer).stato === 403) return this.avvisi.fuori?.();
        ferme = true;
        perche = (e as ErroreServer).stato;
        aspetta = ((e as ErroreServer).dopo ?? 0) * 1000;
        break;
      }
    } while (this.ancora);
    // Non riarmare un timer già scaduto per una riga solo locale o in attesa di una scelta.
    // Se il tempo è scaduto DURANTE il giro e la DELETE deve ancora partire, serve un ultimo risveglio.
    const ora = this.adesso();
    for (const [k, t] of this.trattenute) {
      const finita = this.conflitti.has(k) || (!this.noto.has(k) && !this.incerta(k));
      if (ora.has(k) || (finita && t.fino <= Date.now())) this.trattenute.delete(k);
    }
    this.fermo = ferme ? perche : null;
    if (ferme) {
      // sempre più di rado, e non tutti i telefoni nello stesso istante
      const attesa = Math.min(ULTIMA_ATTESA, PRIMA_ATTESA * 2 ** this.tentativi++) * (0.75 + Math.random() / 2);
      this.riprovaTra(Math.max(aspetta, attesa));
      this.avvisi.inAttesa?.();
    } else {
      this.tentativi = 0;
      this.svegliaTrattenute();
    }
  }

  private svegliaTrattenute() {
    const attese = [...this.trattenute.values()].map((t) => t.fino);
    if (attese.length) this.riprovaTra(Math.max(0, Math.min(...attese) - Date.now()));
  }
  private riprovaTra(ms: number) {
    clearTimeout(this.sveglia);
    if (!this.chiusa) this.sveglia = setTimeout(() => void this.salva(), ms);
  }

  // Il server ha già questa riga, con un id suo?
  nata = (tabella: string, id: string) => this.ids.has(`${tabella}:${id}`) || this.noto.has(`${tabella}:${id}`);

  private rigaNota(k: string): Riga {
    const taglio = k.indexOf(":");
    return { tabella: k.slice(0, taglio), id: k.slice(taglio + 1), corpo: JSON.parse(this.noto.get(k) ?? "{}") };
  }

  // Un no che riguarda una riga sola
  private async rifiutata(k: string, r: Riga, e: ErroreServer) {
    if (e.stato === 403) throw e;
    if (r.tabella === "allegati" && e.stato === 412) {
      // Collegamento o visibilità cambiati nel frattempo. Rileggi senza ripetere una conferma superata.
      this.noto.set(k, JSON.stringify(r.corpo));
      this.forse.delete(k);
      this.daRicaricare = true;
      return;
    }
    if (e.stato === 404) {
      await this.chiedi(`/api/trips/${this.T.id}/cambiato`).catch((f: ErroreServer) => {
        throw f.stato === 404 ? new ErroreServer(f.message, 403) : f;   // non c'è più il viaggio, non solo la riga
      });
      if (this.noto.has(k) && r.tabella in COLLEZIONI) return this.conflitto(k, { tipo: "eliminata", riga: r, adesso: {} });
      if (r.tabella === "allegati") this.noto.set(k, JSON.stringify(r.corpo));   // eliminato o diventato privato: non rimandare la modifica
      else this.noto.delete(k);
      this.forse.delete(k);
      this.daRicaricare = true;
      return;
    }
    if (e.stato === 409 && e.conflitti) {
      const adesso = e.conflitti;
      return this.conflitto(k, { tipo: this.adesso().has(k) ? "campi" : "elimina", riga: r, adesso });
    }
    this.bozze.set(k, structuredClone({ riga: r, cosa: this.cosa(r), messaggio: e.message }));
    this.noto.set(k, JSON.stringify(r.corpo));   // così com'è non si rimanda
    if (!this.adesso().has(k)) this.noto.delete(k);
    this.forse.delete(k);
    this.daRicaricare = true;
    this.avvisi.cambiato?.();
  }
  private conflitto(k: string, c: Conflitto) {
    this.conflitti.set(k, structuredClone(c));
    this.avvisi.cambiato?.();
  }
  private cosa(r: Riga) {
    if (r.tabella === "trips") return { name: this.T.name, start: this.T.start, end: this.T.end, design: this.T.design, target: this.T.target };
    const c = COLLEZIONI[r.tabella];
    return c ? [...this.T[c], ...(this.T.nascoste?.[c] ?? [])].find((x: Cosa) => x.id === r.id) ?? null : null;
  }

  // La scelta della persona. Se intanto è cambiata di nuovo, il server lo dice e si richiede
  risolvi(k: string, mia: boolean): Promise<void> {
    const c = this.conflitti.get(k);
    if (!c) return Promise.resolve();
    this.conflitti.delete(k);
    this.forse.delete(k);
    const noto = JSON.parse(this.noto.get(k) ?? "{}"), ora = this.adesso().get(k)?.corpo;
    if (c.tipo === "eliminata") {
      if (mia) {   // si rifà come riga nuova, con un codice suo
        this.noto.delete(k);
        this.ids.delete(k);
        this.codici.set(k, crypto.randomUUID());
      } else if (ora) this.noto.set(k, JSON.stringify(ora));
    } else if (mia) this.noto.set(k, JSON.stringify({ ...noto, ...c.adesso }));
    else if (c.tipo === "elimina") this.noto.delete(k);
    else this.noto.set(k, JSON.stringify({ ...noto, ...Object.fromEntries(Object.keys(c.adesso).map((campo) => [campo, ora?.[campo]])) }));
    if (!mia) this.daRicaricare = true;
    this.avvisi.cambiato?.();
    return this.salva();
  }
  scarta(k: string) {
    this.bozze.delete(k);
    this.avvisi.cambiato?.();
  }

  private async spedisci(k: string, r: Riga) {
    const viaggio = `/api/trips/${this.T.id}`, corpo = JSON.stringify(r.corpo);
    if (r.tabella === "trips") await this.modifica(viaggio, k, r);
    else if (r.tabella === "segni") await this.chiedi(`${viaggio}/segni`, "PUT", r.corpo);
    else if (r.tabella === "copertina") await this.chiedi(`${viaggio}/copertina`, "PUT", new Blob([r.corpo.dati], { type: "text/plain" }));
    else if (r.tabella === "allegati") {   // i file nuovi li manda main.ts
      const noto = JSON.parse(this.noto.get(k) ?? "{}");
      if (!r.corpo.biglietto && "nome" in noto && !forseSpostato(r, this.forse.get(k))) await this.modifica(`/api/allegati/${r.id}`, k, r, "PATCH");
      else {
        await this.sposta(k, r, noto);
        if (r.corpo.privato) {   // uscendo da un biglietto resta visibile a tutti: nasconderlo è una seconda richiesta
          this.noto.set(k, JSON.stringify({ ...r.corpo, privato: false }));
          await this.modifica(`/api/allegati/${r.id}`, k, r, "PATCH");
        }
      }
    } else if (this.noto.has(k)) await this.modifica(`/api/${r.tabella}/${this.idServer(r.tabella, r.id)}`, k, r);
    else await this.crea(k, r);
    this.noto.set(k, corpo);
  }

  // Un file che entra in un biglietto o ne esce. Il server lo sposta solo se è ancora dove si dice qui, e visibile agli stessi.
  // Se di uno spostamento si era persa la risposta, il file può essere già lì: si riprova da quel punto, non da uno qualunque
  private async sposta(k: string, r: Riga, noto: Riga["corpo"]) {
    const url = `/api/allegati/${r.id}`, numero = (b?: string) => (b ? Number(this.idServer("bookings", b)) : null);
    const corpo = r.corpo.biglietto ? { biglietto: numero(r.corpo.biglietto) } : r.corpo;
    const mandati = this.forse.get(k) ?? [], torna = JSON.stringify(noto) === JSON.stringify(r.corpo);   // torna: se non si era mosso va già bene così
    const partenze = [...(torna ? [] : [{ dalBiglietto: numero(noto.biglietto), eraPrivato: !!noto.privato }]), ...mandati.map((f) => ({ dalBiglietto: numero(f.biglietto), eraPrivato: !!f.privato })).reverse()];
    for (const [i, da] of partenze.entries()) {
      try {
        await this.chiedi(url, "PATCH", { ...corpo, ...da });
        this.forse.delete(k);
        return;
      } catch (e) {
        const { stato } = e as ErroreServer;
        // Come sarebbe adesso sul server: dentro un biglietto, o appena uscito, lo vedono tutti
        const arrivo = r.corpo.biglietto ? { biglietto: this.idServer("bookings", r.corpo.biglietto) } : { ...r.corpo, privato: da.dalBiglietto === null && r.corpo.privato };
        if (temporaneo(stato)) this.forse.set(k, [...mandati, arrivo]);
        if (stato !== 412 || i === partenze.length - 1) throw e;
      }
    }
  }

  private async crea(k: string, r: Riga) {
    try {
      const { id } = (await this.chiedi(`/api/trips/${this.T.id}/${r.tabella}`, "POST", r.corpo, this.codici.get(k) ?? k)) as { id: number };
      this.ids.set(k, String(id));
    } catch (e) {
      const { stato, riga } = e as ErroreServer;
      if (temporaneo(stato)) this.forse.set(k, [...(this.forse.get(k) ?? []), r.corpo]);
      if (stato !== 409 || !riga) throw e;
      // Era arrivata, e intanto l'hai cambiata: ha già il suo id, adesso si manda la modifica
      this.ids.set(k, String(riga));
      this.noto.set(k, JSON.stringify(this.forse.get(k)?.[0] ?? {}));
      if (r.tabella in COLLEZIONI && !["rimborsi", "idee"].includes(r.tabella)) await this.modifica(`/api/${r.tabella}/${riga}`, k, r);
    }
    this.forse.delete(k);
  }

  // Con la riga vanno anche i valori di prima dei campi cambiati: il server lascia stare gli altri (server/src/unione.ts)
  private async modifica(url: string, k: string, r: Riga, metodo = "PUT") {
    const { corpo } = r;
    for (;;) {
      const noto = JSON.parse(this.noto.get(k) ?? "{}"), cambiati = Object.keys(corpo).filter((c) => !uguale(corpo[c], noto[c]));
      if (!cambiati.length) return;
      const insieme = INSIEME[r.tabella] ?? [], campi = new Set([...cambiati, ...(cambiati.some((c) => insieme.includes(c)) ? insieme : [])]);
      try {
        await this.chiedi(url, metodo, { ...corpo, prima: Object.fromEntries([...campi].map((c) => [c, noto[c] ?? null])) });
        this.forse.delete(k);
        return;
      } catch (e) {
        const { stato, conflitti } = e as ErroreServer;
        if (temporaneo(stato)) this.forse.set(k, [...(this.forse.get(k) ?? []), corpo]);
        // Se quello che c'è adesso è una modifica mia di cui non avevo saputo la risposta, non c'è niente da chiedere
        const mia = stato === 409 && conflitti && Object.entries(conflitti).every(([c, v]) => this.forse.get(k)?.some((f) => c in f && uguale(forma(f[c]), forma(v))));
        if (!mia) throw e;
        this.noto.set(k, JSON.stringify({ ...noto, ...conflitti }));
      }
    }
  }

  private aspetta = (k: string) => (this.trattenute.get(k)?.fino ?? 0) > Date.now() && !this.adesso().has(k);
  private async elimina(k: string) {
    const { tabella, id, corpo } = this.rigaNota(k);
    // i file di un biglietto trattenuto aspettano con lui
    if (this.aspetta(k) || this.aspetta(`bookings:${corpo.biglietto}`)) return;
    if (this.incerta(k)) {   // non si sa se era arrivata: richiederla con lo stesso codice dice il suo id
      const prima = this.forse.get(k)![0];
      try {
        this.ids.set(k, String(((await this.chiedi(`/api/trips/${this.T.id}/${tabella}`, "POST", prima, this.codici.get(k) ?? k)) as { id: number }).id));
      } catch (e) {
        if (!(e as ErroreServer).riga) {
          if (!temporaneo((e as ErroreServer).stato)) return void this.forse.delete(k);   // il server non la voleva: non c'è
          throw e;
        }
        this.ids.set(k, String((e as ErroreServer).riga));
      }
      this.noto.set(k, JSON.stringify(prima));
      this.forse.delete(k);
    }
    // La foto non più usata resta sul server: se torni a sceglierla è ancora lì
    if (tabella === "segni") {
      const [tipo, chiaveSegno] = id.split("/");
      await this.chiedi(`/api/trips/${this.T.id}/segni`, "PUT", { tipo, chiave: chiaveSegno, valore: null });
    } else if (tabella !== "copertina") {
      const prima = this.noto.get(k), conPrima = tabella in COLLEZIONI && !["rimborsi", "idee"].includes(tabella) && prima;
      await this.chiedi(`/api/${tabella}/${this.idServer(tabella, id)}`, "DELETE", conPrima ? { prima: JSON.parse(prima) } : undefined).catch((e: ErroreServer) => {
        if (e.stato !== 404) throw e;   // 404: l'ha già tolta qualcun altro, o se n'è andata con la sua prenotazione
      });
    }
    this.trattenute.delete(k);
    this.forse.delete(k);   // una vecchia PUT senza risposta non è una creazione da recuperare
    this.noto.delete(k);
  }
}

// Il viaggio appena letto dal server, con sopra le modifiche che stanno ancora solo su questo telefono:
// serve quando si riapre l'app, e quando un compagno cambia qualcosa mentre le tue aspettano.
// `r` è lo stato di prima; quello che esce si dà a un nuovo Sincro
export function riporta(nuovo: Viaggio, r: Ripresa): Ripresa {
  const vecchio = r.T, ids = new Map(r.ids), noto = new Map(r.noto);
  const idServer = (tabella: string, id: string) => ids.get(`${tabella}:${id}`) ?? id;
  const uid = (i: number) => vecchio.people[i]?.uid, qui = (i: number) => {   // le persone sono numeri: tra due letture possono spostarsi
    const n = nuovo.people.findIndex((p: Cosa) => p.uid === uid(i));
    if (n >= 0 || !vecchio.people[i]) return Math.max(n, 0);
    nuovo.people.push({ ...vecchio.people[i], ex: true });
    return nuovo.members.push(vecchio.members[i]) - 1;
  };
  const porta = (x: Cosa, tabella: string): Cosa => {
    const y = { ...structuredClone(x), id: idServer(tabella, x.id) };
    if (tabella === "checklist" && y.who != null) y.who = qui(y.who);
    if (tabella === "spese") {
      y.who = qui(y.who);
      y.parts = y.parts.map(qui);
      for (const q of ["paga", "quote"]) if (y[q]) y[q] = y[q].map(([i, v]: [number, number]) => [qui(i), v]);
    }
    if (tabella === "rimborsi") [y.da, y.a] = [qui(y.da), qui(y.a)];
    if (tabella === "allegati" && y.holder !== "group" && /^\d+$/.test(y.holder)) y.holder = String(qui(Number(y.holder)));
    return y;
  };
  const tutte = (T: Viaggio, c: string): Cosa[] => [...T[c], ...(T.nascoste?.[c] ?? [])];
  const kNuova = (k: string) => {
    const t = k.indexOf(":"), tabella = k.slice(0, t);
    return tabella === "segni" ? k : `${tabella}:${idServer(tabella, k.slice(t + 1))}`;
  };

  const ora = new Map(righe(vecchio, idServer).map((q) => [chiave(q), q]));
  const forse = new Map(r.forse);
  const cambiate = [...ora].filter(([k, q]) => noto.get(k) !== JSON.stringify(q.corpo) || forseSpostato(q, forse.get(k))), tolte = [...noto.keys()].filter((k) => !ora.has(k));
  const notoOra = new Map(righe(nuovo, (_, id) => id).map((q) => [chiave(q), JSON.stringify(q.corpo)]));
  // Di una riga in attesa si tiene anche com'era: è quello che fa accorgere il server di un conflitto
  const tieni = (k: string) => { const n = kNuova(k), prima = noto.get(k); if (prima) notoOra.set(n, prima); else notoOra.delete(n); };
  const metti = (c: string, x: Cosa) => {
    const i = nuovo[c].findIndex((y: Cosa) => y.id === x.id);
    if (i < 0) nuovo[c].push(x);
    else nuovo[c][i] = x;
  };
  const staccaFile = (id: string) => {
    nuovo.docs = nuovo.docs.filter((d: Cosa) => d.id !== id);
    for (const b of nuovo.books) b.files = (b.files ?? []).filter((f: Cosa) => f.id !== id);
  };
  const segno = (tipo: string, k: string, valore: string | null) => {
    if (tipo === "risolto") { if (valore == null) delete nuovo.resolved[k]; else nuovo.resolved[k] = valore; }
    else if (tipo === "assegnato") { if (valore == null) delete nuovo.assign[k]; else nuovo.assign[k] = Math.max(0, nuovo.people.findIndex((p: Cosa) => p.uid === valore)); }
    else if (tipo === "libero" || tipo === "preferito") {
      const c = tipo === "libero" ? "daysOff" : "fav";
      nuovo[c] = [...nuovo[c].filter((x: string) => x !== k), ...(valore == null ? [] : [k])];
    } else if (k.length === 1) {
      if (valore != null) (nuovo.piani ??= {})[k] = valore;
      else if (nuovo.piani) { delete nuovo.piani[k]; if (Object.keys(nuovo.piani).length < 2) delete nuovo.piani; }
    } else if (k.startsWith("archivio-")) {
      nuovo.archivio = [...new Set((nuovo.archivio ?? "").replace(k.at(-1)!, "") + (valore == null ? "" : k.at(-1)))].sort().join("");
    } else {
      const [, tabella, id] = k.match(/^([a-z]+)(.+)$/)!, x = nuovo[COLLEZIONI[tabella]]?.find((y: Cosa) => y.id === id);
      if (x) { if (valore == null) delete x.piano; else x.piano = valore; }
    }
  };

  const spostati = new Set<string>();
  const ordine = (q: Riga) => (q.tabella === "segni" ? 2 : q.tabella === "allegati" ? 1 : 0);   // prima i biglietti, poi i loro file, poi i segni
  for (const [k, q] of cambiate.sort(([, a], [, b]) => ordine(a) - ordine(b))) {
    // Se è sparito il biglietto di destinazione, lascia intatti il documento e la sua visibilità
    // sul server. Staccarlo qui lo farebbe sparire dallo schermo, e al prossimo giro partirebbe DELETE.
    const destinazione = q.tabella === "allegati" && q.corpo.biglietto
      ? nuovo.books.find((b: Cosa) => b.id === idServer("bookings", q.corpo.biglietto)) : null;
    if (q.tabella === "allegati" && q.corpo.biglietto && !destinazione) continue;
    if (q.tabella === "allegati") {
      const origine = JSON.parse(noto.get(k) ?? "{}"), attuale = JSON.parse(notoOra.get(k) ?? "{}");
      let prima = origine.biglietto && idServer("bookings", origine.biglietto);
      // Il server l'ha già spostato dove avevo chiesto io, e la risposta si era persa: si riparte da lì
      const mio = forse.get(k)?.some((f) => (f.biglietto && idServer("bookings", f.biglietto)) === attuale.biglietto && !!f.privato === !!attuale.privato);
      if (mio && notoOra.has(k)) {
        noto.set(k, notoOra.get(k)!);
        Object.assign(origine, { privato: attuale.privato });
        prima = attuale.biglietto;
      }
      forse.delete(k);
      if (!mio && noto.get(k) === JSON.stringify(q.corpo)) continue;   // non si era mosso, ed è tornato com'era
      // Il consenso a collegare riguarda il documento com'era su questo dispositivo.
      const cambiato = destinazione && (!notoOra.has(k) || prima !== attuale.biglietto || !!origine.privato !== !!attuale.privato);
      if (cambiato || (prima && prima !== attuale.biglietto)) {
        // È già stato staccato, spostato o reso privato altrove. Anche «Annulla» deve rispettarlo.
        spostati.add(q.id);
        continue;
      }
      // Dopo la ripresa non c'è più la mappa degli id temporanei.
      if (prima) noto.set(k, JSON.stringify({ biglietto: prima }));
    }
    tieni(k);
    if (q.tabella === "trips") Object.assign(nuovo, { name: vecchio.name, start: vecchio.start, end: vecchio.end, code: vecchio.code, design: vecchio.design, target: vecchio.target });
    else if (q.tabella === "copertina") nuovo.picture = vecchio.picture;
    else if (q.tabella === "segni") segno(q.corpo.tipo, q.corpo.chiave, q.corpo.valore);
    else if (q.tabella === "allegati") {
      staccaFile(q.id);
      const f = porta([...vecchio.docs, ...tutte(vecchio, "books").flatMap((b) => b.files ?? [])].find((x) => x.id === q.id), "allegati");
      if (destinazione) destinazione.files.push(f);
      else nuovo.docs.push(f);
    } else {
      const c = COLLEZIONI[q.tabella], x = porta(tutte(vecchio, c).find((y) => y.id === q.id), q.tabella);
      if (c === "books") x.files = nuovo.books.find((b: Cosa) => b.id === x.id)?.files ?? [];   // i file hanno righe loro
      metti(c, x);
    }
  }
  const arrivati = new Map<string, Cosa[]>(), cancellate = new Set(tolte);
  for (const k of tolte) {
    const n = kNuova(k), t = n.indexOf(":"), tabella = n.slice(0, t), id = n.slice(t + 1);
    if (!notoOra.has(n)) continue;   // non c'è già più
    tieni(k);
    if (tabella === "segni") segno(id.slice(0, id.indexOf("/")), id.slice(id.indexOf("/") + 1), null);
    else if (tabella === "allegati") staccaFile(id);
    else if (tabella in COLLEZIONI) {
      // I file caricati da altri dopo l'ultima lettura non erano presenti quando si è
      // eliminato il biglietto. Come sul server, restano nei Documenti, salvo rimozione esplicita.
      if (tabella === "bookings") {
        const b = nuovo.books.find((x: Cosa) => x.id === id);
        const file = (b?.files ?? []).filter((f: Cosa) => !cancellate.has(`allegati:${f.id}`));
        if (file.length) {
          nuovo.docs.push(...file);
          arrivati.set(n, file);
        }
      }
      nuovo[COLLEZIONI[tabella]] = nuovo[COLLEZIONI[tabella]].filter((x: Cosa) => x.id !== id);
    }
  }
  const sposta = <V>(l: [string, V][] = []) => l.map(([k, v]): [string, V] => [kNuova(k), v]);
  const portaCosa = <V extends { cosa: Cosa }>([k, v]: [string, V]): [string, V] => [k, { ...v, cosa: v.cosa && k.slice(0, k.indexOf(":")) in COLLEZIONI ? porta(v.cosa, k.slice(0, k.indexOf(":"))) : v.cosa }];
  const trattenute = sposta((r.trattenute ?? []).map(portaCosa));
  for (const [k, t] of trattenute) {
    if (k.startsWith("bookings:") && t.cosa?.files && spostati.size) t.cosa.files = t.cosa.files.filter((f: Cosa) => !spostati.has(f.id));
    const extra = arrivati.get(k);
    if (extra && t.cosa && t.fino > Date.now()) {
      t.cosa.files = [...(t.cosa.files ?? []), ...extra];
      arrivati.delete(k);   // finché c'è Annulla il collegamento è ancora valido
    }
  }
  // La DELETE della prenotazione scollega già questi file. Evita un PATCH separato,
  // che potrebbe sovrascrivere una modifica del proprietario o precedere un conflitto.
  if (arrivati.size) {
    const file = new Set([...arrivati.values()].flat().map((f) => f.id));
    for (const q of righe(nuovo, (_, id) => id)) if (q.tabella === "allegati" && file.has(q.id)) notoOra.set(chiave(q), JSON.stringify(q.corpo));
  }
  // Chi è già nato si chiama ormai con l'id del server: restano solo i codici di chi deve ancora partire
  return { T: nuovo, noto: [...notoOra], ids: [], trattenute, forse: sposta([...forse]), conflitti: sposta(r.conflitti), bozze: sposta((r.bozze ?? []).map(portaCosa)), codici: sposta(r.codici) };
}
