// =============================================================
//  L'avvio di Kippu: ti fa entrare, carica i viaggi e accende l'interfaccia (kippu/kippu.js).
//  L'interfaccia parla col server solo attraverso window.KIPPU, preparato qui.
// =============================================================
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, esci, utenteLocale } from "./lib/firebase";
import { chiedi, chiediConCopia, chiediFile, chiediFresco, copia } from "./lib/api";
import { cassetto, copiaDi, nonVoluto, potaCopie, salvaCopia, travasaCopie, svuotaCopie, togliCopia } from "./lib/copie";
import { ErroreServer } from "./lib/errore";
import type { Impegno } from "./lib/calendario";
import { daServer, prenotazione, type Viaggio } from "./lib/dati";
import { mappa } from "./lib/mappa";
import { completa, confermata, creazioni, finita, incerte, segna } from "./lib/creazione";
import { riporta, Sincro, temporaneo, type Ripresa } from "./lib/sincro";
import { scollegaNotifiche } from "./lib/scollega";
import * as tempo from "./lib/tempo";
import { riprendi, scorda, scordaTutto, tieni, viaggiSospesi } from "./lib/sospesi";
import { fotogrammi, prepara } from "./lib/file";
import { creaPiani, fotografa, mostraPiano, separa, tieniPiano, type Nomi, type Piano } from "./lib/piani";
import { accesso, invito, testo } from "./accesso";
import icons from "./kippu/icons.js?url";
import atlas from "./kippu/atlas.js?url";
import citta from "./kippu/citta.js?url";
import valigia from "./kippu/valigia.js?url";
import guida from "./kippu/guida.js?url";
import salvataggi from "./kippu/salvataggi.js?url";
import kippu from "./kippu/kippu.js?url";
import aeroporti from "./kippu/aeroporti.json?url";

/* eslint-disable @typescript-eslint/no-explicit-any -- i viaggi di kippu.js, che è JavaScript */
const CONTROLLA_OGNI = 10_000;   // quanto spesso si chiede se un compagno ha cambiato il viaggio
const ULTIMO = "kippu-viaggio";  // l'ultimo viaggio aperto su questo dispositivo

const AVVISO = "kippu-avviso";    // da dire appena la pagina si riapre
const CHI = "kippu-chi";          // di chi sono le copie salvate su questo dispositivo
const PIANO = "kippu-piano-";     // quale dei piani guardi, viaggio per viaggio: è una scelta tua, non del gruppo

const stato = { trips: [] as Viaggio[], selected: "", theme: "auto" };
const sincri = new Map<string, Sincro>();
const versioni = new Map<string, string>();   // quando è cambiato l'ultima volta il viaggio che vedi
const foto = new Map<string, string>();       // le copertine già scaricate, per versione
const alSicuro = new Set<string>();            // i viaggi con modifiche in attesa, già scritte sul telefono
const scoperti = new Set<string>();            // quelli che il telefono non ha lasciato scrivere
const daRicaricare = new Set<string>();        // il server ha una versione diversa: si prende appena non stai scrivendo
let mio = "", profilo: any, avvisatoOffline = false;
const senzaCopia = new Set<string>();         // quello che il telefono non è riuscito a mettere da parte: lo dice il postino (public/sw.js)
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (!e.data?.copia) return;
  if (e.data.salvata) senzaCopia.delete(e.data.copia);
  else senzaCopia.add(e.data.copia);
  striscia();
});
navigator.serviceWorker?.startMessages();

const sincro = (T: Viaggio) => sincri.get(T.id)!;
const avvisa = (m: string) => K.toast?.(m);

// ---- Viaggi
async function conFoto(T: Viaggio) {
  if (T.design !== "own" || !T.fotoV) return T;
  if (!foto.has(T.fotoV)) {
    const r = await chiedi<{ dati: string | null }>(`/api/trips/${T.id}/copertina`).catch(() => null);
    if (r?.dati) foto.set(T.fotoV, r.dati);
  }
  T.picture = foto.get(T.fotoV);
  return T;
}

// Un viaggio dell'elenco, non ancora aperto: basta per la sua copertina
const inElenco = (r: any): Viaggio => ({
  id: String(r.id), caricato: false, name: r.name, start: r.start, end: r.end, design: r.design ?? "auto", fotoV: r.foto_v, members: [], people: [], stops: [], books: [],
  activities: [], pack: [], docs: [], money: [], saldi: [], ideas: [], resolved: {}, assign: {}, daysOff: [], fav: [], target: 0, cambi: {},
});

