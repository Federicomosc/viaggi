// =============================================================
//  L'avvio di Kippu: ti fa entrare, carica i viaggi e accende l'interfaccia (kippu/kippu.js).
//  L'interfaccia parla col server solo attraverso window.KIPPU, preparato qui.
// =============================================================
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, esci, utenteLocale } from "./lib/firebase";
import { chiedi, chiediConCopia, chiediFile, chiediFresco, copia, intanto } from "./lib/api";
import { apriScatola, copiaDi, datiInCopia, inOrdine, leggiCopia, nonVoluto, potaCopie, pulisciViaggio, salvaCopia, scordaNonVoluti, svuotaCopie, togliCopia, travasaCopie, viaggiInCopia } from "./lib/copie";
import { aggiornaCopia, chiediApp, prontezza, viaggioBuono } from "./lib/pronto";
import { ErroreServer } from "./lib/errore";
import type { Impegno } from "./lib/calendario";
import { daServer, prenotazione, type Viaggio } from "./lib/dati";
import { chiediPrima, mappa, scalda } from "./lib/mappa";
import { completa, confermata, creazioni, finita, incerte, segna } from "./lib/creazione";
import { ricorda } from "./lib/ricorda";
import { riporta, Sincro, temporaneo, type Ripresa } from "./lib/sincro";
import { entro, INCERTE, scollegaNotifiche, spegniDaFuori } from "./lib/scollega";
import * as tempo from "./lib/tempo";
import * as controlli from "./lib/controlli";
import { delMany, get, keys, set } from "idb-keyval";
import { ancoraMio, apriSessione, conosci, riprendi, scorda, scordaTutto, scordaViaggio, segnaVia, sospesiAltrove, tieni, viaggiSospesi } from "./lib/sospesi";
import { fotogrammi, prepara } from "./lib/file";
import { aperti, archivia as archiviaPiano, cose, creaPiani, eliminaPiano, fotografa, mostraPiano, riprendi as riprendiPiano, separa, type Nomi, type Piano } from "./lib/piani";
import { accesso, invito, testo } from "./accesso";
import { MARCHIO } from "./marchio";
import icons from "./kippu/icons.js?url";
import atlas from "./kippu/atlas.js?url";
import citta from "./kippu/citta.js?url";
import valigia from "./kippu/valigia.js?url";
import quest from "./kippu/quest.js?url";
import guida from "./kippu/guida.js?url";
import salvataggi from "./kippu/salvataggi.js?url";
import piani from "./kippu/piani.js?url";
import base from "./kippu/base.js?url";
import biglietti from "./kippu/biglietti.js?url";
import programma from "./kippu/programma.js?url";
import spese from "./kippu/spese.js?url";
import moduli from "./kippu/moduli.js?url";
import carte from "./kippu/carte.js?url";
import kippu from "./kippu/kippu.js?url";
import mappaBase from "./kippu/mappa-base.js?url";
import mappaCartina from "./kippu/mappa-cartina.js?url";
import mappaPannello from "./kippu/mappa-pannello.js?url";
import mappaStrada from "./kippu/mappa-strada.js?url";
import mappaFoto from "./kippu/mappa-foto.js?url";
import mappaViste from "./kippu/mappa-viste.js?url";
import mappaPezzi from "./kippu/mappa-pezzi.js?url";
import mappaSchede from "./kippu/mappa-schede.js?url";
import mappaCerca from "./kippu/mappa-cerca.js?url";
import mappaConsigli from "./kippu/mappa-consigli.js?url";
import mappaRicordi from "./kippu/mappa-ricordi.js?url";
import mappaOffline from "./kippu/mappa-offline.js?url";
import mappaComandi from "./kippu/mappa-comandi.js?url";
import mappaCss from "./kippu/mappa.css?url";
import aeroporti from "./kippu/aeroporti.json?url";

/* eslint-disable @typescript-eslint/no-explicit-any -- i viaggi di kippu.js, che è JavaScript */
const CONTROLLA_OGNI = 10_000;   // quanto spesso si chiede se un compagno ha cambiato il viaggio
const ULTIMO = "kippu-viaggio";  // l'ultimo viaggio aperto su questo dispositivo

const AVVISO = "kippu-avviso";    // da dire appena la pagina si riapre
const CHI = "kippu-chi";          // di chi sono le copie salvate su questo dispositivo
const PIANO = "kippu-piano-";     // quale dei piani guardi, viaggio per viaggio: è una scelta tua, non del gruppo

