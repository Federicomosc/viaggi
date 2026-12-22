// =============================================================
//  SINCRO: tiene uguali il viaggio sullo schermo e quello sul server.
//  L'interfaccia cambia il viaggio T e chiama salva(). Qui si confronta T con l'ultima versione
//  che il server conosce e si mandano solo le righe diverse, una alla volta e in ordine:
//  così due persone possono cambiare cose diverse dello stesso viaggio senza cancellarsi a vicenda.
//  Senza rete le modifiche restano in attesa e ripartono da sole.
//  I test stanno in sincro.test.ts.
// =============================================================
import { righe, type Riga, type Viaggio } from "./dati.ts";
import { ErroreServer } from "./errore.ts";

export type Chiedi = (url: string, metodo?: string, corpo?: object | Blob) => Promise<unknown>;
const RIPROVA_TRA = 15_000;
const chiave = (r: { tabella: string; id: string }) => `${r.tabella}:${r.id}`;

export class Sincro {
  T: Viaggio;
  private chiedi: Chiedi;
  private rifiutata: (messaggio: string) => void;   // il server ha detto di no: chi ascolta avvisa e ricarica
  private inAttesa: () => void;                     // niente rete: la modifica partirà dopo
  private noto = new Map<string, string>();         // le righe come le conosce il server
  private ids = new Map<string, string>();          // id provvisorio → id del server
  private trattenute = new Map<string, number>();   // eliminazioni da mandare solo dopo quest'ora ("Annulla")
  private corsa: Promise<void> | null = null;
  private ancora = false;
  private sveglia?: ReturnType<typeof setTimeout>;

  constructor(T: Viaggio, chiedi: Chiedi, rifiutata: (m: string) => void, inAttesa: () => void) {
    this.T = T;
    this.chiedi = chiedi;
    this.rifiutata = rifiutata;
    this.inAttesa = inAttesa;
    this.registra();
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
    const cambiate = [...ora].filter(([k, r]) => this.noto.get(k) !== JSON.stringify(r.corpo));
    const tolte = [...this.noto.keys()].filter((k) => !ora.has(k));
    return { cambiate, tolte };
  }
  get inSospeso() {
    const { cambiate, tolte } = this.daMandare();
    return !!this.corsa || cambiate.length + tolte.length > 0;
  }

  trattieni(k: string, millisecondi: number) {
    this.trattenute.set(k, Date.now() + millisecondi);
  }

  // L'impronta del viaggio con gli id del server: due impronte uguali = sullo schermo non cambierebbe niente
  impronta() {
    const r = righe(this.T, this.idServer).map((q) => [q.tabella, this.idServer(q.tabella, q.id), { ...q.corpo, biglietto: q.corpo.biglietto && this.idServer("bookings", q.corpo.biglietto) }]);
    return JSON.stringify([r.map((q) => JSON.stringify(q)).sort(), this.T.members, this.T.invito, this.T.money.map((m: { rate: number }) => m.rate).sort()]);
  }

  // Manda le differenze. Se sta già mandando, alla fine rifà il giro
  salva(): Promise<void> {
    clearTimeout(this.sveglia);
    if (this.corsa) {
      this.ancora = true;
      return this.corsa;
    }
    this.corsa = this.giro().finally(() => (this.corsa = null));
    return this.corsa;
  }

  private async giro() {
    do {
      this.ancora = false;
      const { cambiate, tolte } = this.daMandare();
      try {
        // I segni per ultimi, riletti: parlano anche di righe nuove, che solo adesso hanno l'id del server
        for (const [k, r] of cambiate) if (r.tabella !== "segni") await this.manda(k, r);
        for (const [k, r] of this.daMandare().cambiate) if (r.tabella === "segni") await this.manda(k, r);
        for (const k of tolte) await this.togli(k);
      } catch (e) {
        const errore = e as ErroreServer;
        if (errore.stato !== 0) return this.rifiutata(errore.message);
        // shortcut: se la rete cade proprio mentre il server risponde, riprovando una riga nuova può nascere doppia;
        // per evitarlo servirebbe un codice unico per ogni richiesta, controllato dal server
        this.inAttesa();
        this.riprovaTra(RIPROVA_TRA);
        return;
      }
    } while (this.ancora);
    const ora = this.adesso();   // chi è tornato con "Annulla" non aspetta più niente
    for (const k of this.trattenute.keys()) if (ora.has(k)) this.trattenute.delete(k);
    const attese = [...this.trattenute.values()];
    if (attese.length) this.riprovaTra(Math.max(0, Math.min(...attese) - Date.now()));
  }

  private riprovaTra(ms: number) {
    clearTimeout(this.sveglia);
    this.sveglia = setTimeout(() => this.salva(), ms);
  }

  private async manda(k: string, r: Riga) {
    const viaggio = `/api/trips/${this.T.id}`, corpo = JSON.stringify(r.corpo);
    if (r.tabella === "trips") await this.chiedi(viaggio, "PUT", r.corpo);
    else if (r.tabella === "segni") await this.chiedi(`${viaggio}/segni`, "PUT", r.corpo);
    else if (r.tabella === "copertina") await this.chiedi(`${viaggio}/copertina`, "PUT", new Blob([r.corpo.dati], { type: "text/plain" }));
    else if (r.tabella === "allegati") await this.chiedi(`/api/allegati/${r.id}`, "PATCH", r.corpo.biglietto ? { biglietto: Number(this.idServer("bookings", r.corpo.biglietto)) } : r.corpo);   // i file nuovi li manda main.ts
    else if (this.noto.has(k)) await this.chiedi(`/api/${r.tabella}/${this.idServer(r.tabella, r.id)}`, "PUT", r.corpo);
    else {
      const nuova = (await this.chiedi(`${viaggio}/${r.tabella}`, "POST", r.corpo)) as { id: number };
      this.ids.set(k, String(nuova.id));
    }
    this.noto.set(k, corpo);
  }

  private async togli(k: string) {
    // i file di un biglietto trattenuto aspettano con lui
    const biglietto = k.startsWith("allegati:") && JSON.parse(this.noto.get(k)!).biglietto;
    if ([k, `bookings:${biglietto}`].some((q) => (this.trattenute.get(q) ?? 0) > Date.now())) return;
    this.trattenute.delete(k);
    const taglio = k.indexOf(":"), tabella = k.slice(0, taglio), id = k.slice(taglio + 1);
    // La foto non più usata resta sul server: se torni a sceglierla è ancora lì
    if (tabella === "segni") {
      const [tipo, chiaveSegno] = id.split("/");
      await this.chiedi(`/api/trips/${this.T.id}/segni`, "PUT", { tipo, chiave: chiaveSegno, valore: null });
    } else if (tabella !== "copertina") {
      await this.chiedi(`/api/${tabella}/${this.idServer(tabella, id)}`, "DELETE").catch((e: ErroreServer) => {
        if (e.stato !== 404) throw e;   // 404: l'ha già tolta qualcun altro, o se n'è andata con la sua prenotazione
      });
    }
    this.noto.delete(k);
  }
}
