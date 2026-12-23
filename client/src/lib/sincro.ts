// =============================================================
//  SINCRO: tiene uguali il viaggio sullo schermo e quello sul server.
//  L'interfaccia cambia il viaggio T e chiama salva(). Qui si confronta T con l'ultima versione
//  che il server conosce e si mandano solo le righe diverse, una alla volta e in ordine:
//  così due persone possono cambiare cose diverse dello stesso viaggio senza cancellarsi a vicenda.
//  Senza rete le modifiche restano in attesa e ripartono da sole, anche dopo aver chiuso l'app (sospesi.ts).
//  I test stanno in sincro.test.ts.
// =============================================================
import { righe, type Riga, type Viaggio } from "./dati.ts";
import { ErroreServer } from "./errore.ts";

export type Chiedi = (url: string, metodo?: string, corpo?: object | Blob, codice?: string) => Promise<unknown>;
// Tu e un compagno avete cambiato gli stessi campi: true = vale la tua. `adesso`: i valori che ci sono nel viaggio
export type Scegli = (r: Riga, adesso: Record<string, unknown>) => Promise<boolean>;
// Tutto quello che serve per riprendere da dove si era rimasti
export type Ripresa = { T: Viaggio; noto: [string, string][]; ids: [string, string][] };
// Non è un no: la rete manca, il pass è scaduto o il server è occupato. Si riprova
const PER_ORA = [0, 401, 429, 502, 503, 504];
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
  private forse = new Map<string, Riga["corpo"][]>();   // mandate ma senza risposta: il server potrebbe averle salvate
  private scegli: Scegli;
  private rifiuti: string[] = [];                   // i no del server: gli altri cambiamenti partono lo stesso
  private corsa: Promise<void> | null = null;
  private ancora = false;
  private sveglia?: ReturnType<typeof setTimeout>;

  constructor(T: Viaggio, chiedi: Chiedi, rifiutata: (m: string) => void, inAttesa: () => void, ripresa?: Ripresa, scegli: Scegli = async () => false) {
    this.T = T;
    this.chiedi = chiedi;
    this.rifiutata = rifiutata;
    this.inAttesa = inAttesa;
    this.scegli = scegli;
    if (ripresa) {
      this.noto = new Map(ripresa.noto);
      this.ids = new Map(ripresa.ids);
    } else this.registra();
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
  // Le modifiche non ancora arrivate. Il segno che dice in quale piano sta una riga non conta: per chi guarda la modifica è una
  get quante() {
    const { cambiate, tolte } = this.daMandare();
    return [...cambiate.map(([k]) => k), ...tolte].filter((k) => !k.startsWith("segni:piano/")).length;
  }
  get inSospeso() {
    const { cambiate, tolte } = this.daMandare();
    return !!this.corsa || cambiate.length + tolte.length > 0;
  }

  // Una copia, non T: mentre la si scrive sul telefono T può cambiare ancora
  ripresa(): Ripresa {
    return structuredClone({ T: this.T, noto: [...this.noto], ids: [...this.ids] });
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
        // Se l'app si chiude a metà, il server non deve restare con le cose di un piano sparse negli altri. Quindi:
        // le date del viaggio, i nomi dei piani, ogni riga nuova col suo piano, gli altri segni, e solo dopo le modifiche
        const nomi = (k: string) => /^segni:piano\/.$/.test(k), nuova = (k: string, r: Riga) => !this.noto.has(k) && ["stops", "bookings", "activities"].includes(r.tabella);
        const mandaSegni = async (quali: (k: string) => boolean) => {
          for (const [k, r] of this.daMandare().cambiate) if (r.tabella === "segni" && quali(k)) await this.manda(k, r);
        };
        for (const [k, r] of cambiate) if (r.tabella === "trips" || nomi(k)) await this.manda(k, r);
        for (const [k, r] of cambiate) if (nuova(k, r)) {
          const creata = await this.manda(k, r);
          const piano = `segni:piano/${r.tabella}${this.idServer(r.tabella, r.id)}`;
          if (!creata) for (const [q, s] of this.daMandare().cambiate) if (q === piano) this.noto.set(q, JSON.stringify(s.corpo));   // la riga non è nata: il suo piano non serve
          await mandaSegni((q) => q === piano);
        }
        await mandaSegni(() => true);
        for (const [k, r] of cambiate) if (this.noto.get(k) !== JSON.stringify(r.corpo) && r.tabella !== "segni") await this.manda(k, r);
        for (const k of tolte.sort((a, b) => Number(a.startsWith("segni:")) - Number(b.startsWith("segni:")))) await this.togli(k);
      } catch {
        this.inAttesa();
        this.riprovaTra(RIPROVA_TRA);
        return;
      }
    } while (this.ancora);
    if (this.rifiuti.length) return this.rifiutata(this.rifiuti.splice(0)[0]);
    const ora = this.adesso();   // chi è tornato con "Annulla" non aspetta più niente
    for (const k of this.trattenute.keys()) if (ora.has(k)) this.trattenute.delete(k);
    const attese = [...this.trattenute.values()];
    if (attese.length) this.riprovaTra(Math.max(0, Math.min(...attese) - Date.now()));
  }

  private riprovaTra(ms: number) {
    clearTimeout(this.sveglia);
    this.sveglia = setTimeout(() => this.salva(), ms);
  }

  // Un no del server riguarda una riga sola: la si lascia perdere e si va avanti con le altre
  private async prova(fai: () => Promise<void>) {
    try {
      await fai();
      return true;
    } catch (e) {
      if (PER_ORA.includes((e as ErroreServer).stato ?? 0)) throw e;
      this.rifiuti.push((e as ErroreServer).message);
      return false;
    }
  }

  private async manda(k: string, r: Riga) {
    const andata = await this.prova(() => this.spedisci(k, r));
    if (!andata) this.noto.set(k, JSON.stringify(r.corpo));
    return andata;
  }

  private async spedisci(k: string, r: Riga) {
    const viaggio = `/api/trips/${this.T.id}`, corpo = JSON.stringify(r.corpo);
    if (r.tabella === "trips") await this.modifica(viaggio, k, r);
    else if (r.tabella === "segni") await this.chiedi(`${viaggio}/segni`, "PUT", r.corpo);
    else if (r.tabella === "copertina") await this.chiedi(`${viaggio}/copertina`, "PUT", new Blob([r.corpo.dati], { type: "text/plain" }));
    else if (r.tabella === "allegati") await this.chiedi(`/api/allegati/${r.id}`, "PATCH", r.corpo.biglietto ? { biglietto: Number(this.idServer("bookings", r.corpo.biglietto)) } : r.corpo);   // i file nuovi li manda main.ts
    else if (this.noto.has(k)) await this.modifica(`/api/${r.tabella}/${this.idServer(r.tabella, r.id)}`, k, r);
    else {
      const nuova = (await this.chiedi(`${viaggio}/${r.tabella}`, "POST", r.corpo, `${r.tabella}:${r.id}`)) as { id: number };
      this.ids.set(k, String(nuova.id));
    }
    this.noto.set(k, corpo);
  }

  // Con la riga vanno anche i valori di prima dei campi cambiati: il server lascia stare gli altri (server/src/unione.ts)
  private async modifica(url: string, k: string, r: Riga) {
    const noto = JSON.parse(this.noto.get(k) ?? "{}"), uguale = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    let corpo = r.corpo, prima = Object.fromEntries(Object.keys(corpo).filter((c) => !uguale(corpo[c], noto[c])).map((c) => [c, noto[c] ?? null]));
    for (;;) {
      try {
        await this.chiedi(url, "PUT", { ...corpo, prima });
        this.forse.delete(k);
        return;
      } catch (e) {
        const { stato, conflitti } = e as ErroreServer;
        if (PER_ORA.includes(stato ?? 0)) this.forse.set(k, [...(this.forse.get(k) ?? []), corpo]);
        if (stato !== 409 || !conflitti) throw e;
        // Se quello che c'è adesso è una modifica mia di cui non avevo saputo la risposta, non c'è niente da chiedere
        const mia = Object.entries(conflitti).every(([c, v]) => this.forse.get(k)?.some((f) => uguale(f[c] || null, v || null)));
        if (mia || (await this.scegli(r, conflitti))) prima = { ...prima, ...conflitti };
        else {   // vale la sua: mando il resto, e alla fine si ricarica il viaggio
          this.rifiuti.push("Ho tenuto la modifica del tuo compagno");
          corpo = { ...corpo, ...conflitti };
          prima = Object.fromEntries(Object.entries(prima).filter(([c]) => !(c in conflitti)));
          if (!Object.keys(prima).length) return;
        }
      }
    }
  }

  private async togli(k: string) {
    if (!(await this.prova(() => this.elimina(k)))) this.noto.delete(k);
  }

  private async elimina(k: string) {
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
