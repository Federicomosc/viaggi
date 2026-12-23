// =============================================================
//  L'avvio di Kippu: ti fa entrare, carica i viaggi e accende l'interfaccia (kippu/kippu.js).
//  L'interfaccia parla col server solo attraverso window.KIPPU, preparato qui.
// =============================================================
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, esci, utenteLocale } from "./lib/firebase";
import { chiedi, chiediFile, chiediFresco, segnaSospese } from "./lib/api";
import type { ErroreServer } from "./lib/errore";
import type { Impegno } from "./lib/calendario";
import { daServer, prenotazione, type Viaggio } from "./lib/dati";
import { mappa, scaricaMappa } from "./lib/mappa";
import { Sincro } from "./lib/sincro";
import { riprendi, scorda, tieni, viaggiSospesi } from "./lib/sospesi";
import { fotogrammi, prepara } from "./lib/file";
import { creaPiani, fotografa, mostraPiano, separa, tieniPiano, type Nomi, type Piano } from "./lib/piani";
import { accesso, invito, testo } from "./accesso";
import icons from "./kippu/icons.js?url";
import atlas from "./kippu/atlas.js?url";
import citta from "./kippu/citta.js?url";
import valigia from "./kippu/valigia.js?url";
import guida from "./kippu/guida.js?url";
import kippu from "./kippu/kippu.js?url";
import aeroporti from "./kippu/aeroporti.json?url";

/* eslint-disable @typescript-eslint/no-explicit-any -- i viaggi di kippu.js, che è JavaScript */
const CONTROLLA_OGNI = 10_000;   // quanto spesso si chiede se un compagno ha cambiato il viaggio
const ULTIMO = "kippu-viaggio";  // l'ultimo viaggio aperto su questo dispositivo

const CHI = "kippu-chi";          // di chi sono le copie salvate su questo dispositivo
const PIANO = "kippu-piano-";     // quale dei piani guardi, viaggio per viaggio: è una scelta tua, non del gruppo

const stato = { trips: [] as Viaggio[], selected: "", theme: "auto" };
const sincri = new Map<string, Sincro>();
const versioni = new Map<string, string>();   // quando è cambiato l'ultima volta il viaggio che vedi
const foto = new Map<string, string>();       // le copertine già scaricate, per versione
const alSicuro = new Set<string>();            // i viaggi con modifiche in attesa, già scritte sul telefono
let mio = "", profilo: any, avvisatoOffline = false;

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

async function leggi(id: string, fresco = false) {
  const dati = await (fresco ? chiediFresco<any>(`/api/trips/${id}/tutto`) : chiedi<any>(`/api/trips/${id}/tutto`));
  const sospeso = await riprendi(mio, id);   // l'ultima volta l'app si è chiusa prima di mandare tutto
  const T = sospeso?.T ?? await conFoto(daServer(dati, mio));
  mostraPiano(T, localStorage.getItem(PIANO + id) ?? "a");
  const s = new Sincro(T, chiedi, (m) => rifiutata(id, m), () => {
    if (!avvisatoOffline) avvisa(alSicuro.has(id) ? "Sei offline: tengo le modifiche sul telefono e le mando appena torna la rete." : "Sei offline: salvo appena torna la rete. Tieni aperta l'app.");
    avvisatoOffline = true;
    contaSospese();
  }, sospeso, (r, adesso) => K.scegli(r, adesso));
  if (sospeso) alSicuro.add(id);
  return { T, s, versione: sospeso?.versione ?? String(dati.trip.cambiato) };
}

function metti({ T, s, versione }: Awaited<ReturnType<typeof leggi>>) {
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
  if (s.inSospeso && (await tieni(mio, id, { ...s.ripresa(), versione: versioni.get(id)! }))) alSicuro.add(id);
  await s.salva();   // l'errore vero arriva da rifiutata()
  if (sincri.get(id) !== s || s.inSospeso) return;
  avvisatoOffline = false;
  contaSospese();
  await dimentica(id);
}
// Quante modifiche aspettano la rete: si conta solo dopo un invio fallito, se no la striscia lampeggerebbe a ogni salvataggio
const contaSospese = () => segnaSospese(avvisatoOffline ? [...sincri.values()].reduce((n, s) => n + s.quante, 0) : 0);
async function dimentica(id: string) {
  if (alSicuro.delete(id)) await scorda(mio, id);
}

function togliViaggio(id: string) {
  void dimentica(id);
  stato.trips.splice(stato.trips.findIndex((t) => t.id === id), 1);
  sincri.delete(id);
}

// Il server ha detto di no a una modifica: lo dico, e rimetto sullo schermo quello che c'è davvero
async function rifiutata(id: string, messaggio: string) {
  avvisa(messaggio);
  await dimentica(id);
  try {
    K.aggiorna?.(metti(await leggi(id, true)));
  } catch (e) {
    if ([403, 404].includes((e as ErroreServer).stato)) location.assign("/");   // non è più tuo, o non c'è più
  }
}