async function leggi(id: string) {
  const sospeso = await riprendi(mio, id);   // l'ultima volta l'app si è chiusa prima di mandare tutto
  let letto: { dati: any; copia: boolean } | undefined;
  try {
    letto = await chiediConCopia<any>(`/api/trips/${id}/tutto`);
  } catch (e) {
    if (!sospeso || (e as ErroreServer).stato) throw e;   // senza rete e senza copia, ma con le tue modifiche: si apre com'era
  }
  if (sospeso) alSicuro.add(id);
  // La copia può essere più vecchia di quello che c'era sullo schermo: in quel caso vale lo schermo
  if (!letto || (sospeso && letto.copia)) return pronto(id, sospeso!.T, sospeso!.versione, sospeso);
  const T = await conFoto(daServer(letto.dati, mio)), versione = String(letto.dati.trip.cambiato);
  return sospeso ? pronto(id, T, versione, riporta(T, sospeso)) : pronto(id, T, versione);
}

function pronto(id: string, T: Viaggio, versione: string, ripresa?: Ripresa) {
  mostraPiano(T, localStorage.getItem(PIANO + id) ?? "a");
  const s: Sincro = new Sincro(T, chiedi, {
    inAttesa() {
      if (!avvisatoOffline && s.fermo === 0) avvisa(alSicuro.has(id) ? "Sei offline: tengo le modifiche su questo dispositivo e le mando appena torna la rete." : "Sei offline e questo dispositivo non mi lascia scrivere: tieni aperta l'app finché torna la rete.");
      if (s.fermo === 0) avvisatoOffline = true;
    },
    finito: () => void finito(id, s),
    cambiato: () => { striscia(); K.daDecidere?.(id); },
    ricarica: () => void ricarica(id),
    fuori: () => void fuori(id),
  }, ripresa);
  return { T, s, versione };
}

function metti({ T, s, versione }: ReturnType<typeof pronto>) {
  sincri.get(T.id)?.ferma();
  sincri.set(T.id, s);
  versioni.set(T.id, versione);
  const i = stato.trips.findIndex((t) => t.id === T.id);
  if (i < 0) stato.trips.push(T);
  else stato.trips[i] = T;
  return T;
}

// Prima mette le modifiche al sicuro sul telefono, poi le manda. Arrivate tutte, la copia non serve più
async function spedisci(id: string) {
  const s = sincri.get(id);
  if (!s) return;
  if (s.inSospeso) await alRiparo(id, s);
  await s.salva();
}
async function alRiparo(id: string, s: Sincro) {
  if (await tieni(mio, id, { ...s.ripresa(), versione: versioni.get(id)! })) {
    alSicuro.add(id);
    scoperti.delete(id);
  } else {
    alSicuro.delete(id);
    scoperti.add(id);
  }
  striscia();
}
let dopo: ReturnType<typeof setTimeout>;
async function finito(id: string, s: Sincro) {
  if (sincri.get(id) !== s) return;
  if (s.fermo === null) avvisatoOffline = false;
  if (s.daTenere) await alRiparo(id, s);   // con le risposte arrivate finora, i conflitti e le modifiche da correggere
  else {
    scoperti.delete(id);
    await dimentica(id);
  }
  striscia();
  if (daRicaricare.has(id)) return void ricarica(id);
  // La copia per quando non c'è rete deve avere anche quello che hai appena mandato
  clearTimeout(dopo);
  dopo = setTimeout(() => void controlla(), 2000);
}
async function dimentica(id: string) {
  if (alSicuro.delete(id)) await scorda(mio, id);
}

