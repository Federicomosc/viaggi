// Che cosa deve succedere premendo ogni comando dell'app. comandi.spec.ts dice che si raggiunge e che non rompe niente; qui c'è il risultato giusto.
// L'ultima prova legge i comandi dal codice: se ne nasce uno senza un risultato scritto qui o altrove, fallisce
import { readFileSync, readdirSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { riempi, serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] } as object);
type Esito = {
  finestra?: string | RegExp;                 // il titolo della finestra che si apre
  chiusa?: true;                              // nessuna finestra aperta
  detto?: string | RegExp;                    // il messaggio che compare
  manda?: [string, RegExp, Record<string, unknown>?];          // la modifica che parte: metodo, indirizzo, e che cosa c'è dentro
  vero?: string;                              // una condizione nella pagina
  oggi?: string;                              // che giorno è, se non il 17 luglio
  largo?: true;                               // solo sul computer: sul telefono il comando non c'è
  uscito?: true;                              // si torna alla pagina iniziale (l'accesso finto, poi, riporta subito dentro)
  scheda?: true; scarica?: RegExp; chiede?: RegExp;   // una scheda nuova, un file, una richiesta fuori
};
// [sezione, strada, risultato]. La strada: i comandi da premere, uno dopo l'altro; «js:» prepara la pagina
const P = "panoramica", G = "programma", M = "mappa", B = "prenotazioni", S = "spese", V = "valigia", D = "documenti", Q = "sidequest";
const ATTESA = "js:new Promise((ok) => setTimeout(ok, 450))";   // il comando dopo compare nello stesso punto: prima di 0,4 secondi vale come doppio tocco
const vista = (v: string) => `js:conMappa(()=>mpVista('${v}'))`;
// Tre preparazioni della giornata: siamo in ritardo; l'ordine fa fare avanti e indietro; due cose vicine in giorni diversi. (Dotonbori sta nel piano con pioggia)
const cambia = (vai: string, ...c: string[]) => `js:conMappa(()=>{const a=get('activities','30'),x=(id,o)=>({...a,id,name:id,...o});${c.join(";")};save();mpVista('${vai}')})`;
const inRitardo = cambia("giorno", "Object.assign(a,{time:'08:00',until:'09:05'})", "T.activities.push(x('poi',{time:'09:06',until:'10:00',xy:[34.6,135.45]}))");
const disordine = cambia("giorno", "Object.assign(a,{until:'11:00',xy:[34.7,135.6]})", "T.activities.push(x('b',{time:'11:30',until:'12:30',xy:[34.66,135.5]}),x('c',{time:'13:30',until:'14:30',xy:[34.702,135.603]}),x('d',{time:'16:00',until:'17:00',xy:[34.662,135.498]}))");
const vicine = cambia("giorno", "T.activities.push(x('v1',{date:'2027-07-18',time:'15:00',xy:[34.6875,135.5265]}))");
// Questi tre, nella mappa, si raggiungono da un avviso o da un'altra pagina
const ordina = "js:mpFai('mpstrumento','ottimizza')", pianoB = "js:mpFai('mpstrumento','pianob')", ricordi = "js:mpFai('mpstrumento','ricordi')";
const tu = "js:settings('tu')", via = "js:settings('viaggio')", volo = "ticket:20", testo = (sel: string, v: string) => `(document.querySelector(${JSON.stringify(sel)})?.textContent??'').includes(${JSON.stringify(v)})`;
const sceglie = (d: string) => `document.querySelector('[data-do="${d}"]').getAttribute('aria-pressed')==='true'||document.querySelector('[data-do="${d}"]').matches('.on,.current')`;
const campo = (n: string, v: string) => `document.querySelector('dialog[open] [name="${n}"]').value===${JSON.stringify(v)}`;
const ESITI: [string, string[], Esito][] = [
  // Finestre che si aprono
  [P, ["add"], { finestra: "Aggiungi" }], [P, ["tasks"], { finestra: "Da sistemare" }], [P, ["search"], { finestra: "Cerca nel viaggio" }], [P, ["trips"], { finestra: "I miei viaggi" }],
  [P, ["more"], { finestra: "Altro", vero: testo("dialog[open]", "Passaporto") }], [P, ["more", "settings"], { finestra: "Impostazioni" }], [P, ["custom"], { finestra: "Impostazioni", vero: campo("name", "Giappone di prova") }],
  [P, ["more", "passport"], { finestra: "Passaporto di viaggio", vero: testo("dialog[open]", "0 di 2 timbri") }], [P, ["fuso"], { finestra: "Che ora è dove sei?" }], [P, ["invite"], { finestra: "In viaggio insieme", vero: "document.querySelector('#linkinvito').value.endsWith('/invito/abc')" }],
  [P, ["ideatappa:10", "ideameta"], { finestra: "Dove andate?" }], [P, ["add", "video"], { finestra: "Posti da un video" }], [P, ["newstop"], { finestra: "Aggiungi tappa" }], [P, ["trips", "newtrip"], { finestra: "Nuovo viaggio", vero: campo("name", "") }], [P, ["more", "emergenze"], { finestra: /Emergenze/, vero: "['110','119'].every(n=>document.querySelector('dialog[open]').innerHTML.includes('tel:'+n))" }],
  [P, ["more", "pronto"], { finestra: "Pronto senza rete" }], [P, ["trips", "piani"], { finestra: "I tuoi piani" }], [P, ["trips", "piani", "nuovopiano"], { finestra: "Un terzo piano" }], [P, ["trips", "piani", "tienipiano"], { manda: ["PUT", /\/segni$/, { tipo: "piano", chiave: "archivio-b", valore: "1" }], vero: testo("#annulla", "Hai scelto «Primo»") }], [P, ["trips", "piani", "confronta"], { finestra: /Confronta/ }],
  [P, ["ideatappa:10", "city:0"], { finestra: "Guida della città", vero: testo("dialog[open]", "Osaka") }], [P, ["ideatappa:10", "city:0", "editstop:10"], { finestra: "Modifica tappa", vero: campo("city", "Osaka") }],
  [P, ["task:verify22"], { finestra: /Treno · Osaka – Kyoto/ }], [P, ["task:empty"], { finestra: /da organizzare/ }],
  [P, [tu, "profilo"], { finestra: "Il tuo profilo", vero: campo("name", "Ada") }], [P, [tu, "notifiche"], { finestra: "Notifiche su questo dispositivo" }], [P, [tu, "dati"], { finestra: "Dove vanno i tuoi dati" }],
  [G, ["newact"], { finestra: "Nuova attività", vero: campo("date", "2027-07-17") }], [G, ["jumpdates"], { finestra: "Vai a una tappa" }], [G, ["jumpdates", "pickday"], { finestra: "Scegli giorno" }], [G, ["giornata"], { finestra: "Cambia la giornata" }], [G, ["giornata", "spostagiorno"], { finestra: "Sposta la giornata" }], [G, ["expand:30", "spostavisita:30"], { finestra: "Sposta «Castello di Osaka»" }],
  [G, ["expand:30", "activity:30"], { finestra: "Modifica attività", vero: campo("name", "Castello di Osaka") }],
  [B, [volo], { finestra: /Volo · Milano/ }], [B, [volo, "editbook:20"], { finestra: "Modifica biglietto", vero: campo("code", "PROVA1") }], [B, [volo, "allega:20"], { finestra: "Aggiungi un file" }], [B, ["newbook"], { finestra: "Nuovo biglietto" }], [B, ["import"], { finestra: "La tua prenotazione" }], [B, ["cercabiglietti", "refine"], { finestra: "Filtra biglietti" }],
  [S, ["newmoney"], { finestra: "Nuova spesa" }], [S, ["expense:1"], { finestra: "Modifica spesa", vero: campo("name", "Cena") }], [S, ["budget"], { finestra: "Budget del viaggio" }],
  [V, ["newpack:mano"], { finestra: "Aggiungi alla valigia" }], [V, ["pack:1"], { finestra: "Modifica voce", vero: campo("name", "Adattatore") }],
  [D, ["newdoc"], { finestra: "Nuovo documento" }], [D, ["doc:81"], { finestra: "Documento", vero: testo("dialog[open]", "assicurazione.pdf") }], [D, ["doc:81", "editdoc:81"], { finestra: "Modifica documento" }],
  [M, ["places"], { finestra: "Cerca sulla mappa" }], [M, ["places", "found:0"], { chiusa: true, vero: testo(".mp-quale b", "Osaka") }], [M, ["places", "js:document.querySelector('#placeQuery').value='Takoyaki inesistente'", "globalSearch"], { chiede: /photon/, vero: testo("#foundPlaces", "Non riesco a cercare online") }],
  [Q, ["quest:pesca"], { manda: ["POST", /\/quest$/, { azione: "pesca", citta: "osaka" }], vero: "!!document.querySelector('.qs-carta h2')" }], [Q, ["quest:crea"], { finestra: "Inventa una missione" }], [P, ["more", "go:quest"], { vero: "location.pathname.endsWith('/sidequest')" }],
  // Domande prima di una cosa che non si rifà, e la cosa che poi succede
  [P, [tu, "eliminaaccount"], { finestra: "Eliminare il tuo account?" }], [P, [tu, "eliminaaccount", "eliminaaccountsi"], { manda: ["DELETE", /\/me$/] }],
  [P, [tu, "esciovunque"], { finestra: "Uscire da tutti i dispositivi?" }], [P, [tu, "esciovunque", "uscitasi:1:0"], { manda: ["POST", /\/me\/esci-ovunque$/], uscito: true }], [P, [tu, "esci"], { uscito: true }],
  [P, [via, "eliminaviaggio"], { finestra: "Eliminare il viaggio?" }], [P, [via, "eliminaviaggio", "eliminaviaggiosi"], { manda: ["DELETE", /\/trips\/7$/], uscito: true }],
  [P, ["invite", "nuovolink"], { finestra: "Cambiare il link?" }], [P, ["invite", "nuovolink", "nuovolinksi"], { manda: ["POST", /\/nuovo-link$/], detto: "Link cambiato" }],
  [P, [via, "togli:2"], { finestra: "Togliere questa persona?" }], [P, [via, "togli:2", "toglisi:2"], { manda: ["DELETE", /\/members\/2$/] }],
  [S, ["expense:1", "delete:money:1"], { finestra: "Modifica spesa", vero: testo("dialog[open] .scarto", "Eliminare «") }], [S, ["expense:1", "delete:money:1", "remove:money:1"], { vero: "!T.money.length&&" + testo("#annulla", "Annulla") }],
  // Quello che cambia nel viaggio
  [P, ["more", "passport", "timbratutte"], { oggi: "2027-08-20", vero: testo(".passhead b", "2 di 2 timbri") }],
  [P, ["more", "passport", "stamp:10"], { manda: ["PUT", /\/stops\/10$/, { visitata: true }], vero: testo(".passhead b", "1 di 2 timbri") }], [P, ["ideatappa:10", "city:0", "salvatappa:0"], { manda: ["PUT", /\/segni$/, { tipo: "preferito", chiave: "10" }], vero: "T.fav.includes('10')" }],
  [P, ["task:empty", "assign:empty"], { manda: ["PUT", /\/segni$/, { tipo: "assegnato", chiave: "empty", valore: "io" }], detto: "Assegnato a Ada" }],
  [P, [tu, "theme:dark"], { manda: ["PUT", /\/me$/, { tema: "scuro" }], vero: "document.documentElement.dataset.theme==='dark'" }], [P, ["trips", "piano:b"], { detto: "Ora vedi «Con pioggia»", vero: "T.piano==='b'" }],
  [G, ["period:1", "free"], { detto: "Salvato", manda: ["PUT", /\/segni$/, { tipo: "libero", chiave: "2027-07-20" }] }], [G, ["expand:30", "spostavisita:30", "spostain:30:2027-07-15"], { manda: ["PUT", /\/activities\/30$/, { date: "2027-07-15" }] }],
  [B, [volo, "detach:20:80"], { vero: testo("dialog[open] .scarto", "Togliere «") }], [B, [volo, "detach:20:80", "detachsi:20:80"], { manda: ["PATCH", /\/allegati\/80$/], detto: /Tolto dal biglietto/, vero: "!get('books','20').files.length" }], [B, [volo, "allega:20", "collega:20:81"], { manda: ["PATCH", /\/allegati\/81$/, { biglietto: 20 }], detto: "File aggiunto" }],
  [B, [volo, "bookstate:20"], { manda: ["PUT", /\/bookings\/20$/, { prenotato: false }] }], [D, ["doc:81", "privacy:81"], { manda: ["PATCH", /\/allegati\/81$/, { privato: true }], detto: "Documento privato" }],
  [V, ["toggle:1"], { manda: ["PUT", /\/checklist\/1$/, { done: true }] }], [V, ["vsi:contanti"], { manda: ["POST", /\/checklist$/, { text: "Un po’ di contanti" }] }], [V, ["vno:contanti"], { manda: ["PUT", /\/segni$/, { chiave: "val-n-contanti" }], vero: "!document.querySelector('[data-do=\"vsi:contanti\"]')" }],
  [V, ["vtutti"], { manda: ["POST", /\/checklist$/], detto: /17 cose aggiunte/, vero: "T.pack.length===19" }], [V, ["vkit:Mare"], { detto: "Mare: 5 cose aggiunte", vero: "T.pack.some(x=>x.name==='Costume da bagno')" }],
  [V, ["vlista:ritorno", "vritorno:"], { manda: ["PUT", /\/segni$/, { tipo: "risolto" }] }],
  // Dove si va, e che cosa si vede
  [P, ["go:money"], { vero: "nav==='money'&&location.pathname.endsWith('/spese')" }], [P, ["day:2027-07-17"], { vero: "nav==='plan'&&day==='2027-07-17'" }], [P, ["mostra:30:2027-07-17"], { vero: "nav==='plan'&&!!document.querySelector('[data-do=\"expand:30\"]')" }], [P, ["trips", "selecttrip:7"], { vero: "nav==='home'&&T.id==='7'", chiusa: true }],
  [P, ["ideatappa:10", "city:0", "citymap:0"], { vero: "nav==='map'&&mp.vista==='viaggio'&&mp.scelto==='s10'" }], [P, ["js:settings()", "close"], { chiusa: true }], [P, ["deck:1"], { oggi: "2027-07-10", vero: "deckIndex===1" }],
  [P, ["ideatappa:10", "ideascheda:mangiare"], { vero: "guScheda==='mangiare'" }], [P, ["ideatappa:11"], { vero: "guTappa==='11'" }], [P, ["ideatappa:10", "idearipeti"], { chiede: /wiki/ }],
  [G, ["calendar:week"], { vero: "calendarMode==='week'&&document.querySelectorAll('.fieldCalendar .railweek:not(.letterdays)').length===1" }], [G, ["calendar:week", "calendar:month"], { vero: "calendarMode==='month'&&document.querySelectorAll('.fieldCalendar .railweek:not(.letterdays)').length>3" }], [G, ["calendar:week", "period:1"], { vero: "day>'2027-07-17'" }],
  [G, ["calendar:month", "tomorrow"], { vero: "day==='2027-07-18'" }], [G, ["calendar:month", "yesterday"], { vero: "day==='2027-07-16'" }], [G, ["expand:30"], { vero: "opened==='30'&&!!document.querySelector('.opened .eventtools')" }], [G, ["daymap"], { vero: "nav==='map'&&mp.vista==='giorno'" }],
  [B, ["bookfilter:train"], { vero: "[...document.querySelectorAll('.passGroup')].filter(s=>!s.hidden).map(s=>s.dataset.kind).join()==='train'" }], [B, ["cercabiglietti"], { vero: "!document.querySelector('.findrail').hidden&&document.activeElement.id==='bookfind'" }], [B, ["cercabiglietti", "js:query.q='zzz';drawTickets()", "cercabiglietti"], { vero: "document.querySelector('.findrail').hidden&&query.q===''&&[...document.querySelectorAll('.coupon')].some(e=>!e.hidden)" }],
  [S, ["person:p0"], { vero: "costMember!=='all'&&" + testo(".sp-conto", "I tuoi conti") }], [S, ["person:p0", "person:all"], { vero: testo(".sp-conto", "I conti del viaggio") }], [S, ["expfilter:planned"], { vero: "!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spval:JPY"], { vero: testo(".sp-speso", "160") + "&&" + testo(".sp-speso", "¥") }],
  [S, ["spday:2027-07-15"], { vero: "!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spcat:"], { vero: "spCat==='Cibo'&&!!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spday:2027-07-15", "spazzera"], { vero: "!!document.querySelector('[data-do=\"expense:1\"]')" }],
  [V, ["vlista:prima"], { vero: "listaV==='prima'&&!!document.querySelector('[data-do=\"newpack:prima\"]')" }], [V, ["vchi:0"], { vero: sceglie("vchi:0") }],
  [D, ["doccat:medical"], { vero: "docKind==='medical'&&" + sceglie("doccat:medical") }], [D, ["js:{const s=document.querySelector('#docscope');s.value='shared';s.dispatchEvent(new Event('input',{bubbles:true}))}"], { vero: "docScope==='shared'" }],
  [G, ["newact", "js:document.querySelector('dialog [name=place]').value='Museo inventato'", "locate"], { vero: "!!document.querySelector('#locresults,#poshint').textContent.trim()" }],
  // File, copie, condivisione
  [B, [volo, "getfile:20:80"], { scheda: true }], [D, ["doc:81", "aprifile:81"], { scheda: true }], [P, ["more", "pronto", "apricopia:80"], { scheda: true }], [B, [volo, "downloadticket:20"], { scheda: true, detto: "PDF pronto da salvare" }], [P, ["more", "planpdf"], { finestra: "Scarica PDF" }], [P, ["more", "planpdf", "planpdf:codici"], { scheda: true }],
  [P, ["more", "calendario"], { scarica: /\.ics$/ }], [B, [volo, "copy:20"], { vero: "navigator.clipboard.readText().then(t=>t==='PROVA1')" }], [P, [via, "condividi"], { vero: "navigator.clipboard.readText().then(t=>t.endsWith('/invito/abc'))" }],
  [P, ["js:T.stops=[];T.books=[];T.activities=[];render()", "js:document.querySelector('#incolla').value='Conferma inventata'", "leggimail"], { finestra: /La tua prenotazione/, vero: "document.querySelector('dialog[open] [name=mail]').value==='Conferma inventata'" }],
  // I consigli della guida: che cosa si compila per ogni tipo
  [P, ["ideatappa:10", "idea:p0"], { finestra: "Nuova attività", vero: campo("name", "Museo finto") }], [P, ["ideatappa:10", "ideascheda:mangiare", "idea:p1"], { finestra: "Nuova attività", vero: campo("name", "Trattoria finta") + "&&" + campo("time", "12:30") }],
  [P, ["ideatappa:10", "ideascheda:dormire", "idea:p2"], { finestra: "Nuovo biglietto", vero: campo("name", "Locanda finta") }], [P, ["ideatappa:10", "idea:c0"], { finestra: "Aggiungi tappa", vero: campo("city", "Kanazawa") }],
  [P, ["ideatappa:11", "ideascheda:mangiare", "ideamia"], { finestra: "Nuova attività", vero: campo("place", "Kyoto") + "&&" + campo("time", "12:30") }],
  [V, ["next"], { largo: true, vero: "document.querySelector('.vl-consigli .vl-striscia').scrollLeft>0" }], [V, ["next", "js:new Promise(r=>setTimeout(r,300))", "prev"], { largo: true, vero: "document.querySelector('.vl-consigli .vl-striscia').scrollLeft===0" }],
  // Qui il browser non dà il permesso: si vede che lo dice. L'arrivo di una notifica vera si prova solo su un telefono
  [P, [tu, "notifiche", "notifichesi:poco"], { detto: "Le notifiche sono bloccate" }],
  // ---- La mappa: le viste, i fogli e tutto quello che cambia il viaggio. Il 17 luglio alle 9 si è a Osaka
  [M, [vista("giorno"), "mpvista:viaggio"], { vero: "mp.vista==='viaggio'&&document.querySelectorAll('.mp-elenco .mp-tappa').length===2" }], [M, ["mpaltezza"], { vero: "mp.altezza===2" }], [M, ["mpfoglio:aspetto", "mpdiserie"], { vero: testo("#annulla", "Mappa come all’inizio") }],
  [P, ["mpmappa:giorno"], { vero: "nav==='map'&&mpOggiDavanti()&&!!document.querySelector('.mp-adesso')" }], [M, [vista("giorno"), "mpgiorno:2027-07-18"], { vero: "day==='2027-07-18'&&document.querySelector('.mp-giorno.on').dataset.do==='mpgiorno:2027-07-18'" }], [M, ["js:conMappa(()=>{mpVista('idee');mpScegli('a30')})", "mpgiornodi:30"], { vero: "mp.scelto===null&&day==='2027-07-17'" }],
  [M, [vista("viaggio"), "mpscegli:s10"], { vero: "document.querySelector('.mp-fermata').textContent.includes('Osaka')&&document.querySelectorAll('.mp-gg').length>0" }], [M, [vista("viaggio"), "mpscegli:s10", "mpindietro"], { vero: "!mp.scelto" }], [M, [vista("viaggio"), "mpguai"], { vero: "mp.foglio.tipo==='guai'" }], [M, [vista("viaggio"), "js:document.querySelectorAll('.mp-mezzo').forEach(e=>e.remove())", "mptratta:b20"], { vero: testo(".mp-testa h2", "Milano → Osaka") }],
  [M, [vista("viaggio"), "mpscegli:s10", "mpcitta:10"], { vero: "mp.vista==='esplora'&&mp.centro.nome==='Osaka'" }], [M, [vista("viaggio"), "mpscegli:s11", "mpideedi:11"], { vero: "mp.vista==='idee'&&mpIdeeViste().map(l=>l.nome).join()==='Fushimi Inari'" }], [M, [vista("viaggio"), "mpscegli:s11", "mpaltro:s11", "mpnuova:11"], { finestra: "Nuova attività" }],
  [M, ["js:mpMappa.jumpTo({bearing:70})", "mpnord"], { vero: "mpMappa.getBearing()===0" }], [M, ["js:new Promise(r=>{const t=setInterval(()=>{if(mpCarta?.atlante){clearInterval(t);r()}},50)})", "mpfoglio:aspetto", "mptre"], { detto: "Per il 3D serve la connessione." }], [M, [vista("giorno"), "mpcasa"], { vero: "mp.foglio?.tipo==='percorso'&&mp.foglio.a.nome==='Hotel Prova'" }],
  [M, [vista("giorno"), "mptratto:"], { vero: "mp.foglio.tipo==='percorso'" }], [M, [vista("giorno"), "mptratto:", "mpcome:A piedi"], { vero: "mp.foglio.mezzo==='A piedi'&&!!document.querySelector('.mp-passi')" }], [M, [vista("giorno"), "mptratto:", "mpcome:A piedi", "mpstrada:1"], { vero: "document.querySelector('.mp-passi').textContent.includes('Passa dal parco')&&document.querySelector('.mp-testa').textContent.includes('1 h 30')&&mpLinee().filter(t=>t.scelta).length===1&&mpLinee().length===2" }], [M, [vista("giorno"), "mpscegli:a30", "mpverso:a30"], { vero: "mp.foglio.a.nome==='Castello di Osaka'" }],
  [M, [vista("giorno"), "mpvai"], { vero: "mp.foglio.tipo==='percorso'&&mp.foglio.a.nome==='Castello di Osaka'" }], [M, [vista("giorno"), "mpvicino"], { vero: "mp.vista==='esplora'" }], [M, [inRitardo, "mpalternative"], { vero: "mp.foglio.tipo==='percorso'" }], [M, [inRitardo, "mptieni"], { vero: "!document.querySelector('.mp-corpo .alto')" }], [M, [vista("giorno"), "mplibero:"], { vero: "mp.cerca.tempo>0&&mp.vista==='esplora'" }],
  [M, [vista("esplora"), "mpfoglio:categorie", "mpesplora:cultura"], { vero: "mpTrovatiVisti().length===3&&document.querySelector('.mp-corpo').textContent.includes('Luogo storico')" }], [M, [vista("esplora"), "mpesplora:natura", "mpfoglio:filtri", "mpfiltro:aperto:1"], { vero: "mpTrovatiVisti().map(l=>l.nome).join()==='Posto natura'" }], [M, [vista("esplora"), "mpesplora:natura", "mpfoglio:filtri", "mpfiltro:aperto:1", "js:mpFiltro('entro','1')", "mpsenzafiltri"], { vero: "mpTrovatiVisti().length===3" }],
  [M, [vista("esplora"), "mpfoglio:filtri", "mptempo:60"], { vero: "mp.cerca.tempo===60&&mpTrovatiVisti().every(l=>l.t.tutto<=60)" }], [M, [vista("esplora"), "mpfoglio:filtri", "mplungo:cena"], { vero: "mp.cerca.lungo.a.nome==='Hotel Prova'&&mpTrovatiVisti().every(l=>l.t.deviazione<=15)" }], [M, [vista("esplora"), "mpesplora:natura", "js:mpFiltro('entro','1')", "mppiulargo"], { vero: "mp.cerca.raggio>2500" }],
  [M, [vista("esplora"), "mpesplora:natura", "mpesplora:natura"], { vero: "!mp.cerca" }],
  [M, [vista("esplora"), "mpesplora:natura", "js:new Promise(r=>{const t=setInterval(()=>{if(mpTrovatiVisti().length){clearInterval(t);setTimeout(r,200)}},50)})", "js:mpMappa.jumpTo({center:[135.6,34.75]})", "mpzonaqui"], { vero: "distance(mp.cerca.xy,[34.75,135.6])<6" }], [M, [vista("esplora"), "js:Object.defineProperty(navigator,'onLine',{get:()=>false,configurable:true})", "mpesplora:natura", "mpricerca"], { vero: "!!mp.cerca.errore" }],
  [M, [vista("esplora"), "mpesplora:natura", "mpscegli:tN1", "mpaggiungi:tN1"], { finestra: "Nuova attività", vero: campo("name", "Posto natura") }], [M, [vista("esplora"), "mpesplora:natura", "mpscegli:tN1", "mpsalva:tN1"], { manda: ["POST", /\/idee$/, { nome: "Posto natura" }] }], [M, [vista("esplora"), "mpesplora:natura", "mpscegli:tN1", "mpintorno:tN1"], { vero: "!mp.cerca&&mp.centro.nome==='Posto natura'" }],
  [M, [vista("giorno"), "mpscegli:a30", "mpfatta:30"], { manda: ["PUT", /\/segni$/, { chiave: "val-mp-f-a30", valore: "1" }], vero: "mpSegno('f-a30')==='1'" }], [M, [vista("giorno"), "mpscegli:a30", "mpfatta:30", "mpnonfatta:30"], { vero: "!mpSegno('f-a30')" }], [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpfacoltativa:30"], { manda: ["PUT", /\/segni$/, { chiave: "val-mp-o-a30" }] }],
  [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpsalta:30"], { manda: ["PUT", /\/segni$/, { chiave: "val-mp-x-a30" }], vero: "mpSegno('x-a30')==='1'" }], [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpsalta:30", "mpaltro:a30", "mpripristina:30"], { vero: "!mpSegno('x-a30')" }], [G, ["expand:30", "sullamappa:activities:30"], { vero: "nav==='map'&&mp.scelto==='a30'" }], [B, [volo, "sullamappa:books:20"], { vero: "nav==='map'&&!!mp.scelto" }],
  [M, [vista("idee"), "mpfoglio:cittaidee", "mpideecitta:10"], { vero: "mpIdeeViste().length===1" }], [M, [vista("idee"), "mpfoglio:filtriidee", "mpideafiltro:ci"], { vero: "mp.idee.ci" }], [M, [vista("idee"), "mpfoglio:filtriidee", "mpordina:vicine"], { vero: "mp.idee.ordine==='vicine'" }], [M, [vista("idee"), "mpscegli:i70", "mpaltro:i70", "mpideadettagli:70", "js:(document.querySelector('dialog [name=p]').value='imperdibile',document.querySelector('#edit').requestSubmit())"], { vero: "mpIdea(get('ideas','70')).p==='imperdibile'" }], [M, [vista("idee"), "mpscegli:i70", "mpaltro:i70", "mpideadettagli:70"], { finestra: "Acquario Kaiyukan" }],
  [M, [vista("idee"), "mpscegli:i70", "mpmetti:"], { manda: ["POST", /\/activities$/, { title: "Acquario Kaiyukan" }], vero: "mp.vista==='giorno'&&!T.ideas.some(i=>i.name==='Acquario Kaiyukan')" }], [M, [vista("idee"), "mpscegli:i70", "mpaltro:i70", "mptogli:i70"], { vero: testo("#annulla", "tolta dalle idee") }],
  [M, ["js:mpPuntoLibero([34.68,135.52])", "mppunto:copia"], { detto: "Coordinate copiate" }], [M, ["js:mpPuntoLibero([34.68,135.52])", "mppunto:da", "js:mpPuntoLibero([34.66,135.5])", "mppunto:a"], { vero: "mp.foglio.tipo==='percorso'" }], [M, ["js:mpPuntoLibero([34.68,135.52])", "mppunto:nota", "js:(document.querySelector('dialog textarea').value='Portone verde',document.querySelector('#edit').requestSubmit())"], { manda: ["PUT", /\/segni$/, { valore: '{"t":"Portone verde","xy":[34.68,135.52],"d":"2027-07-17"}' }] }],
  [M, [vista("giorno"), "mpscegli:a30", "mpnuovanota:a30"], { finestra: "Nuova nota" }], [M, ["js:mpSegna('n-n1',{t:'Una nota',l:'a30'})", vista("giorno"), "mpscegli:a30", "mpnota:n-n1"], { finestra: "Nota" }], [M, ["js:mpSegna('n-n1',{t:'Una nota',l:'a30'})", vista("giorno"), "mpscegli:a30", "mpnota:n-n1", "mpnotavia:n-n1"], { vero: "!mpNote().length&&document.querySelector('#annulla').textContent.includes('Nota eliminata')" }],
  [M, [inRitardo, "mpottimizza"], { vero: "mp.foglio.tipo==='ottimizza'" }], [M, [ordina, "mppianob"], { vero: "mp.foglio.tipo==='pianob'" }], [M, [disordine, ordina], { vero: testo(".mp-testa h2", "Puoi risparmiare") }], [M, [disordine, ordina, "mpconfronta:prima"], { vero: "mp.foglio.scelta==='prima'" }], [M, [disordine, ordina, "mpapplica"], { vero: testo("#annulla", "Giornata riordinata") }], [M, [vicine, ordina, "mpporta:v1:2027-07-17"], { vero: "T.activities.find(a=>a.name==='v1').date==='2027-07-17'" }],
  [M, [pianoB], { vero: "document.querySelectorAll('[data-do^=\"mpimprevisto\"]').length===6" }], [M, [pianoB, "mpimprevisto:stanchi"], { vero: "document.querySelector('.mp-corpo').textContent.includes('Castello di Osaka')" }], [M, [pianoB, "mpimprevisto:ritardo", "mpritardo:60"], { vero: "mp.foglio.min===60" }], [M, [pianoB, "mpimprevisto:ritardo", "mpsposta:30"], { vero: "get('activities','30').time==='10:30'&&document.querySelector('#annulla').textContent.includes('Spostate in avanti')" }],
  [M, [pianoB, "mpimprevisto:chiuso", "mpchiuso:30"], { vero: "mp.foglio.quale==='30'" }], [M, [pianoB, "mpimprevisto:pioggia", "mpesploraqui:cultura"], { vero: "mp.cerca.cat==='cultura'" }], [M, [vista("giorno"), "mpzona"], { vero: "mp.zona.zone.length===4" }], [M, [vista("giorno"), "mpzona", "mpzonacome:Bici"], { vero: "mp.foglio.mezzo==='Bici'&&!!mp.zona" }],
  [M, ["mpfoglio:aspetto", "mpcarta:chiara"], { vero: "mpPreferenze().carta==='chiara'" }], [M, ["mpfoglio:aspetto", "js:document.querySelector('.mp-altre').open=true", "mplivello:metro"], { vero: "mpPreferenze().livelli.metro===1" }], [M, ["mpfoglio:aspetto", "js:document.querySelector('.mp-altre').open=true", "mpmezzo:A piedi"], { vero: "mpPreferenze().mezzo==='A piedi'" }], [M, ["mpfoglio:aspetto", "js:document.querySelector('.mp-altre').open=true", "mpposizione"], { detto: /posizione non è permessa/ }], [M, ["mpdove"], { detto: /posizione non è permessa/ }],
  [M, [ricordi], { vero: testo(".mp-testa h2", "Ricordi") }], [M, [ricordi, "mpcondividi"], { detto: "Riassunto copiato" }], [M, [ricordi, "mpregistra"], { vero: "true" }], [M, ["js:K.dispensa.scrivi('passi-'+T.id,[{d:'2027-07-17',p:[[34.68,135.5],[34.69,135.51]]}])", ricordi, "mpviatracce"], { detto: "Passeggiate cancellate" }],
  [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpvisto:a30"], { vero: "mpLuogo('a30').visitato" }], [M, [vista("giorno"), "mpscegli:a30", "mpcuore:a30"], { manda: ["PUT", /\/segni$/, { chiave: "val-mp-c-a30" }] }], [M, ["js:(mpSegna('r-d81','a30'),mpSegna('v-a30','1'))", vista("giorno"), "mpscegli:a30", "mpapri:81"], { scheda: true }], [M, [vista("giorno"), "mpscegli:a30", "mpspesa:a30"], { finestra: /Quale spesa/ }], [M, [vista("giorno"), "mpscegli:a30", "mpspesa:a30", "mpspesasi:1:a30"], { detto: "Spesa collegata", manda: ["PUT", /\/segni$/, { chiave: "val-mp-s-s1", valore: "a30" }] }],
  [M, ["js:mpFai('mpstrumento','riproduci')"], { vero: "mpGiroDi.passi.length>2" }], [M, ["js:mpFai('mpstrumento','riproduci')", "mpgiro:1"], { vero: "mpGiroDi.i>=1" }], [M, ["js:mpFai('mpstrumento','riproduci')", "mpgiroveloce"], { vero: "mp.foglio.veloce===2" }], [M, ["js:mpFai('mpstrumento','scarica')"], { vero: "document.querySelectorAll('.mp-pacco').length===2" }], [M, ["js:mpFai('mpstrumento','scarica')", "mpscaricacitta:10"], { chiede: /openfreemap/ }],
  // Gli strumenti stanno in Programma, in Altro e nelle Impostazioni: si aprono sulla cartina, e chiudendo si torna alla pagina di prima
  [G, ["giornata", "mpstrumento:ottimizza"], { vero: "nav==='map'&&mp.vista==='giorno'&&mp.foglio.tipo==='ottimizza'" }], [G, ["giornata", "mpstrumento:pianob", "mpindietro"], { vero: "nav==='plan'&&!mp.foglio" }], [G, ["giornata", "mpstrumento:pianob", ATTESA, "mpimprevisto:ritardo", "mpsposta:30"], { vero: "nav==='plan'&&get('activities','30').time==='10:30'&&document.querySelector('#annulla').textContent.includes('Spostate in avanti')" }],
  [P, ["more", "mpstrumento:ricordi"], { vero: "mp.foglio.tipo==='ricordi'" }], [P, ["more", "mpstrumento:ricordi", "mpriproduci"], { vero: "mpGiroDi.passi.length>2" }], [P, ["more", "mpstrumento:riproduci"], { vero: "mpGiroDi.passi.length>2" }], [P, ["more", "pronto", "mpstrumento:scarica", "mpindietro"], { vero: "nav==='home'" }], [P, [tu, "mpstrumento:aspetto"], { vero: "mp.foglio.tipo==='aspetto'" }],
  // Mappa 2.0: foto e pannello
  [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30"], { finestra: "Castello di Osaka" }], [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpmanda:a30"], { detto: "Link copiato" }], [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpfotocambia:a30"], { finestra: "La foto di «Castello di Osaka»" }],
  [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpfotocambia:a30", "mpfotocerca:a30"], { vero: testo(".mp-provini", "Nessuna foto con questo nome") }], [M, [vista("giorno"), "mpscegli:a30", "mpaltro:a30", "mpfotocambia:a30", "mpfotousa:a30:0"], { manda: ["PUT", /\/segni$/, { chiave: "val-mp-p-a30", valore: "0" }], vero: testo("#annulla", "Foto tolta") }],
  [M, ["mpespandi"], { largo: true, vero: "document.documentElement.hasAttribute('data-mappa-piena')" }], [M, ["mppannello"], { largo: true, vero: "document.querySelector('.mp').hasAttribute('data-nascosto')" }], [G, ["stringi"], { largo: true, vero: "document.documentElement.hasAttribute('data-stretto')&&localStorage.getItem('kippu-menu-stretto')==='1'" }],
  [M, [vista("esplora"), "mpfoglio:dove"], { vero: testo(".mp-testa h2", "Dove cerco?") }], [M, [vista("esplora"), "mpfoglio:dove", "mpzonada:casa"], { vero: "mp.centro.nome==='Hotel Prova'" }],
  [M, [vista("idee"), "mpideequali:dentro"], { vero: "mp.idee.quali==='dentro'&&!mpIdeeViste().length" }], [M, [vista("idee"), "mpideevista:elenco"], { vero: "mpPreferenze().idee==='elenco'&&document.querySelectorAll('.mp-corpo .mp-riga').length===2" }],
  [M, ["mpfoglio:aspetto", "mppref:foto:mai"], { vero: "mpPreferenze().foto==='mai'" }], [M, ["mpfoglio:aspetto", "mpprefsi:nomi"], { vero: "!mpPreferenze().nomi" }],
];

for (const [i, [pagina, strada, e]] of ESITI.entries()) test(`esito ${i + 1}: ${pagina}, ${strada.map((s) => s.replace(/^js:.*/, "…")).join(" → ")}`, async ({ page, context }) => {
  const errori: string[] = [], fuori: string[] = [];
  let schede = 0, scaricato = "", uscito = false;
  page.on("framenavigated", (x) => { if (x === page.mainFrame() && new URL(x.url()).pathname === "/") uscito = true; });
  page.on("pageerror", (x) => errori.push(x.message));
  context.on("page", () => schede++);
  page.on("download", (d) => { scaricato = d.suggestedFilename(); });
  page.on("request", (r) => { if (!r.url().includes("localhost")) fuori.push(r.url()); });
  await page.addInitScript(() => {
    const voci = (k: string, v: object[]) => localStorage.setItem("kippu-guida7:" + k, JSON.stringify({ quando: Date.parse("2027-07-10"), voci: v }));
    voci("Giappone", [{ tipo: "citta", nome: "Kanazawa", xy: [36.56, 136.65], desc: "Inventata", dove: "", prezzo: "" }]);
    voci("Osaka", [["vedere", "Museo finto"], ["mangiare", "Trattoria finta"], ["dormire", "Locanda finta"]].map(([tipo, nome]) => ({ tipo, nome, xy: [34.7, 135.5], desc: "Inventata", dove: "Via finta 1", prezzo: "" })));
    voci("Kyoto", [{ tipo: "vedere", nome: "Tempio finto", xy: [35.01, 135.77], desc: "Inventata", dove: "", prezzo: "" }]);
    Object.defineProperty(navigator, "share", { value: undefined });
  });
  if (e.largo) await page.setViewportSize({ width: 1440, height: 900 });
  const f = await serverFinto(page);
  riempi(f.viaggio);
  f.viaggio.segni.push({ tipo: "risolto", chiave: "val-meta", valore: "Giappone", uid: null });
  await page.clock.setFixedTime(new Date(`${e.oggi ?? "2027-07-17"}T09:00:00+09:00`));
  if (strada.includes("idearipeti")) await page.addInitScript(() => localStorage.removeItem("kippu-guida7:Osaka"));
  await page.goto(`/trips/7/${pagina}`);
  await page.locator('[data-do^="go:"]').filter({ visible: true }).first().waitFor({ timeout: 8000 });
  if (pagina === M) await expect.poll(() => page.evaluate(() => (0, eval)("typeof mpMappa!=='undefined'&&!!mpMappa")), { timeout: 15_000 }).toBe(true);
  for (const s of strada) {
    if (s.startsWith("js:")) { await page.evaluate(async (c) => { await (0, eval)(c); }, s.slice(3)); continue; }
    const uno = /[:\d]$/.test(s) && !s.endsWith(":") ? `[data-do="${s}"]` : `[data-do="${s}"],[data-do^="${s}${s.endsWith(":") ? "" : ":"}"]`;
    // Un tocco solo, che aspetta: ripeterlo è sbagliato, perché su un computer lento può essere già riuscito e il comando non c'è più
    await page.locator(`dialog[open] :is(${uno}), body:not(:has(dialog[open])) :is(${uno})`).filter({ visible: true }).first().click({ timeout: 6000 });
  }
  if (e.finestra) await expect(page.locator("dialog[open] h2").first()).toHaveText(e.finestra);
  if (e.chiusa) await expect(page.locator("dialog[open]")).toHaveCount(0);
  if (e.detto) await expect(page.locator("#status")).toContainText(e.detto);
  if (e.vero) await expect.poll(() => page.evaluate((c) => (0, eval)(c), e.vero!).then(Boolean, () => false), { timeout: 4000 }).toBe(true);
  if (e.uscito) await expect.poll(() => uscito, { timeout: 10_000 }).toBe(true);
  if (e.scheda) await expect.poll(() => schede).toBe(1);
  if (e.scarica) await expect.poll(() => scaricato).toMatch(e.scarica);
  if (e.chiede) await expect.poll(() => fuori.some((u) => e.chiede!.test(u))).toBe(true);
  if (e.manda) {
    const [metodo, dove, corpo = {}] = e.manda;
    await expect.poll(() => f.arrivate.filter((a) => a.metodo === metodo && dove.test(a.url)).map((a) => a.corpo), { timeout: 4000 }).toContainEqual(expect.objectContaining(corpo));
  }
  expect(errori).toEqual([]);
});

// Provati altrove, col loro risultato
const ALTROVE: Record<string, string> = {
  mpgalleria: "mappa2", mpgalchiudi: "mappa2", mpgalusa: "mappa2", mpsezione: "mappa2", mpavvicina: "mappa2", mpsenzafoto: "mappa2", mpsuggerisci: "mappa2", mpsegnali: "mappa2",
  mpfoto: "mappa", mpfermascarico: "mappa", mptoglicitta: "mappa",
  scartamodifiche: "qualita", continua: "qualita", conflitti: "vero", scelgo: "vero", dopo: "vero", riprova: "vero", annulla: "vero", titoli: "vero", creaaltro: "vero", riprendicrea: "creazione.vero", sincronizzaprima: "mirate.vero", notificheno: "mirate.vero",
  preparatutto: "finale", salvacopia: "finale", rifaicopia: "finale", toglicopia: "finale",
  bozze: "comandi", bozza: "comandi", scarta: "comandi", letta: "comandi", scartaletta: "comandi", confermato: "comandi", copialocale: "comandi", taxi: "comandi", collegasi: "comandi", share: "comandi", docreset: "comandi", salda: "comandi", vprepara: "comandi", resolve: "comandi", undo: "comandi",
  fix: "comandi", lasciaviaggio: "comandi", pianoscelto: "comandi", riprendipiano: "comandi", scambiapiano: "comandi", eliminapiano: "comandi", eliminapianosi: "comandi", retebasta: "comandi", porta: "comandi", bookreset: "comandi",
};
test("ogni comando del codice ha un risultato atteso", () => {
  const qui = new URL("../src/kippu/", import.meta.url), codice = readdirSync(qui).filter((n) => n.endsWith(".js") && n !== "icons.js").map((n) => readFileSync(new URL(n, qui), "utf8")).join("\n");
  const comandi = new Set([...codice.matchAll(/\bcase '(\w+)':/g)].map((m) => m[1])), scritti = new Set(ESITI.map(([, s]) => s.at(-1)!.split(":")[0]));
  expect([...comandi].filter((c) => !scritti.has(c) && !ALTROVE[c]).sort()).toEqual([]);
  for (const [c, dove] of Object.entries(ALTROVE)) expect(readFileSync(new URL(`${dove}.spec.ts`, import.meta.url), "utf8"), `${c} in ${dove}`).toMatch(new RegExp(c === "scartamodifiche" ? "Scarta modifiche" : c === "continua" ? "Continua a modificare" : c));
});