// ---- I cambiamenti dei compagni
let controllando = false;
async function controlla() {
  const s = sincri.get(stato.selected);
  if (!s || controllando || document.hidden || s.inSospeso || K.occupato?.()) return;
  controllando = true;
  try {
    const id = stato.selected;
    const c = await chiediFresco<{ cambiato: string; tu: boolean; nome: string }>(`/api/trips/${id}/cambiato`);
    if (c.cambiato === versioni.get(id)) return;
    const nuovo = await leggi(id, true);
    // Mentre aspettavo hai toccato qualcosa: ci riprovo al prossimo giro
    if (s.inSospeso || K.occupato?.() || sincri.get(id) !== s) return;
    // Spesso è solo l'eco di una modifica tua: lo schermo è già giusto
    if (nuovo.s.impronta() === s.impronta()) versioni.set(id, nuovo.versione);
    else {
      K.aggiorna?.(metti(nuovo));
      void scaricaBiglietti();
      if (!c.tu && c.nome) avvisa(`${c.nome} ha aggiornato il viaggio`);
    }
  } catch (e) {
    if ([403, 404].includes((e as ErroreServer).stato)) location.assign("/");
  } finally {
    controllando = false;
  }
}

// ---- I file
async function manda(T: Viaggio, file: File, dove: Record<string, string>) {
  await sincro(T).salva();   // prima le righe nuove: il file può appartenere a un biglietto appena scritto
  const { dati, nome } = await prepara(file);
  const a = await chiedi<any>(`/api/trips/${T.id}/allegati?${new URLSearchParams({ nome, ...dove })}`, "POST", dati);
  return { id: String(a.id), name: a.nome, filename: a.nome, tipo: a.tipo, dimensione: a.dimensione, cat: a.categoria ?? undefined, priv: a.privato, mio: true, holder: "group" };
}

const K: any = {
  stato,
  risorse: { icons, citta, atlas, valigia, guida, kippu, css: document.querySelector<HTMLLinkElement>("link[rel=stylesheet]")!.href },
  salva(T: Viaggio) {
    separa(T);
    void spedisci(T.id);
    contaSospese();
  },
  offline: () => avvisatoOffline || !navigator.onLine,   // "Salvato" non basta: la modifica è solo sul telefono
  libero: () => void controlla(),
  trattieni: (T: Viaggio, chiave: string, ms: number) => sincro(T).trattieni(chiave, ms),
  async apri(id: string) {
    return metti(await leggi(id));
  },
  scelto(id: string) {
    localStorage.setItem(ULTIMO, id);
    void scaricaBiglietti();
  },
  disponibile: (f: { id: string }) => inCopia(`/api/allegati/${f.id}`),   // si apre anche senza rete?
  async crea(d: { name: string; start: string; end: string; design: string; picture: string }) {
    const { id } = await chiedi<{ id: number }>("/api/trips", "POST", { name: d.name, start: d.start, end: d.end });
    const T = await K.apri(String(id));
    K.scelto(T.id);
    T.design = d.design;
    if (d.picture) T.picture = d.picture;
    K.salva(T);
    return T;
  },
  async allega(T: Viaggio, b: any, file: File) {
    await sincro(T).salva();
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
  notifiche: async () => (await import("./lib/notifiche")).attivaNotifiche(),
  async tuttoMandato() {
    await Promise.all([...sincri.keys()].map(spedisci));
    if ([...sincri.values()].some((s) => s.inSospeso)) throw new Error("Hai modifiche che non sono ancora partite: esci quando torna la rete.");
  },
  async esciOvunque() {
    await K.tuttoMandato();
    await chiedi("/api/me/esci-ovunque", "POST", {});
    await esci();
    location.assign("/");
  },
  async esci() {
    await K.tuttoMandato();
    await esci();
    location.assign("/");
  },
  async eliminaAccount() {
    await chiedi("/api/me", "DELETE");
    await K.esci();
  },
  async nuovoLink(T: Viaggio) {
    T.invito = (await chiedi<{ invito: string }>(`/api/trips/${T.id}/nuovo-link`, "POST", {})).invito;
  },
  async togli(T: Viaggio, id: string) {
    await chiedi(`/api/members/${id}`, "DELETE");
    if (T.people[0].id === id) togliViaggio(T.id);
    else K.aggiorna(metti(await leggi(T.id, true)));
  },
  async eliminaViaggio(T: Viaggio) {
    await chiedi(`/api/trips/${T.id}`, "DELETE");
    togliViaggio(T.id);
  },
};

// ---- Avvio
let contorni: Promise<void> | undefined;
// I pezzi dell'interfaccia si scaricano mentre si controlla chi sei, non dopo
for (const href of [icons, citta, valigia, guida, kippu]) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "script", href }));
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