// ---- A che punto sono le modifiche
function statoDi(id: string) {
  const s = sincri.get(id);
  if (!s) return "";
  if (scoperti.has(id) && s.quante) return "Modifica non salvata · Tieni aperta questa pagina";
  if (s.conflitti.size) return "Ci sono due versioni di questa modifica";
  if (s.bozze.size) return "Correggi la modifica";
  if (s.fermo !== null && s.quante) return "Salvato su questo dispositivo · Da inviare";
  return s.quante ? (alSicuro.has(id) ? "In sincronizzazione" : "Salvataggio in corso") : copia.quando ? "Dati salvati su questo dispositivo" : "Sincronizzato";
}
// La striscia in alto c'è solo se c'è qualcosa da sapere: una copia, modifiche ferme, una scelta da fare
function striscia() {
  const el = document.querySelector<HTMLElement>("#offline");
  if (!el) return;
  const tutti = [...sincri], conta = (f: (s: Sincro) => number) => tutti.reduce((n, [, s]) => n + f(s), 0);
  const quando = copia.quando && `Offline · dati ${new Date(copia.quando).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const ferme = conta((s) => (s.fermo === null ? 0 : s.quante - s.conflitti.size)), scelte = conta((s) => s.conflitti.size), bozze = conta((s) => s.bozze.size);
  const nonSalvate = tutti.some(([id, s]) => scoperti.has(id) && s.quante);
  const bottone = (fai: string, t: string) => `<button type="button" class="striscia-fai" data-do="${fai}">${t}</button>`;
  const pezzi = [
    quando || (ferme && tutti.some(([, s]) => s.fermo === 0) && "Offline"),
    nonSalvate ? "Modifica non salvata · Tieni aperta questa pagina" : ferme > 0 && (ferme === 1 ? "1 modifica da inviare" : `${ferme} modifiche da inviare`),
    senzaCopia.has(`/api/trips/${stato.selected}/tutto`) && "Memoria piena: il viaggio non è stato salvato per l'uso senza rete",
    scelte > 0 && "Ci sono due versioni di una modifica", bozze > 0 && (bozze === 1 ? "Una modifica da correggere" : `${bozze} modifiche da correggere`),
  ].filter(Boolean).join(" · ");
  const html = pezzi && `<span>${testo(pezzi)}</span>${scelte ? bottone("conflitti", "Scegli") : ""}${bozze ? bottone("bozze", "Correggi") : ""}${ferme || nonSalvate ? bottone("riprova", "Riprova") : ""}`;
  el.hidden = !pezzi;
  if (el.dataset.html !== html) el.innerHTML = el.dataset.html = html;   // riscritta solo se cambia: chi legge lo schermo non la risente
}
copia.cambiata = striscia;
// Quanto sono alte la striscia e le righe di «Annulla»: menu, mappa e messaggi si spostano di quanto serve
const misura = new ResizeObserver(() => {
  for (const id of ["offline", "annulla"]) document.documentElement.style.setProperty(id === "offline" ? "--striscia" : "--annulla", `${document.getElementById(id)!.offsetHeight}px`);
});
for (const id of ["offline", "annulla"]) misura.observe(document.getElementById(id)!);

function togliViaggio(id: string) {
  sincri.get(id)?.ferma();
  void dimentica(id);
  stato.trips.splice(stato.trips.findIndex((t) => t.id === id), 1);
  sincri.delete(id);
}
const fileDi = (T: Viaggio): { id: string }[] => [...T.docs, ...[...T.books, ...(T.nascoste?.books ?? [])].flatMap((b: any) => b.files ?? [])];
// Il viaggio non è più tuo, o non c'è più: via anche le copie, poi si torna all'elenco
async function fuori(id: string) {
  const T = stato.trips.find((t) => t.id === id), c = await cassetto(mio);
  const file = T ? fileDi(T).map((f) => `/api/allegati/${f.id}`) : [];
  for (const u of [`/api/trips/${id}/tutto`, `/api/trips/${id}/copertina`, `/api/trips/${id}/checklist`, "/api/trips", ...file]) await c?.delete(u, { ignoreVary: true });
  sincri.get(id)?.ferma();
  await dimentica(id);
  sessionStorage.setItem(AVVISO, "Non hai più accesso a questo viaggio");
  location.assign("/");
}

// ---- Quando il server ha una versione diversa: la prendo e ci rimetto sopra le modifiche che aspettano ancora
async function ricarica(id: string, chi?: { tu: boolean; nome: string }) {
  daRicaricare.add(id);
  const s = sincri.get(id);
  if (!s || K.occupato?.()) return;   // ci riprova `libero`, quando chiudi la finestra
  try {
    const dati = await chiediFresco<any>(`/api/trips/${id}/tutto`), T = await conFoto(daServer(dati, mio));
    // Mentre aspettavo è partito qualcosa, o hai aperto un modulo: ci riprovo alla fine di quello
    if (sincri.get(id) !== s || s.mandando || K.occupato?.()) return;
    const ripresa = s.ripresa(), nuovo = pronto(id, T, String(dati.trip.cambiato), s.daTenere ? riporta(T, ripresa) : undefined);
    daRicaricare.delete(id);
    // Spesso è solo l'eco di una modifica tua: lo schermo è già giusto
    if (!s.daTenere && nuovo.s.impronta() === s.impronta()) versioni.set(id, nuovo.versione);
    else {
      K.aggiorna?.(metti(nuovo));
      void scaricaBiglietti();
      if (chi && !chi.tu && chi.nome) avvisa(`${chi.nome} ha aggiornato il viaggio`);
      if (nuovo.s.daTenere) await alRiparo(id, nuovo.s);
      if (nuovo.s.inMoto) void spedisci(id);
    }
    striscia();
  } catch (e) {
    if ([403, 404].includes((e as ErroreServer).stato)) void fuori(id);
  }
}

// ---- I cambiamenti dei compagni
let controllando = false;
async function controlla() {
  const id = stato.selected, s = sincri.get(id);
  if (!s || controllando || document.hidden || s.inMoto || K.occupato?.()) return;
  controllando = true;
  try {
    const c = await chiediFresco<{ cambiato: string; tu: boolean; nome: string }>(`/api/trips/${id}/cambiato`);
    if (c.cambiato !== versioni.get(id) || daRicaricare.has(id)) await ricarica(id, c);
  } catch (e) {
    if ([403, 404].includes((e as ErroreServer).stato)) void fuori(id);
  } finally {
    controllando = false;
  }
}

// ---- I file
async function manda(T: Viaggio, file: File, dove: Record<string, string>) {
  await sincro(T).salva();   // prima le righe nuove: il file può appartenere a un biglietto appena scritto
  const { dati, nome } = await prepara(file), codice = `file:${crypto.randomUUID()}`;
  const invia = () => chiedi<any>(`/api/trips/${T.id}/allegati?${new URLSearchParams({ nome, ...dove })}`, "POST", dati, codice);
  // Risposta persa: con lo stesso codice non si carica due volte. Un doppione torna solo con l'id
  const a = { nome, tipo: dati.type, dimensione: dati.size, privato: !!dove.privato, categoria: dove.categoria || null, ...await invia().catch((e: ErroreServer) => { if (e.stato && e.stato < 500) throw e; return invia(); }) };
  return { id: String(a.id), name: a.nome, filename: a.nome, tipo: a.tipo, dimensione: a.dimensione, cat: a.categoria ?? undefined, priv: a.privato, mio: true, holder: "group" };
}

// Il viaggio che stai creando (lib/creazione.ts). Lo stesso modulo è la stessa operazione, un altro modulo un'altra; la foto resta solo qui, è troppo grande per il record
let modulo: { chi: unknown; codice: string; foto: string } | undefined;
const K: any = {
  stato,
  tempo,
  risorse: { icons, citta, atlas, valigia, guida, salvataggi, kippu, css: document.querySelector<HTMLLinkElement>("link[rel=stylesheet]")!.href },
  salva(T: Viaggio) {
    separa(T);
    void spedisci(T.id);
  },
  offline: () => avvisatoOffline || !navigator.onLine,   // "Salvato" non basta: la modifica è solo sul telefono
  libero: () => { if (daRicaricare.has(stato.selected)) void ricarica(stato.selected); else void controlla(); },
  riprova: () => sincri.forEach((_, id) => void spedisci(id)),
  statoDi: (T: Viaggio) => ({ testo: statoDi(T.id), quante: sincri.get(T.id)?.quante ?? 0, copia: copia.quando }),
  trattieni: (T: Viaggio, chiave: string, ms: number, cosa: object) => sincro(T).trattieni(chiave, ms, cosa),
  annullabili: (T: Viaggio) => sincri.get(T.id)?.annullabili ?? [],
  // Le scelte e le correzioni che aspettano la persona. I nomi delle righe li conosce kippu.js
  conflitti: (T: Viaggio) => [...(sincri.get(T.id)?.conflitti ?? [])].map(([chiave, c]) => ({ chiave, ...c })),
  risolvi: (T: Viaggio, chiave: string, mia: boolean) => sincro(T).risolvi(chiave, mia),
  bozze: (T: Viaggio) => [...(sincri.get(T.id)?.bozze ?? [])].map(([chiave, b]) => ({ chiave, ...b })),
  async scarta(T: Viaggio, chiave: string) {
    sincro(T).scarta(chiave);
    await finito(T.id, sincro(T));
  },
  async apri(id: string) {
    const T = metti(await leggi(id)), c = creazioni(mio).find((x) => x.id === id);
    if (c) {   // è la prima volta che si apre dopo la creazione: ci va la copertina scelta, e il nome se l'avevi corretto
      completa(T, c);
      if (modulo?.codice === c.codice && modulo.foto) T.picture = modulo.foto;
      finita(mio, c.codice);
      K.salva(T);
    }
    return T;
  },
  scelto(id: string) {
    localStorage.setItem(ULTIMO, id);
    void scaricaBiglietti();
  },
  // ---- Le copie per quando non c'è rete
  disponibile: async (f: { id: string }) => (await copiaDi(mio, f)).stato === "pronto",
  copia: (f: { id: string }) => copiaDi(mio, f),
  salvaCopia: (f: { id: string }) => salvaCopia(mio, f),
  togliCopia: (f: { id: string }) => togliCopia(mio, f),
  datiInCopia: async (T: Viaggio) => Number((await (await cassetto(mio))?.match(`/api/trips/${T.id}/tutto`, { ignoreVary: true }))?.headers.get("x-salvato")) || 0,
  // Quello che serve per riaprire l'app e questo viaggio, e la mappa
  async preparaDati(T: Viaggio) {
    for (const u of ["/api/me", "/api/trips", `/api/trips/${T.id}/tutto`]) await chiediFile(u);
    await Promise.all([K.mappa().catch(() => {}), archiviaPezzi().catch(() => {})]);
    return !!(await K.datiInCopia(T));
  },
  async crea(d: { name: string; start: string; end: string; design: string; picture: string }, chi?: unknown) {
    if (!modulo || modulo.chi !== chi) modulo = { chi, codice: crypto.randomUUID(), foto: "" };
    modulo.foto = d.picture;
    segna(mio, modulo.codice, { name: d.name, start: d.start, end: d.end }, d.design);
    return K.riprendiCreazione(modulo.codice);
  },
  creazione: () => incerte(mio).at(-1),   // una creazione di cui si è persa la risposta: kippu.js chiede che farne
  lasciaCreazione: (codice: string) => finita(mio, codice),
  // Finché non c'è l'id si rimanda la stessa richiesta; quando c'è, resta solo da aprirlo
  async riprendiCreazione(codice: string): Promise<Viaggio> {
    const c = creazioni(mio).find((x) => x.codice === codice)!;
    let { id } = c;
    if (!id) {
      try {
        id = String((await chiedi<{ id: number }>("/api/trips", "POST", c.vuole, codice)).id);
      } catch (e) {
        if (!temporaneo((e as ErroreServer).stato)) finita(mio, codice);   // un no è un no: non è nato niente
        throw e;
      }
      confermata(mio, codice, id);
      if (!stato.trips.some((t) => t.id === id)) stato.trips.push(inElenco({ id, name: c.vuole.name, start: c.vuole.start, end: c.vuole.end, design: c.design }));
      void chiediFile("/api/trips").catch(() => {});   // la copia dell'elenco deve avere anche questo
    }
    try {
      const T = await K.apri(id);
      K.scelto(T.id);
      return T;
    } catch (e) {
      K.aggiorna?.();   // nell'elenco c'è già
      if ([403, 404].includes((e as ErroreServer).stato)) { finita(mio, codice); throw e; }
      throw Object.assign(new ErroreServer("Viaggio creato. Non riesco ad aprirlo: controlla la rete.", (e as ErroreServer).stato), { creato: true });
    }
  },
  async allega(T: Viaggio, b: any, file: File) {
    await sincro(T).salva();
    if (!sincro(T).nata("bookings", b.id)) throw new ErroreServer("Il biglietto non è ancora arrivato al server: allega il file quando torna la rete", 0);
    const f = await manda(T, file, { prenotazione: sincro(T).idServer("bookings", b.id) });
    // il viaggio può essere stato ricaricato nel frattempo: vale il biglietto che c'è adesso
    const ora = T.books.find((x: any) => x.id === b.id) ?? b;
    (ora.files ??= []).push(f);
    fotografa(T);
    sincro(T).registra(`allegati:${f.id}`);
  },
  mostraPiano(T: Viaggio, piano: Piano) {
    mostraPiano(T, piano);
    localStorage.setItem(PIANO + T.id, piano);
  },
  creaPiani(T: Viaggio, nomi: Nomi) {
    creaPiani(T, nomi);
    localStorage.setItem(PIANO + T.id, T.piano);
  },
  tieniPiano,
  async documento(T: Viaggio, d: any, file: File) {
    const f = await manda(T, file, { categoria: d.cat ?? "", titolare: d.holder === "group" ? "gruppo" : T.people[Number(d.holder)]?.uid ?? "", privato: "1" });
    T.docs.push({ ...f, holder: d.holder });
    sincro(T).registra(`allegati:${f.id}`);
    if (d.name && d.name !== f.name) {   // il nome scelto da te al posto di quello del file
      T.docs.at(-1).name = d.name;
      K.salva(T);
    }
  },
  valigia: (id: string) => chiedi<any[]>(`/api/trips/${id}/checklist`),   // quella di un altro viaggio, per i consigli
  mappa: async () => (await Promise.all([mappa(), K.atlante()]))[0],
  atlante: () => (contorni ??= carica(atlas).catch((e) => { contorni = undefined; throw e; })),
  aeroporti: () => fetch(aeroporti).then((r) => r.json()),
  // Gli impegni li prepara kippu.js; l'id del server serve perché riaprendo il file il calendario aggiorni, senza doppioni
  async calendario(T: Viaggio, nome: string, impegni: (Impegno & { tabella: string; id: string })[]) {
    const { calendario } = await import("./lib/calendario");
    return new Blob([calendario(nome, impegni.map((e) => ({ ...e, uid: `${e.tabella}-${sincro(T).idServer(e.tabella, e.id)}` })))], { type: "text/calendar" });
  },
  file: (f: { id: string }) => chiediFile(`/api/allegati/${f.id}`),
  async leggi(T: Viaggio, cosa: File | string) {
    const corpo = typeof cosa === "string" ? new Blob([cosa], { type: "text/plain" }) : (await prepara(cosa)).dati;
    const { prenotazioni } = await chiedi<{ prenotazioni: any[] }>(`/api/trips/${T.id}/bookings/leggi`, "POST", corpo);
    // senzaFuso: il modulo chiede i fusi e, salvando, li fissa
    return prenotazioni.map((p) => ({ ...prenotazione(p), zone: undefined, toZone: undefined, vecchia: undefined }));
  },
  // I posti che Gemini legge nei fotogrammi di un video: [{ nome, zona, citta }]
  async video(T: Viaggio, files: File[], descrizione: string) {
    const corpo = await fotogrammi(files, descrizione);
    return (await chiedi<{ posti: { nome: string; zona: string; citta: string }[] }>(`/api/trips/${T.id}/idee/video`, "POST", corpo)).posti;
  },
  async profilo(nuovo: object) {
    profilo = await chiedi("/api/me", "PUT", { ...profilo, ...nuovo });
    Object.assign(K.io, { nome: profilo.nome, cognome: profilo.cognome });
  },
  ammesso: () => profilo?.ammesso !== false || stato.trips.length > 0,   // chi non è mai entrato con un invito non può creare viaggi
  notifiche: async (dettagli = false) => (await import("./lib/notifiche")).attivaNotifiche(dettagli),
  togliNotifiche: scollegaNotifiche,
  notificheAttive: () => !!localStorage.getItem("kippu-notifiche"),
  // Quante modifiche si perderebbero uscendo adesso (0 = nessuna)
  async daPerdere() {
    for (const s of sincri.values()) s.nonAspettare();
    await Promise.all([...sincri.keys()].map(spedisci));
    return [...sincri.values()].reduce((n, s) => n + s.quante + s.bozze.size, 0);
  },
  async esciOvunque() {
    await chiedi("/api/me/esci-ovunque", "POST", {});
    await K.esci();
  },
  // Su questo telefono non resta niente di tuo: né copie, né modifiche, né notifiche
  async esci() {
    sincri.forEach((s) => s.ferma());
    sincri.clear();   // da qui nessuna risposta in ritardo scrive più niente
    await scollegaNotifiche();
    await scordaTutto(mio);
    await svuotaCopie();
    for (const k of Object.keys(localStorage)) if (k.startsWith("kippu-")) localStorage.removeItem(k);
    await esci();
    location.assign("/");
  },
  async eliminaAccount() {
    await chiedi("/api/me", "DELETE");
    await K.esci();
  },
  async nuovoLink(T: Viaggio) {
    const { invito, scade } = await chiedi<{ invito: string; scade: string }>(`/api/trips/${T.id}/nuovo-link`, "POST", {});
    Object.assign(T, { invito, invitoScade: scade });
  },
  async togli(T: Viaggio, id: string) {
    await chiedi(`/api/members/${id}`, "DELETE");
    if (T.people[0].id === id) togliViaggio(T.id);
    else await ricarica(T.id);
  },
  async eliminaViaggio(T: Viaggio) {
    await chiedi(`/api/trips/${T.id}`, "DELETE");
    togliViaggio(T.id);
  },
};

// ---- Avvio
let contorni: Promise<void> | undefined;
// I pezzi dell'interfaccia si scaricano mentre si controlla chi sei, non dopo
for (const href of [icons, citta, valigia, guida, salvataggi, kippu]) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "script", href }));
const carica = (src: string) => new Promise<void>((ok, no) => {
  const s = document.createElement("script");
  s.src = src;
  s.onload = () => ok();
  s.onerror = () => no(new Error("Non riesco a caricare Kippu: controlla la connessione."));
  document.head.append(s);
});

// Il viaggio da aprire: quello dell'indirizzo, l'ultimo visto, quello in corso o il prossimo
function primoDaAprire(daInvito: string | null) {
  const cercato = [daInvito, location.pathname.match(/^\/trips\/(\d+)/)?.[1], localStorage.getItem(ULTIMO)];
  const oggi = new Date().toLocaleDateString("sv-SE");
  return cercato.map((id) => stato.trips.find((t) => t.id === id)).find(Boolean) ?? stato.trips.find((t) => t.end >= oggi) ?? stato.trips.at(-1);
}

// L'account è stato eliminato, ma l'accesso no: resta solo da finire
async function accountAMeta(e: ErroreServer): Promise<never> {
  if (e.stato !== 410) throw e;
  const app = document.querySelector("#app")!;
  app.innerHTML = `<main class="accesso"><form><h1>Manca un passaggio</h1><p>I tuoi dati sono già stati eliminati. Resta da chiudere l'accesso.</p><div role="alert"></div><button class="btn redbtn">Completa l'eliminazione</button></form></main>`;
  app.querySelector("form")!.onsubmit = (ev) => {
    ev.preventDefault();
    K.eliminaAccount().catch((x: Error) => { app.querySelector("[role=alert]")!.textContent = x.message; });
  };
  return new Promise(() => {});   // da qui si va avanti solo col bottone
}

async function avvia() {
  let utente = utenteLocale ?? (await new Promise<User | null>((ok) => { const smetti = onAuthStateChanged(auth, (u) => { smetti(); ok(u); }); }));
  if (!utente) {
    await globalThis.caches?.delete("kippu-dati");   // una scatola di una volta, rimasta dopo un'uscita: non è di nessuno
    await accesso();
    utente = auth.currentUser!;
  }
  mio = utente.uid;
  // Le copie per quando non c'è rete sono di chi è entrato per ultimo: se sei un altro, si buttano
  if (localStorage.getItem(CHI) !== mio) {
    await svuotaCopie(mio);
    localStorage.removeItem(ULTIMO);
  }
  localStorage.setItem(CHI, mio);
  await cassetto(mio);   // la scatola c'è solo mentre sei dentro: dopo l'uscita il postino non può rifarla
  await travasaCopie(mio).catch(() => {});
  // Se esci (o cambi account) da un'altra scheda, questa non deve restare con i tuoi viaggi
  if (!utenteLocale) onAuthStateChanged(auth, (u) => { if (u?.uid !== mio) location.reload(); });

  const codice = location.pathname.match(/^\/invito\/([^/]+)/)?.[1];
  const [io, elenco] = await Promise.all([chiedi<any>("/api/me").catch(accountAMeta), codice ? null : chiediConCopia<any[]>("/api/trips").catch((e) => { if (e.stato === 410) return { dati: [], copia: true }; throw e; })]);
  profilo = io;
  stato.theme = ({ chiaro: "light", scuro: "dark" } as Record<string, string>)[profilo.tema] ?? "auto";
  K.io = { nome: profilo.nome, cognome: profilo.cognome, email: profilo.email, foto: utente.photoURL ?? null };

  const daInvito = codice ? await invito(decodeURIComponent(codice)) : null;
  if (codice) history.replaceState(null, "", daInvito ? `/trips/${daInvito}/panoramica` : "/");

  const { dati, copia: vecchio } = elenco ?? (await chiediConCopia<any[]>("/api/trips"));
  stato.trips = dati.map(inElenco);
  // L'elenco in copia può non avere un viaggio appena creato: se ci sono modifiche in attesa, quel viaggio c'è
  if (vecchio) for (const id of await viaggiSospesi(mio)) {
    const r = stato.trips.some((t) => t.id === id) ? undefined : await riprendi(mio, id);
    if (r) stato.trips.push(inElenco({ id, name: r.T.name, start: r.T.start, end: r.T.end, design: r.T.design, foto_v: r.T.fotoV }));
  }
  // Un viaggio creato e mai aperto: con l'elenco fresco si sa se c'è ancora, con la copia lo si aggiunge
  for (const c of creazioni(mio)) if (c.id && !stato.trips.some((t) => t.id === c.id)) {
    if (vecchio) stato.trips.push(inElenco({ ...c.vuole, id: c.id, design: c.design }));
    else finita(mio, c.codice);
  }
  const primo = primoDaAprire(daInvito);
  await Promise.all([primo && K.apri(primo.id).then((T: Viaggio) => (stato.selected = T.id)), carica(icons), carica(citta), carica(valigia), carica(guida), carica(salvataggi)]);
  if (primo) K.scelto(primo.id);
  (window as any).KIPPU = K;
  await carica(kippu);
  const daDire = sessionStorage.getItem(AVVISO);
  sessionStorage.removeItem(AVVISO);
  if (daDire) avvisa(daDire);
  striscia();

  Promise.all(stato.trips.map(conFoto)).then(() => { if (stato.trips.some((t) => !t.caricato && t.picture) && !K.occupato()) K.aggiorna(); });
  let battito = 0;
  setInterval(() => {   // un viaggio finito non cambia quasi più: si guarda una volta al minuto
    const T = stato.trips.find((t) => t.id === stato.selected), finito = !!T && T.end < new Date().toISOString().slice(0, 10);
    if (++battito % (finito ? 6 : 1) === 0) void controlla();
  }, CONTROLLA_OGNI);
  document.addEventListener("visibilitychange", () => void controlla());
  window.addEventListener("online", () => { K.riprova(); void controlla(); });
  // Avvisa solo se qualcosa non è ancora né partito né scritto sul telefono
  window.addEventListener("beforeunload", (e) => { if ([...sincri].some(([id, s]) => s.daTenere && !alSicuro.has(id)) || K.moduloModificato?.()) e.preventDefault(); });
  // Le modifiche rimaste dall'ultima volta, anche dei viaggi che non hai riaperto
  for (const id of await viaggiSospesi(mio)) {
    if (!stato.trips.some((t) => t.id === id)) await scorda(mio, id);
    else if (sincri.has(id) || (await K.apri(id).then(() => true, () => false))) void spedisci(id);
  }
  K.daDecidere?.(stato.selected);
  if (!vecchio) await potaCopie(mio, stato.trips.map((t) => t.id), new Map(stato.trips.filter((t) => t.books && sincri.has(t.id)).map((t) => [t.id, fileDi(t).map((f) => f.id)])));
  await archivia();
}

// Il postino-archivista (public/sw.js): così l'app si apre anche senza rete. Solo online: in sviluppo darebbe copie vecchie.
// La prima volta si accende dopo che i pezzi sono già arrivati: glieli faccio mettere da parte adesso
async function archivia() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  const postino = await navigator.serviceWorker.register("/sw.js");
  // Un postino nuovo aspetta. Qui la pagina si è appena aperta e non c'è niente di scritto a metà: può prendere servizio
  if (postino.waiting && !K.occupato?.() && !K.moduloModificato?.()) postino.waiting.postMessage("subito");
  await navigator.serviceWorker.ready;
  await archiviaPezzi();
  // Anche i dati: alla prima visita sono arrivati prima del postino. Richiesti di nuovo, li mette da parte lui
  if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
  await navigator.storage?.persist?.().catch(() => false);   // chiede al browser di non buttare le copie quando manca spazio
  const id = stato.selected, c = await cassetto(mio);
  for (const u of ["/api/me", "/api/trips", ...(id ? [`/api/trips/${id}/tutto`] : [])]) if (!(await c?.match(u, { ignoreVary: true }))) await chiediFile(u).catch(() => {});
  await scaricaBiglietti();
}

// I pezzi di questa versione, e via quelli vecchi: restano quelli della versione di prima, che un'altra scheda può avere ancora aperta
async function archiviaPezzi() {
  if (!import.meta.env.PROD || !navigator.serviceWorker?.controller && !globalThis.caches) return;
  const scatola = await caches.open("kippu-app"), nome = (u: string) => new URL(u, location.origin).pathname;
  const usati = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(location.origin + "/assets/"));
  let mancano = 0;
  for (const u of new Set(usati)) if (!(await scatola.match(u, { ignoreVary: true }))) await scatola.add(u).catch(() => { mancano++; });
  const elenco: string[] = await fetch("/pezzi.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : []), () => []);
  if (mancano || !elenco.length) return;
  const salvato: string[][] = JSON.parse(localStorage.getItem("kippu-versioni") ?? "[]");
  const versioniTenute = JSON.stringify(salvato[0]) === JSON.stringify(elenco) ? salvato : [elenco, ...salvato].slice(0, 2);
  localStorage.setItem("kippu-versioni", JSON.stringify(versioniTenute));
  for (const r of await scatola.keys()) if (nome(r.url).startsWith("/assets/") && !versioniTenute.flat().includes(nome(r.url))) await scatola.delete(r);
}

// I file dei biglietti si scaricano prima che servano: in stazione la rete può non esserci. Uno alla volta, e non col risparmio dati.
// I documenti no: quelli li scegli tu
let scaricando = false;
async function scaricaBiglietti() {
  const T = stato.trips.find((t) => t.id === stato.selected);
  if (scaricando || !T?.books || !navigator.serviceWorker?.controller || (navigator as any).connection?.saveData) return;
  scaricando = true;
  try {
    for (const f of T.books.flatMap((b: any) => b.files ?? [])) {
      if (nonVoluto(f) || (await copiaDi(mio, f)).stato === "pronto") continue;
      if (["rete", "spazio"].includes(await salvaCopia(mio, f))) break;
    }
  } finally {
    scaricando = false;
  }
}

avvia().catch((e) => {
  console.error(e);
  const app = document.querySelector("#app")!;
  if (app.querySelector(".stage")) return;   // l'app è già accesa: il problema è solo dell'archivio
  app.innerHTML = `<main class="accesso"><form><h1>Kippu non si apre</h1><p>${testo(e.message)}</p><button class="btn redbtn">Riprova</button></form></main>`;
  app.querySelector("form")!.onsubmit = (ev) => { ev.preventDefault(); location.reload(); };
});