const TEMA = "kippu-tema";        // il tema dell'ultima volta: così di notte l'app non si apre bianca
const stato = { trips: [] as Viaggio[], selected: "", theme: "auto" };
{
  let t: string | null = null;
  try { t = localStorage.getItem(TEMA); } catch { /* memoria negata */ }
  document.documentElement.dataset.theme = t === "light" || t === "dark" ? t : matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
const sincri = new Map<string, Sincro>();
const versioni = new Map<string, string>();   // quando è cambiato l'ultima volta il viaggio che vedi
const foto = new Map<string, string>();       // le copertine già scaricate, per versione
const alSicuro = new Set<string>();            // i viaggi con modifiche in attesa, già scritte sul telefono
const scoperti = new Set<string>();            // quelli che il telefono non ha lasciato scrivere
const daVerificare = new Map<string, { quando: number; dati: string }>();   // aperti con la copia del telefono, e il server non ha ancora detto se vale
const daRicaricare = new Set<string>();        // il server ha una versione diversa: si prende appena non stai scrivendo
let mio = "", profilo: any, avvisatoOffline = false;
const senzaCopia = new Set<string>();         // quello che il telefono non è riuscito a mettere da parte: lo dice il postino (public/sw.js)
navigator.serviceWorker?.addEventListener("message", (e) => {
  if (e.data?.fuori && e.data.chi === mio) return void fuori(e.data.fuori);   // la risposta è arrivata tardi, quando c'era già la copia sullo schermo
  if (!e.data?.copia || e.data.salvata === undefined) return;
  if (e.data.salvata) senzaCopia.delete(e.data.copia);
  else senzaCopia.add(e.data.copia);
  striscia();
});
navigator.serviceWorker?.startMessages();

// Le altre schede: se da una esci, o lasci un viaggio, le altre smettono subito
const canale = "BroadcastChannel" in window ? new BroadcastChannel("kippu") : undefined;
canale?.addEventListener("message", ({ data }) => {
  if (data.chi !== mio) return;
  if (data.uscita) { lascia(); location.reload(); return; }
  if (data.manda) return void K.riprova();
  scollega(data.via);
  tornaAllElenco(data.via, "Non sei più in questo viaggio");
});

const sincro = (T: Viaggio) => sincri.get(T.id)!;
const avvisa = (m: string) => K.toast?.(m);

// ---- Viaggi
async function conFoto(T: Viaggio) {
  if (T.design !== "own" || !T.fotoV) return T;
  if (!foto.has(T.fotoV)) {
    const r = await chiedi<{ dati: string | null }>(`/api/trips/${T.id}/copertina`).catch(() => null);
    if (r?.dati) foto.set(T.fotoV, r.dati);
  }
  T.picture = foto.get(T.fotoV) ?? T.picture;   // non arriva? Resta quella della copia
  return T;
}

// Un viaggio dell'elenco, non ancora aperto: basta per la sua copertina
const inElenco = (r: any): Viaggio => ({
  id: String(r.id), caricato: false, name: r.name, start: r.start, end: r.end, design: r.design ?? "auto", fotoV: r.foto_v, members: [], people: [], stops: [], books: [],
  activities: [], pack: [], docs: [], money: [], saldi: [], ideas: [], resolved: {}, assign: {}, daysOff: [], fav: [], target: 0, cambi: {},
});

// `subito`: la copia del telefono, se c'è, senza aspettare il server. Poi tocca a sentiIlServer
async function leggi(id: string, subito = false) {
  conosci(id);
  const sospeso = await riprendi(mio, id);   // l'ultima volta l'app si è chiusa prima di mandare tutto, o prima di aggiornare la copia
  let letto: { dati: any; copia: number } | undefined;
  const mia = subito && !sospeso ? await datiInCopia<any>(mio, `/api/trips/${id}/tutto`) : undefined;
  if (mia && String(mia.dati.trip?.id) === id && Array.isArray(mia.dati.bookings) && ancoraMio(id)) {
    const T = daServer(mia.dati, mio);
    if (T.fotoV) T.picture = (await datiInCopia<{ dati: string }>(mio, `/api/trips/${id}/copertina`))?.dati.dati;   // quella vera arriva dopo, con conFoto
    daVerificare.set(id, { quando: mia.copia, dati: JSON.stringify(mia.dati) });
    return pronto(id, T, String(mia.dati.trip.cambiato));
  }
  try {
    letto = await chiediConCopia<any>(`/api/trips/${id}/tutto`);
  } catch (e) {
    if (!sospeso || (e as ErroreServer).stato) throw e;   // senza rete e senza copia, ma con le tue modifiche: si apre com'era
  }
  if (!ancoraMio(id)) throw new ErroreServer("Viaggio non trovato", 404, undefined, { fuori: true });   // lasciato mentre si leggeva
  if (sospeso?.confermato) {
    daRiconciliare.set(id, {});
    if (letto && !letto.copia) { const T = await conFoto(daServer(letto.dati, mio)); return pronto(id, T, String(letto.dati.trip.cambiato)); }
    copia.quando = sospeso.quando ?? copia.quando;
  } else if (sospeso) alSicuro.add(id);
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
async function finito(id: string, s: Sincro) {
  if (sincri.get(id) !== s) return;
  if (s.fermo === null) avvisatoOffline = false;
  if (s.daTenere) await alRiparo(id, s);   // con le risposte arrivate finora, i conflitti e le modifiche da correggere
  // Il server ha tutto. La copia per quando non c'è rete però è ancora quella di prima: finché non è aggiornata, qui resta com'è adesso
  else if (alSicuro.delete(id) || scoperti.delete(id)) {
    scoperti.delete(id);
    daRiconciliare.set(id, {});
    await tieni(mio, id, { ...s.ripresa(), versione: versioni.get(id)!, confermato: true, quando: Date.now() });
  }
  if (daRiconciliare.has(id)) {   // anche alla fine di un giro a vuoto: mentre girava, la riconciliazione si era tirata indietro
    clearTimeout(attese.get(id));
    attese.set(id, setTimeout(() => void riconcilia(id), 2000));
  }
  striscia();
  if (daRicaricare.has(id)) void ricarica(id);
}

// ---- Mandato e confermato, ma la copia sul telefono è vecchia: ogni viaggio ha il suo giro, e finisce solo quando la copia riletta è quella nuova
const daRiconciliare = new Map<string, object>(), attese = new Map<string, ReturnType<typeof setTimeout>>(), riconciliando = new Set<string>();
async function riconcilia(id: string) {
  const s = sincri.get(id), giro = daRiconciliare.get(id);
  if (!s || !giro || s.daTenere || riconciliando.has(id)) return;
  riconciliando.add(id);
  try {
    const r = await aggiornaCopia(mio, `/api/trips/${id}/tutto`, viaggioBuono);
    if (r.fuori) return void fuori(id);
    if (daRiconciliare.get(id) !== giro || sincri.get(id)?.daTenere) return;   // intanto hai cambiato altro: ci pensa il giro dopo
    if (r.stato === "aggiornata" || r.stato === "senza postino") {
      daRiconciliare.delete(id);
      await scorda(mio, id);
    }
    // È solo l'eco di quello che ho mandato io? Allora lo schermo è già giusto
    if (r.dati && sincri.get(id) === s && new Sincro(daServer(r.dati, mio), chiedi).impronta() === s.impronta()) versioni.set(id, String(r.dati.trip.cambiato));
  } finally {
    riconciliando.delete(id);
    striscia();
  }
  void controlla();
}
const riconciliaTutti = () => { for (const id of daRiconciliare.keys()) void riconcilia(id); };

// ---- A che punto sono le modifiche
function statoDi(id: string) {
  const s = sincri.get(id);
  if (!s) return "";
  if (scoperti.has(id) && s.quante) return "Modifica non salvata · Tieni aperta questa pagina";
  if (s.conflitti.size) return "Ci sono due versioni di questa modifica";
  if (s.bozze.size) return "Correggi la modifica";
  if (s.fermo !== null && s.quante) return "Salvato su questo dispositivo · Da inviare";
  return s.quante ? (alSicuro.has(id) ? "Sto salvando" : "Salvataggio in corso") : copia.quando || daVerificare.has(id) ? "Dati salvati su questo dispositivo" : "Sincronizzato";
}
// La striscia in alto c'è solo se c'è qualcosa da sapere: una copia, modifiche ferme, una scelta da fare
function striscia() {
  void K.guardaMancanti?.();
  const el = document.querySelector<HTMLElement>("#offline");
  if (!el) return;
  const tutti = [...sincri], conta = (f: (s: Sincro) => number) => tutti.reduce((n, [, s]) => n + f(s), 0);
  const quando = copia.quando && `Offline · dati ${new Date(copia.quando).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
  const ferme = conta((s) => (s.fermo === null ? 0 : s.quante - s.conflitti.size)), scelte = conta((s) => s.conflitti.size), bozze = conta((s) => s.bozze.size);
  const nonSalvate = tutti.some(([id, s]) => scoperti.has(id) && s.quante);
  const bottone = (fai: string, t: string) => `<button type="button" class="striscia-fai" data-do="${fai}">${t}</button>`;
  const pezzi = [
    quando || ((!navigator.onLine || (ferme && tutti.some(([, s]) => s.fermo === 0))) && "Offline"),
    nonSalvate ? "Modifica non salvata · Tieni aperta questa pagina" : ferme > 0 && (ferme === 1 ? "1 modifica da inviare" : `${ferme} modifiche da inviare`),
    senzaCopia.has(`/api/trips/${stato.selected}/tutto`) ? (daRiconciliare.has(stato.selected) ? "Salvato. Senza rete vedi la versione di prima" : "Memoria piena: il viaggio non è stato salvato per l'uso senza rete")
      : ["/api/me", "/api/trips"].some((u) => senzaCopia.has(u)) && "Memoria piena: senza rete Kippu potrebbe non aprirsi",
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

// Da qui questa pagina non scrive e non manda più niente per quel viaggio
function scollega(id: string) {
  clearTimeout(attese.get(id));
  sincri.get(id)?.ferma();
  for (const m of [sincri, attese, versioni, daRiconciliare, daVerificare]) m.delete(id);
  for (const m of [alSicuro, scoperti, daRicaricare]) m.delete(id);
  const i = stato.trips.findIndex((t) => t.id === id);
  if (i >= 0) stato.trips.splice(i, 1);
}
const lascia = () => { for (const id of [...sincri.keys()]) { clearTimeout(attese.get(id)); sincri.get(id)!.ferma(); } sincri.clear(); };
// Un viaggio che hai lasciato, eliminato, o da cui ti hanno tolto: si ferma tutto, poi si toglie tutto quello che c'è su questo dispositivo. Un posto solo per i tre casi
async function togliViaggio(id: string) {
  const T = stato.trips.find((t) => t.id === id), file = T?.books ? fileDi(T).map((f) => f.id) : [];
  segnaVia(id);
  scollega(id);
  canale?.postMessage({ chi: mio, via: id });
  await pulisciViaggio(mio, id, file, () => scordaViaggio(mio, id));
  scordaNonVoluti(file);
  for (const k of ["kippu-piano-", "kippu-vista-", "kippu-fuso-"]) localStorage.removeItem(k + id);
  if (localStorage.getItem(ULTIMO) === id) localStorage.removeItem(ULTIMO);
  for (const c of creazioni(mio)) if (c.id === id) finita(mio, c.codice);
}
function tornaAllElenco(id: string, detto: string) {
  if ((window as any).KIPPU && stato.selected !== id) { avvisa(detto); return void K.aggiorna?.(); }   // stavi guardando un altro viaggio: non ci si muove
  sessionStorage.setItem(AVVISO, detto);
  location.assign("/");
}
const fileDi = (T: Viaggio): { id: string }[] => [...T.docs, ...[...T.books, ...(T.nascoste?.books ?? [])].flatMap((b: any) => b.files ?? [])];
// Kippu dice che il viaggio non è più tuo, o non c'è più. Lo possono dire in tre insieme (il postino, il controllo, un salvataggio): si fa una volta
const uscendo = new Set<string>();
async function fuori(id: string) {
  if (uscendo.has(id)) return;
  uscendo.add(id);
  await togliViaggio(id);
  tornaAllElenco(id, "Non hai più accesso a questo viaggio");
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
    // Spesso è solo l'eco di una modifica tua, o la copia con cui si è aperto era già buona: lo schermo è giusto
    const aperto = daVerificare.get(id), uguale = aperto ? aperto.dati === JSON.stringify(dati) : nuovo.s.impronta() === s.impronta();
    daRicaricare.delete(id);
    daVerificare.delete(id);
    if (!s.daTenere && uguale) versioni.set(id, nuovo.versione);
    else {
      K.aggiorna?.(metti(nuovo));
      void scaricaBiglietti();
      if (chi && !chi.tu && chi.nome) avvisa(`${chi.nome} ha aggiornato il viaggio`);
      if (nuovo.s.daTenere) await alRiparo(id, nuovo.s);
      if (nuovo.s.inMoto) void spedisci(id);
    }
    striscia();
  } catch (e) {
    if ((e as ErroreServer).fuori) void fuori(id);
  }
}

// ---- I cambiamenti dei compagni
let controllando = false;
const LENTO = 4_000;   // come ASPETTA nel postino (public/sw.js): da qui in poi si dice che i dati sono quelli salvati
// true = quello sullo schermo è quello del server
async function controlla(): Promise<boolean> {
  const id = stato.selected, s = sincri.get(id);
  if (!s || controllando || document.hidden || s.inMoto || K.occupato?.()) return false;
  controllando = true;
  const quando = daVerificare.get(id)?.quando, dillo = () => { if (quando && stato.selected === id && !K.occupato?.()) { copia.quando = quando; striscia(); } }, tardi = setTimeout(dillo, LENTO);
  try {
    const c = await chiediFresco<{ cambiato: string; tu: boolean; nome: string }>(`/api/trips/${id}/cambiato`);
    // La data dice solo se sono cambiate le righe: i nomi dei compagni e i cambi no. Appena aperti, il viaggio si riprende comunque
    const altro = c.cambiato !== versioni.get(id);
    if (altro || quando || daRicaricare.has(id)) await ricarica(id, altro ? c : undefined);
    if (altro) K.altriHannoCambiato?.();
    if (daRicaricare.has(id)) { dillo(); return false; }
    return true;
  } catch (e) {
    if ((e as ErroreServer).fuori) void fuori(id);
    else dillo();
    return false;
  } finally {
    clearTimeout(tardi);
    controllando = false;
  }
}

// Solo se lo dice Kippu: senza rete, o con un guasto, non si sa
const nonPiuMio = (id: string) => chiediFresco(`/api/trips/${id}/cambiato`).then(() => false, (e: ErroreServer) => !!e.fuori);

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
  controlli,
  marchio: MARCHIO,
  ricordaTema(t: string) { try { localStorage.setItem(TEMA, t); } catch { /* memoria negata: al prossimo avvio si parte dal tema del telefono */ } },
  ricorda,
  risorse: { icons, citta, atlas, valigia, quest, guida, salvataggi, piani, base, biglietti, programma, spese, moduli, carte, kippu, css: document.querySelector<HTMLLinkElement>("link[rel=stylesheet]")!.href },
  salva(T: Viaggio) {
    separa(T);
    void spedisci(T.id);
  },
  offline: () => avvisatoOffline || !!copia.quando || !navigator.onLine,   // "Salvato" non basta: la modifica è solo sul telefono
  libero: () => { if (daRicaricare.has(stato.selected)) void ricarica(stato.selected); else void controlla(); },
  riprova: () => sincri.forEach((_, id) => void spedisci(id)),
  statoDi: (T: Viaggio) => ({ testo: statoDi(T.id), quante: sincri.get(T.id)?.quante ?? 0, copia: copia.quando, scoperte: scoperti.has(T.id) }),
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
  async apri(id: string, subito = false) {
    const T = metti(await leggi(id, subito).catch((e: ErroreServer) => { if (e.fuori) void fuori(id); throw e; })), c = creazioni(mio).find((x) => x.id === id);
    if (c) {   // è la prima volta che si apre dopo la creazione: ci va la copertina scelta, e il nome se l'avevi corretto
      completa(T, c);
      if (modulo?.codice === c.codice && modulo.foto) T.picture = modulo.foto;
      finita(mio, c.codice);
      K.salva(T);
    }
    return T;
  },
  scelto(id: string) {
    ricorda(ULTIMO, id);
    void scaricaBiglietti();
  },
  // ---- Le copie per quando non c'è rete
  disponibile: async (f: { id: string }) => (await copiaDi(mio, f)).stato === "pronto",
  copia: (f: { id: string }) => copiaDi(mio, f),
  salvaCopia: (f: { id: string }, T: Viaggio) => salvaCopia(mio, f, T.id),
  togliCopia: (f: { id: string }) => togliCopia(mio, f),
  prontezza: (T: Viaggio) => prontezza(mio, T.id, versioni.get(T.id)),
  // Scarica di nuovo quello che serve per riaprire l'app su questo viaggio, e la mappa di riserva. Dice com'è andata rileggendo, non da come ha risposto la rete
  async preparaDati(T: Viaggio) {
    await accendiPostino().catch(() => {});   // la prima volta può non essersi installato: la rete era caduta a metà
    const dettaglio = `/api/trips/${T.id}/tutto`, falliti = new Set<string>();
    await Promise.all(["/api/me", "/api/trips", dettaglio].map(async (u) => {
      const r = await aggiornaCopia(mio, u, u === dettaglio ? viaggioBuono : undefined);
      if (r.fuori) void fuori(T.id);
      if (r.stato !== "aggiornata") falliti.add(u);
    }));
    return prontezza(mio, T.id, versioni.get(T.id), falliti, await chiediApp("prepara").catch(() => undefined));
  },
  async crea(d: { name: string; start: string; end: string; design: string; picture: string }, chi?: unknown) {
    if (!modulo || modulo.chi !== chi) modulo = { chi, codice: crypto.randomUUID(), foto: "" };
    modulo.foto = d.picture;
    // Se il telefono non lascia segnare la richiesta non si manda: persa la risposta, non si saprebbe più se il viaggio c'è. Già creato, invece, resta solo da aprirlo
    const prima = creazioni(mio).find((c) => c.codice === modulo!.codice);
    if (!segna(mio, modulo.codice, { name: d.name, start: d.start, end: d.end }, d.design) && !prima?.id) {
      if (!prima) finita(mio, modulo.codice);
      throw new ErroreServer("Non c’è spazio: liberane un po’ e riprova.", 0);
    }
    return K.riprendiCreazione(modulo.codice);
  },
  creazione: () => incerte(mio).at(-1),   // una creazione di cui si è persa la risposta: kippu.js chiede che farne
  lasciaCreazione: (codice: string) => finita(mio, codice),
  // Finché non c'è l'id si rimanda la stessa richiesta; quando c'è, resta solo da aprirlo
  riprendiCreazione(codice: string): Promise<Viaggio> {   // due tocchi, una richiesta
    if (!inCreazione.has(codice)) inCreazione.set(codice, creaEApri(codice).finally(() => inCreazione.delete(codice)));
    return inCreazione.get(codice)!;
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
    ricorda(PIANO + T.id, piano);
  },
  creaPiani(T: Viaggio, nomi: Nomi) {
    creaPiani(T, nomi);
    ricorda(PIANO + T.id, T.piano);
  },
  aperti, cose, archiviaPiani: (T: Viaggio, quali: Piano) => { archiviaPiano(T, quali); ricorda(PIANO + T.id, T.piano); },
  riprendiPiano: (T: Viaggio, piano: Piano) => { riprendiPiano(T, piano); ricorda(PIANO + T.id, T.piano); },
  eliminaPiano,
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
  // SideQuest (quest.js): la partita sta sul server. Una copia vecchia non va bene: la missione può essere già compiuta
  quest: (T: Viaggio) => chiediFresco(`/api/trips/${T.id}/quest`),
  questFai: (T: Viaggio, mossa: object) => chiedi(`/api/trips/${T.id}/quest`, "POST", mossa),
  questScrivi: (T: Viaggio, citta: string) => chiedi(`/api/trips/${T.id}/quest/prepara`, "POST", { citta }),
  mappa,
  // L'atlante serve solo senza rete: si mette da parte con calma, una volta, dopo che la mappa si è aperta davvero
  atlanteDaParte: () => { setTimeout(() => void fetch(atlas).catch(() => {}), 6000); },
  // I file della mappa (kippu/mappa-*.js): in ordine, perché ognuno usa quelli prima. La libreria che disegna arriva dopo, e senza di lei l'elenco funziona lo stesso
  mappaPezzi: () => (pezziMappa ??= (async () => {
    anticipaMappa();
    const vestita = stileMappa();
    K.giro = await import("./lib/giro");
    // Gli script classici definiscono costanti globali. Dopo un'interruzione si riparte
    // dal primo file mancante, senza rieseguire quelli già attivi.
    while (prossimoPezzo < FILE_MAPPA.length) {
      await carica(FILE_MAPPA[prossimoPezzo]);
      prossimoPezzo++;
    }
    if (!await vestita) throw new Error("Stile della mappa non disponibile");
  })().catch((e) => { pezziMappa = undefined; throw e; })),
  // `vivo` = si parte da dove ti trovi adesso: il punto va nel corpo, perché gli indirizzi delle richieste il server se li annota
  mappaApi: (via: string, vivo = false) => { const [che, dati] = via.split("?"); return vivo ? chiedi(`/api/mappa/${che}`, "POST", Object.fromEntries(new URLSearchParams(dati))) : chiediFresco(`/api/mappa/${via}`); },
  // Le foto dei luoghi (server/src/foto.ts). `che`: niente = le schede, "galleria", "cerca"
  foto: (dati: object, segnale?: AbortSignal, che = "") => chiedi(`/api/foto${che && "/" + che}`, "POST", dati, undefined, segnale),
  // Hot Pepper, solo Giappone. raggio: 1 = 300 m … 5 = 3 km
  ristoranti: ([lat, lng]: [number, number], raggio: number, caffe: boolean) => chiediFresco(`/api/ristoranti?lat=${lat.toFixed(3)}&lng=${lng.toFixed(3)}&raggio=${raggio}${caffe ? "&genere=G014" : ""}`),
  // Quello che la mappa tiene su questo dispositivo: strade già viste, cartine scaricate, passeggiate. È di questa persona e si cancella uscendo
  dispensa: { leggi: (k: string) => get(`kippu-mappa|${mio}|${k}`), scrivi: (k: string, v: unknown) => set(`kippu-mappa|${mio}|${k}`, v) },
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
  // I posti che Gemini trova in un video: { posti: [{ nome, zona, citta }], muto: non si è potuta ascoltare la voce }
  async video(T: Viaggio, files: File[], descrizione: string, link: string) {
    const { corpo, muto } = await fotogrammi(files, descrizione, link);
    return { muto, posti: (await chiedi<{ posti: { nome: string; zona: string; citta: string }[] }>(`/api/trips/${T.id}/idee/video`, "POST", corpo)).posti };
  },
  async profilo(nuovo: object) {
    profilo = await chiedi("/api/me", "PUT", { ...profilo, ...nuovo });
    Object.assign(K.io, { nome: profilo.nome, cognome: profilo.cognome });
  },
  ammesso: () => profilo?.ammesso !== false || stato.trips.length > 0,   // chi non è mai entrato con un invito non può creare viaggi
  notifiche: async (dettagli = false) => (await import("./lib/notifiche")).attivaNotifiche(dettagli),
  togliNotifiche: () => scollegaNotifiche(),
  notificheAttive: () => !!localStorage.getItem("kippu-notifiche"),
  notificheIncerte: () => !!localStorage.getItem(INCERTE),
  // Le modifiche che si perderebbero uscendo adesso: di questa scheda, delle altre e di quelle chiuse. La stessa riga in due schede conta una volta
  // shortcut: di un'altra scheda si conta quello che ha scritto sul telefono; se il telefono è pieno lo sa solo lei, e lo dice nella sua striscia
  async soloQui() {
    const righe = new Set<string>(), scelte = new Set<string>();
    const conta = (id: string, s: Sincro) => { for (const k of s.soloQui.righe) righe.add(`${id}|${k}`); for (const k of s.soloQui.scelte) scelte.add(`${id}|${k}`); };
    for (const [id, s] of sincri) conta(id, s);
    for (const { id, s } of await sospesiAltrove(mio, (x) => sincri.has(x))) conta(id, new Sincro(s.T, chiedi, {}, s));
    for (const c of incerte(mio)) righe.add(c.codice);
    return { quante: righe.size, scelte: scelte.size };
  },
  // Prova a mandare tutto, anche dalle altre schede. Finisce quando resta solo quello che aspetta te, o quando si vede che non parte
  async sincronizza() {
    canale?.postMessage({ chi: mio, manda: true });
    for (const id of await viaggiSospesi(mio)) if (!sincri.has(id) && stato.trips.some((t) => t.id === id)) await K.apri(id).catch(() => {});
    for (const s of sincri.values()) s.nonAspettare();
    await Promise.all([...sincri.keys()].map(spedisci));
    for (let giri = 0; giri < 10; giri++) {   // le altre schede: si guarda quello che hanno ancora scritto
      const { quante, scelte } = await K.soloQui();
      if (quante <= scelte || [...sincri.values()].some((s) => s.fermo !== null)) return;
      await new Promise((ok) => setTimeout(ok, 500));
    }
  },
  // Prima la revoca. Se non riesce ci si ferma qui: su questo dispositivo non è stato toccato niente
  async esciOvunque() {
    const fatto = await chiedi<{ notifiche?: boolean }>("/api/me/esci-ovunque", "POST", {});
    await K.esci(!!fatto?.notifiche);
  },
  // Su questo telefono non resta niente di tuo: né copie, né modifiche, né notifiche. Nessun passo può fermare i successivi: quello che non riesce si ritenta alla prossima apertura
  async esci(notificheGia = false) {
    lascia();
    const { server, telefono } = await scollegaNotifiche(notificheGia);
    sessionStorage.removeItem("kippu-bozza");
    localStorage.removeItem("kippu-sessione");   // da qui nessuna scheda e nessuna risposta in ritardo scrive più niente (sospesi.ts, copie.ts)
    const pulito = await entro(svuotaTutto(mio), false);
    for (const k of Object.keys(localStorage)) if (k.startsWith("kippu-")) localStorage.removeItem(k);
    if (!server && !telefono) ricorda(INCERTE, "1");
    if (!pulito) ricorda(DA_PULIRE, mio);
    try {
      await esci();
    } finally {
      canale?.postMessage({ chi: mio, uscita: true });
      location.assign("/");
    }
  },
  async eliminaAccount() {
    await chiedi("/api/me", "DELETE");
    await K.esci(true);
  },
  async nuovoLink(T: Viaggio) {
    const { invito, scade } = await chiedi<{ invito: string; scade: string }>(`/api/trips/${T.id}/nuovo-link`, "POST", {});
    Object.assign(T, { invito, invitoScade: scade });
  },
  async togli(T: Viaggio, id: string) {
    const io = T.people[0].id === id;
    // La risposta di prima si era persa? Se il viaggio non è più mio, è già fatto
    await chiedi(`/api/members/${id}`, "DELETE").catch(async (e: ErroreServer) => { if (!io || e.stato !== 404 || !(await nonPiuMio(T.id))) throw e; });
    if (io) await togliViaggio(T.id);
    else await ricarica(T.id);
  },
  async eliminaViaggio(T: Viaggio) {
    await chiedi(`/api/trips/${T.id}`, "DELETE").catch((e: ErroreServer) => { if (!e.fuori) throw e; });
    await togliViaggio(T.id);
  },
};

const inCreazione = new Map<string, Promise<Viaggio>>();
async function creaEApri(codice: string): Promise<Viaggio> {
  const c = creazioni(mio).find((x) => x.codice === codice);
  if (!c) {   // cancellata dal telefono, o finita da un'altra scheda: con un codice nuovo ne nascerebbero due
    const elenco = await chiediFresco<any[]>("/api/trips").catch(() => null);
    for (const r of elenco ?? []) if (!stato.trips.some((t) => t.id === String(r.id))) stato.trips.push(inElenco(r));
    K.aggiorna?.();
    throw new ErroreServer(elenco ? "Non trovo più questa richiesta. Guarda nell'elenco se il viaggio c'è già, prima di crearne un altro." : "Non trovo più questa richiesta, e senza rete non so se il viaggio c'è già. Riprova con la rete.", 0);
  }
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
    if ((e as ErroreServer).fuori) { finita(mio, codice); throw e; }
    throw Object.assign(new ErroreServer("Viaggio creato. Riprova ad aprirlo: intanto è nell'elenco.", (e as ErroreServer).stato), { creato: true });
  }
}

async function svuotaMappa(uid: string) {
  await delMany((await keys<string>()).filter((k) => String(k).startsWith(`kippu-mappa|${uid}|`))).catch(() => {});
  for (const k of ["kippu-cartine", "kippu-foto"]) await globalThis.caches?.delete(k);
}
const DA_PULIRE = "kippu-da-pulire";   // di chi è rimasto qualcosa dopo un'uscita
async function svuotaTutto(uid: string) {
  await inOrdine("exclusive", () => scordaTutto(uid));
  await svuotaCopie();
  await svuotaMappa(uid);
  return !(await viaggiSospesi(uid)).length;
}

// ---- Avvio
let contorni: Promise<void> | undefined, pezziMappa: Promise<void> | undefined;
let prossimoPezzo = 0, stilePronto: Promise<boolean> | undefined;
function stileMappa() {
  return stilePronto ??= new Promise<boolean>((ok) => {
    const stile = Object.assign(document.createElement("link"), { rel: "stylesheet", href: mappaCss });
    stile.onload = () => ok(true);
    stile.onerror = () => { stile.remove(); stilePronto = undefined; ok(false); };
    document.head.append(stile);
  });
}
// I pezzi dell'interfaccia si scaricano mentre si controlla chi sei, non dopo
const INTERFACCIA = [base, biglietti, programma, spese, moduli, carte, kippu];   // in quest'ordine: l'ultimo avvia l'app
for (const href of [icons, citta, valigia, quest, guida, salvataggi, piani, ...INTERFACCIA]) document.head.append(Object.assign(document.createElement("link"), { rel: "preload", as: "script", href }));
const FILE_MAPPA = [mappaBase, mappaCartina, mappaPannello, mappaStrada, mappaFoto, mappaViste, mappaPezzi, mappaSchede, mappaCerca, mappaConsigli, mappaRicordi, mappaOffline, mappaComandi];
let anticipata = false;
function anticipaMappa() {
  if (anticipata) return;
  anticipata = true;
  for (const f of FILE_MAPPA) chiediPrima(f, { rel: "preload", as: "script" });
  chiediPrima(mappaCss, { rel: "preload", as: "style" });
  scalda();
}
// Chi apre l'app direttamente sulla mappa (o sul Programma, che ne ha una piccola) non aspetta i dati del viaggio per cominciare
if (/^\/trips\/\d+\/(mappa|programma)/.test(location.pathname)) anticipaMappa();
const carica = (src: string) => new Promise<void>((ok, no) => {
  const s = document.createElement("script");
  s.src = src;
  s.async = false;   // partono insieme ma girano nell'ordine in cui sono chiesti
  s.onload = () => ok();
  s.onerror = () => { s.remove(); no(new Error("Non riesco a caricare Kippu: controlla la connessione.")); };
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
  const sporco = localStorage.getItem(DA_PULIRE);
  if (sporco && await entro(svuotaTutto(sporco), false)) localStorage.removeItem(DA_PULIRE);
  if (localStorage.getItem(INCERTE)) await spegniDaFuori();
  const codice = location.pathname.match(/^\/invito\/([^/]+)/)?.[1], chiEra = localStorage.getItem(CHI);
  let risposto = false;
  const risponde = new Promise<User | null>((ok) => { const smetti = onAuthStateChanged(auth, (u) => { smetti(); risposto = true; intanto.uid = undefined; ok(u); }); });
  // Firebase a ogni apertura richiede chi sei, e con una rete che non risponde ci mette anche mezzo minuto. Se tarda si apre per chi c'era: la sua copia c'è solo se non è uscito.
  // Quando risponde, se non sei tu la pagina si ricarica (più sotto)
  const chiCera = new Promise<{ uid: string; photoURL?: string | null }>((ok) => setTimeout(async () => { if (!codice && chiEra && await leggiCopia(chiEra, "/api/trips").catch(() => null) && !risposto) ok({ uid: intanto.uid = chiEra }); }, 500));
  let utente = utenteLocale ?? await Promise.race([risponde, chiCera]);
  if (!utente) {
    await globalThis.caches?.delete("kippu-dati");   // una scatola di una volta, rimasta dopo un'uscita: non è di nessuno
    await accesso();
    utente = auth.currentUser!;
  }
  mio = utente.uid;
  // Le copie per quando non c'è rete sono di chi è entrato per ultimo: se sei un altro, si buttano
  if (localStorage.getItem(CHI) !== mio) {
    await svuotaCopie(mio);
    if (localStorage.getItem(CHI)) await svuotaMappa(localStorage.getItem(CHI)!);
    if (localStorage.getItem(CHI)) await spegniDaFuori();   // chi c'era prima non è uscito da qui: le notifiche erano sue
    localStorage.removeItem(ULTIMO);
    localStorage.removeItem("kippu-sessione");
    sessionStorage.removeItem("kippu-bozza");
  }
  ricorda(CHI, mio);
  apriSessione();
  await apriScatola(mio);   // la scatola c'è solo mentre sei dentro: dopo l'uscita il postino non può rifarla
  await travasaCopie(mio).catch(() => {});
  // Se esci (o cambi account) da un'altra scheda, questa non deve restare con i tuoi viaggi
  if (!utenteLocale) onAuthStateChanged(auth, (u) => { if (u?.uid !== mio) location.reload(); });

  // Il viaggio è già sul telefono: si apre con quello, e il server si sente dopo. Con qualcosa ancora da mandare, o se l'indirizzo è di un viaggio nuovo, si chiede prima
  const [miaCopia, elencoCopia, sospesi] = codice ? [] : await Promise.all([datiInCopia<any>(mio, "/api/me"), datiInCopia<any[]>(mio, "/api/trips"), viaggiSospesi(mio)]);
  const cercato = location.pathname.match(/^\/trips\/(\d+)/)?.[1], righe = Array.isArray(elencoCopia?.dati) ? elencoCopia.dati : [];
  const subito = typeof miaCopia?.dati.email === "string" && !sospesi!.length && !creazioni(mio).length && (cercato ? righe.some((r) => String(r.id) === cercato) : righe.length > 0);
  const [io, elenco] = subito ? [miaCopia.dati, elencoCopia!] : await Promise.all([chiedi<any>("/api/me").catch(accountAMeta), codice ? null : chiediConCopia<any[]>("/api/trips").catch((e) => { if (e.stato === 410) return { dati: [], copia: true }; throw e; })]);
  sonoIo(io, utente.photoURL);

  const daInvito = codice ? await invito(decodeURIComponent(codice)) : null;
  if (codice) sonoIo(await chiedi("/api/me").catch(() => io), utente.photoURL);   // con l'invito ora può creare viaggi: il profilo letto prima non lo sa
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
  if (!vecchio) await togliIPersi(dati);
  const primo = primoDaAprire(daInvito);
  await Promise.all([primo && K.apri(primo.id, subito).catch((e: ErroreServer) => (e.fuori ? new Promise<never>(() => {}) : Promise.reject(e))).then((T: Viaggio) => (stato.selected = T.id)), carica(icons), carica(citta), carica(valigia), carica(quest), carica(guida), carica(salvataggi), carica(piani)]);
  if (primo) K.scelto(primo.id);
  (window as any).KIPPU = K;
  await Promise.all(INTERFACCIA.map(carica));
  const daDire = sessionStorage.getItem(AVVISO);
  sessionStorage.removeItem(AVVISO);
  if (daDire) avvisa(daDire);
  striscia();

  if (subito) void sentiIlServer(risponde);
  void copertine();
  let battito = 0;
  setInterval(() => {   // un viaggio finito non cambia quasi più: si guarda una volta al minuto
    const T = stato.trips.find((t) => t.id === stato.selected), finito = !!T && T.end < new Date().toISOString().slice(0, 10);
    if (++battito % (finito ? 6 : 1) === 0) void controlla();
    if (battito % 6 === 0) riconciliaTutti();
  }, CONTROLLA_OGNI);
  document.addEventListener("visibilitychange", () => { riconciliaTutti(); void controlla(); });   // anche quando l'app va dietro: è l'ultimo momento buono
  for (const e of ["online", "offline"]) window.addEventListener(e, striscia);
  window.addEventListener("online", () => { K.riprova(); riconciliaTutti(); void controlla(); });
  // Avvisa solo se qualcosa non è ancora né partito né scritto sul telefono
  window.addEventListener("beforeunload", (e) => { if ([...sincri].some(([id, s]) => s.daTenere && !alSicuro.has(id)) || K.moduloModificato?.()) e.preventDefault(); });
  // Le modifiche rimaste dall'ultima volta, anche dei viaggi che non hai riaperto
  for (const id of await viaggiSospesi(mio)) {
    if (!stato.trips.some((t) => t.id === id)) continue;   // se non è più mio l'ho già tolto prima; se non lo so, non si butta
    if (sincri.has(id) || (await K.apri(id).then(() => true, () => false))) void spedisci(id);
  }
  K.daDecidere?.(stato.selected);
  riconciliaTutti();
  if (!vecchio) await pota();
  await archivia();
}
const pota = () => potaCopie(mio, new Map(stato.trips.filter((t) => t.books && sincri.has(t.id)).map((t) => [t.id, fileDi(t).map((f) => f.id)])));
function sonoIo(io: any, foto: string | null = null) {
  profilo = io;
  stato.theme = ({ chiaro: "light", scuro: "dark" } as Record<string, string>)[profilo.tema] ?? "auto";
  K.io = { nome: profilo.nome, cognome: profilo.cognome, email: profilo.email, foto };
}
async function copertine() {
  const prima = stato.trips.map((t) => [t, t.picture] as const);
  await Promise.all(stato.trips.map(conFoto));
  if (prima.some(([t, p]) => t.picture !== p) && !K.occupato()) K.aggiorna();
}
// Quello che c'è qui di un viaggio che l'elenco fresco non ha più: prima di buttare si chiede, perché un'altra scheda può averlo appena creato
async function togliIPersi(righe: any[]) {
  const miei = new Set(righe.map((r) => String(r.id)));
  for (const id of new Set([...await viaggiInCopia(mio), ...await viaggiSospesi(mio), ...stato.trips.map((t) => t.id)])) if (!miei.has(id) && await nonPiuMio(id)) await (id === stato.selected ? fuori(id) : togliViaggio(id));
}
// Aperto con quello che c'era sul telefono: adesso si guarda che cosa è cambiato, e si sistema solo quello
async function sentiIlServer(risponde: Promise<User | null>) {
  const giusto = controlla(), prima = JSON.stringify([profilo, stato.trips.map((t) => t.id)]);
  try {
    const [io, righe] = await Promise.all([chiediFresco<any>("/api/me"), chiediFresco<any[]>("/api/trips")]);
    sonoIo(io, (await risponde)?.photoURL);
    let nuovi = false;
    for (const r of righe) {
      const nuovo = inElenco(r), i = stato.trips.findIndex((t) => t.id === nuovo.id), c = stato.trips[i];
      if (c && (sincri.has(c.id) || ["name", "start", "end", "design", "fotoV"].every((k) => c[k] === nuovo[k]))) continue;   // quello aperto lo guarda `controlla`
      if (c) stato.trips[i] = nuovo; else stato.trips.push(nuovo);
      nuovi = true;
    }
    await togliIPersi(righe);
    if ((nuovi || JSON.stringify([profilo, stato.trips.map((t) => t.id)]) !== prima) && !K.occupato()) K.aggiorna();
    if (nuovi) await copertine();
    if (await giusto) await pota();
  } catch (e) {
    if ((e as ErroreServer).stato !== 410) return;   // senza rete si riprova da soli, come sempre
    await svuotaCopie();   // l'account è stato eliminato: senza copie, riaprendo si arriva a «Manca un passaggio»
    location.reload();
  }
}

// Il postino-archivista (public/sw.js): così l'app si apre anche senza rete. Solo online: in sviluppo darebbe copie vecchie.
// La prima volta si accende dopo che i pezzi sono già arrivati: glieli faccio mettere da parte adesso
const CON_POSTINO = import.meta.env.PROD && "serviceWorker" in navigator;
async function accendiPostino() {
  if (!CON_POSTINO) return false;
  const postino = await navigator.serviceWorker.register("/sw.js"), nuovo = postino.installing;
  // Se la sua versione non arriva intera non si installa: ci si riprova alla prossima apertura, o con «Prepara»
  if (!postino.active && nuovo) await new Promise<void>((ok) => nuovo.addEventListener("statechange", () => { if (["activated", "redundant"].includes(nuovo.state)) ok(); }));
  const cambia = new Promise((ok) => navigator.serviceWorker.addEventListener("controllerchange", ok, { once: true }));
  // Un postino nuovo aspetta. Qui la pagina si è appena aperta e non c'è niente di scritto a metà: può prendere servizio.
  // Finché non comanda lui non si parla con quello vecchio: ogni messaggio lo terrebbe sveglio
  if (postino.waiting && !K.occupato?.() && !K.moduloModificato?.()) {
    postino.waiting.postMessage("subito");
    await entro(cambia, undefined);
  }
  if (postino.active && !navigator.serviceWorker.controller) await entro(cambia, undefined);
  return !!navigator.serviceWorker.controller;
}
// La mappa si prepara mentre l'app non fa altro: così al tocco c'è già. Non a chi risparmia dati o ha una rete minima
function preparaMappa() {
  const rete = (navigator as any).connection;
  if (!stato.selected || rete?.saveData || /2g/.test(rete?.effectiveType ?? "")) return;
  // Accenderla blocca un decimo di secondo su un telefono lento: si aspetta che nessuno stia toccando o scorrendo
  let toccato = 0;
  const tocca = () => { toccato = performance.now(); }, gesti = ["pointerdown", "scroll", "keydown", "wheel"], opzioni = { passive: true, capture: true };
  for (const g of gesti) window.addEventListener(g, tocca, opzioni);
  const prova = () => {
    // L'utente può aver iniziato a scorrere mentre attendevamo il momento libero.
    if (!pezziMappa && (document.hidden || toccato && performance.now() - toccato < 1200)) {
      setTimeout(attendi, 400);
      return;
    }
    for (const g of gesti) window.removeEventListener(g, tocca, opzioni);
    if (!pezziMappa && stato.selected) void K.anticipaMappa();
  };
  const attendi = () => (window.requestIdleCallback ?? setTimeout)(prova);
  attendi();
}
async function archivia() {
  if (!(await accendiPostino())) return preparaMappa();
  const usati = performance.getEntriesByType("resource").map((r) => new URL(r.name)).filter((u) => u.origin === location.origin && u.pathname.startsWith("/assets/")).map((u) => u.pathname);
  await chiediApp("riordina", [...new Set(usati)]).catch(() => {});
  preparaMappa();   // adesso i suoi pezzi sono già qui: prima si scaricherebbero due volte, e con la rete lenta si sente
  // Anche i dati: alla prima visita sono arrivati prima del postino. Richiesti di nuovo, li mette da parte lui
  await navigator.storage?.persist?.().catch(() => false);   // chiede al browser di non buttare le copie quando manca spazio
  const id = stato.selected;
  for (const u of ["/api/me", "/api/trips", ...(id ? [`/api/trips/${id}/tutto`] : [])]) if (!(await leggiCopia(mio, u))) await chiediFile(u).catch(() => {});
  await scaricaBiglietti();
}

// I file dei biglietti si scaricano prima che servano: in stazione la rete può non esserci. Uno alla volta, e non col risparmio dati.
// I documenti no: quelli li scegli tu
let scaricando = false, ancora = false;   // ancora: mentre scaricava l'elenco è cambiato, si rifà un giro
async function scaricaBiglietti() {
  const T = stato.trips.find((t) => t.id === stato.selected);
  if (scaricando) { ancora = true; return; }
  if (!T?.books || !navigator.serviceWorker?.controller || (navigator as any).connection?.saveData) return;
  scaricando = true;
  try {
    for (const f of T.books.flatMap((b: any) => b.files ?? [])) {
      if (nonVoluto(f) || (await copiaDi(mio, f)).stato === "pronto") continue;
      if (["rete", "spazio"].includes(await salvaCopia(mio, f, T.id))) break;
    }
  } finally {
    scaricando = false;
  }
  if (ancora) { ancora = false; await scaricaBiglietti(); }
}

avvia().catch((e) => {
  console.error(e);
  const app = document.querySelector("#app")!;
  if (app.querySelector(".stage")) return;   // l'app è già accesa: il problema è solo dell'archivio
  app.innerHTML = `<main class="accesso"><form><h1>Kippu non si apre</h1><p>${testo(e.message)}</p><button class="btn redbtn">Riprova</button></form></main>`;
  app.querySelector("form")!.onsubmit = (ev) => { ev.preventDefault(); location.reload(); };
});