async function avvia() {
  let utente = utenteLocale ?? (await new Promise<User | null>((ok) => { const smetti = onAuthStateChanged(auth, (u) => { smetti(); ok(u); }); }));
  if (!utente) {
    await accesso();
    utente = auth.currentUser!;
  }
  mio = utente.uid;
  // Le copie per quando non c'è rete sono di chi è entrato per ultimo: se sei un altro, si buttano
  if ((localStorage.getItem(CHI) ?? mio) !== mio) await globalThis.caches?.delete("kippu-dati");
  localStorage.setItem(CHI, mio);
  // Se esci (o cambi account) da un'altra scheda, questa non deve restare con i tuoi viaggi
  if (!utenteLocale) onAuthStateChanged(auth, (u) => { if (u?.uid !== mio) location.reload(); });

  const codice = location.pathname.match(/^\/invito\/([^/]+)/)?.[1];
  const [io, elenco] = await Promise.all([chiedi<any>("/api/me"), codice ? null : chiedi<any[]>("/api/trips")]);
  profilo = io;
  stato.theme = ({ chiaro: "light", scuro: "dark" } as Record<string, string>)[profilo.tema] ?? "auto";
  K.io = { nome: profilo.nome, cognome: profilo.cognome, email: profilo.email, foto: utente.photoURL ?? null };

  const daInvito = codice ? await invito(decodeURIComponent(codice)) : null;
  if (codice) history.replaceState(null, "", daInvito ? `/trips/${daInvito}/panoramica` : "/");

  stato.trips = (elenco ?? (await chiedi<any[]>("/api/trips"))).map(inElenco);
  const primo = primoDaAprire(daInvito);
  await Promise.all([primo && K.apri(primo.id).then((T: Viaggio) => (stato.selected = T.id)), carica(icons), carica(citta), carica(valigia), carica(guida)]);
  if (primo) K.scelto(primo.id);
  (window as any).KIPPU = K;
  await carica(kippu);
  // La libreria della mappa si scarica con calma: così la mappa si apre subito, e anche senza rete
  setTimeout(() => { scaricaMappa(); K.atlante().catch(() => {}); }, 3000);

  Promise.all(stato.trips.map(conFoto)).then(() => { if (stato.trips.some((t) => !t.caricato && t.picture) && !K.occupato()) K.aggiorna(); });
  setInterval(controlla, CONTROLLA_OGNI);
  document.addEventListener("visibilitychange", () => void controlla());
  window.addEventListener("online", () => sincri.forEach((_, id) => void spedisci(id)));
  // Avvisa solo se qualcosa non è ancora né partito né scritto sul telefono
  window.addEventListener("beforeunload", (e) => { if ([...sincri].some(([id, s]) => s.inSospeso && !alSicuro.has(id))) e.preventDefault(); });
  // Le modifiche rimaste dall'ultima volta, anche dei viaggi che non hai riaperto
  for (const id of await viaggiSospesi(mio)) {
    if (!stato.trips.some((t) => t.id === id)) await scorda(mio, id);
    else if (sincri.has(id) || (await K.apri(id).then(() => true, () => false))) void spedisci(id);
  }
  await archivia();
}

// Il postino-archivista (public/sw.js): così l'app si apre anche senza rete. Solo online: in sviluppo darebbe copie vecchie.
// La prima volta si accende dopo che i pezzi sono già arrivati: glieli faccio mettere da parte adesso
async function archivia() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  await K.atlante().catch(() => {});   // serve alla mappa e al PDF anche senza rete
  const cassetto = await caches.open("kippu-app");
  const pezzi = performance.getEntriesByType("resource").map((r) => r.name).filter((u) => u.startsWith(location.origin + "/assets/"));
  for (const u of new Set(pezzi)) if (!(await cassetto.match(u, { ignoreVary: true }))) await cassetto.add(u).catch(() => {});
  // Anche i dati: alla prima visita sono arrivati prima del postino. Richiesti di nuovo, li mette da parte lui
  if (!navigator.serviceWorker.controller) await new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
  await navigator.storage?.persist?.().catch(() => false);   // chiede al browser di non buttare le copie quando manca spazio
  const id = stato.selected;
  for (const u of ["/api/me", "/api/trips", ...(id ? [`/api/trips/${id}/tutto`] : [])]) await mettiDaParte(u);
  await scaricaBiglietti();
}

const copie = () => globalThis.caches?.open("kippu-dati");
const inCopia = async (u: string) => !!(await (await copie())?.match(u, { ignoreVary: true }));
async function mettiDaParte(u: string) {
  return (await inCopia(u)) || chiediFile(u).then(() => true, () => false);
}
// I file dei biglietti si scaricano prima che servano: in stazione la rete può non esserci. Uno alla volta, e non col risparmio dati
let scaricando = false;
async function scaricaBiglietti() {
  const T = stato.trips.find((t) => t.id === stato.selected);
  if (scaricando || !T?.books || !navigator.serviceWorker?.controller || (navigator as any).connection?.saveData) return;
  scaricando = true;
  try {
    for (const f of T.books.flatMap((b: any) => b.files ?? [])) if (!(await mettiDaParte(`/api/allegati/${f.id}`))) break;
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
