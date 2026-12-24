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
const tu = "js:settings('tu')", via = "js:settings('viaggio')", volo = "ticket:20", testo = (sel: string, v: string) => `(document.querySelector(${JSON.stringify(sel)})?.textContent??'').includes(${JSON.stringify(v)})`;
const sceglie = (d: string) => `document.querySelector('[data-do="${d}"]').getAttribute('aria-pressed')==='true'||document.querySelector('[data-do="${d}"]').matches('.on,.current')`;
const campo = (n: string, v: string) => `document.querySelector('dialog[open] [name="${n}"]').value===${JSON.stringify(v)}`;
const ESITI: [string, string[], Esito][] = [
  // Finestre che si aprono
  [P, ["add"], { finestra: "Aggiungi" }], [P, ["bell"], { finestra: "Promemoria" }], [P, ["tasks"], { finestra: "Da sistemare" }], [P, ["search"], { finestra: "Cerca nel viaggio" }], [P, ["trips"], { finestra: "I miei viaggi" }],
  [P, ["more"], { finestra: "Altri strumenti", vero: testo("dialog[open]", "Passaporto") }], [P, ["more", "settings"], { finestra: "Impostazioni" }], [P, ["custom"], { finestra: "Impostazioni", vero: campo("name", "Giappone di prova") }],
  [P, ["passport"], { finestra: "Passaporto di viaggio", vero: testo("dialog[open]", "0 di 2 timbri") }], [P, ["fuso"], { finestra: "Che ora è dove sei?" }], [P, ["invite"], { finestra: "In viaggio insieme", vero: "document.querySelector('#linkinvito').value.endsWith('/invito/abc')" }],
  [P, ["ideameta"], { finestra: "Dove andate?" }], [P, ["video"], { finestra: "Posti da un video" }], [P, ["newstop"], { finestra: "Aggiungi tappa" }], [P, ["trips", "newtrip"], { finestra: "Nuovo viaggio", vero: campo("name", "") }], [P, ["more", "emergenze"], { finestra: /Emergenze/, vero: "['110','119'].every(n=>document.querySelector('dialog[open]').innerHTML.includes('tel:'+n))" }],
  [P, ["custom", "pronto"], { finestra: "Pronto senza rete" }], [P, ["trips", "piani"], { finestra: "I tuoi piani" }], [P, ["trips", "piani", "nuovopiano"], { finestra: "Un terzo piano" }], [P, ["trips", "piani", "tienipiano"], { finestra: "Scegli «Primo»?" }],
  [P, ["city:0"], { finestra: "Guida della città", vero: testo("dialog[open]", "Osaka") }], [P, ["city:0", "editstop:10"], { finestra: "Modifica tappa", vero: campo("city", "Osaka") }],
  [P, ["task:verify22"], { finestra: /Treno · Osaka – Kyoto/ }], [P, ["task:empty"], { finestra: /da organizzare/ }],
  [P, [tu, "profilo"], { finestra: "Il tuo profilo", vero: campo("name", "Ada") }], [P, [tu, "notifiche"], { finestra: "Notifiche su questo dispositivo" }], [P, [tu, "dati"], { finestra: "Dove vanno i tuoi dati" }],
  [G, ["newact"], { finestra: "Nuova attività", vero: campo("date", "2027-07-17") }], [G, ["jumpdates"], { finestra: "Vai a una tappa" }], [G, ["pickday"], { finestra: "Scegli giorno" }], [G, ["spostagiorno"], { finestra: "Sposta o scambia la giornata" }], [G, ["expand:30", "spostavisita:30"], { finestra: "Sposta «Castello di Osaka»" }],
  [G, ["expand:30", "activity:30"], { finestra: "Modifica attività", vero: campo("name", "Castello di Osaka") }],
  [B, [volo], { finestra: /Volo · Milano/ }], [B, [volo, "editbook:20"], { finestra: "Modifica prenotazione", vero: campo("code", "PROVA1") }], [B, [volo, "allega:20"], { finestra: "Allega al biglietto" }], [B, ["newbook"], { finestra: "Nuova prenotazione" }], [B, ["import"], { finestra: "Compila da una mail o un biglietto" }], [B, ["cercabiglietti", "refine"], { finestra: "Filtra biglietti" }],
  [B, ["addkind:hotel"], { finestra: "Nuova prenotazione", vero: "document.querySelector('dialog[open] [name=type]:checked, dialog[open] [name=type]').value==='hotel'" }],
  [S, ["newmoney"], { finestra: "Nuova spesa" }], [S, ["expense:1"], { finestra: "Modifica spesa", vero: campo("name", "Cena") }], [S, ["budget"], { finestra: "Budget del viaggio" }],
  [V, ["newpack:mano"], { finestra: "Aggiungi alla valigia" }], [V, ["pack:1"], { finestra: "Modifica voce", vero: campo("name", "Adattatore") }],
  [D, ["newdoc"], { finestra: "Nuovo documento" }], [D, ["doc:81"], { finestra: "Documento", vero: testo("dialog[open]", "assicurazione.pdf") }], [D, ["doc:81", "editdoc:81"], { finestra: "Modifica documento" }],
  [M, ["whichmap"], { finestra: "Cosa vuoi vedere?" }], [M, ["places"], { finestra: "Cerca sulla mappa" }], [M, ["placeinfo"], { finestra: "Osaka" }], [M, ["around"], { finestra: "Cosa c’è vicino?" }], [M, ["placeinfo", "aroundpicked"], { finestra: "Cosa c’è vicino?" }],
  [M, ["places", "explore:sight", "photolist"], { finestra: "Luoghi in zona" }], [M, ["cityideas:10", "planidea:0"], { finestra: "Nuova attività", vero: campo("name", "Acquario Kaiyukan") }], [M, ["places", "found:0", "planplace"], { finestra: "Nuova attività", vero: campo("name", "Osaka") }],
  [Q, ["quest:pesca"], { manda: ["POST", /\/quest$/, { azione: "pesca", citta: "osaka" }], vero: "!!document.querySelector('.qs-carta h2')" }], [Q, ["quest:crea"], { finestra: "Inventa una missione" }], [P, ["more", "go:quest"], { vero: "location.pathname.endsWith('/sidequest')" }],
  // Domande prima di una cosa che non si rifà, e la cosa che poi succede
  [P, [tu, "eliminaaccount"], { finestra: "Eliminare il tuo account?" }], [P, [tu, "eliminaaccount", "eliminaaccountsi"], { manda: ["DELETE", /\/me$/] }],
  [P, [tu, "esciovunque"], { finestra: "Uscire da tutti i dispositivi?" }], [P, [tu, "esciovunque", "uscitasi:1:0"], { manda: ["POST", /\/me\/esci-ovunque$/], uscito: true }], [P, [tu, "esci"], { uscito: true }],
  [P, [via, "eliminaviaggio"], { finestra: "Eliminare il viaggio?" }], [P, [via, "eliminaviaggio", "eliminaviaggiosi"], { manda: ["DELETE", /\/trips\/7$/], uscito: true }],
  [P, ["invite", "nuovolink"], { finestra: "Cambiare il link?" }], [P, ["invite", "nuovolink", "nuovolinksi"], { manda: ["POST", /\/nuovo-link$/], detto: "Link cambiato" }],
  [P, [via, "togli:2"], { finestra: "Togliere questa persona?" }], [P, [via, "togli:2", "toglisi:2"], { manda: ["DELETE", /\/members\/2$/] }],
  [S, ["expense:1", "delete:money:1"], { finestra: "Modifica spesa", vero: testo("dialog[open] .scarto", "Eliminare «") }], [S, ["expense:1", "delete:money:1", "remove:money:1"], { vero: "!T.money.length&&" + testo("#annulla", "Annulla") }],
  // Quello che cambia nel viaggio
  [P, ["passport", "stamp:10"], { manda: ["PUT", /\/stops\/10$/, { visitata: true }], vero: testo(".passhead b", "1 di 2 timbri") }], [P, ["city:0", "salvatappa:0"], { manda: ["PUT", /\/segni$/, { tipo: "preferito", chiave: "10" }], vero: "T.fav.includes('10')" }],
  [P, ["task:empty", "assign:empty"], { manda: ["PUT", /\/segni$/, { tipo: "assegnato", chiave: "empty", valore: "io" }], detto: "Assegnato a Ada" }],
  [P, [tu, "theme:dark"], { manda: ["PUT", /\/me$/, { tema: "scuro" }], vero: "document.documentElement.dataset.theme==='dark'" }], [P, ["trips", "piano:b"], { detto: "Ora vedi «Con pioggia»", vero: "T.piano==='b'" }],
  [G, ["period:1", "free"], { detto: "Programma aggiornato", manda: ["PUT", /\/segni$/, { tipo: "libero", chiave: "2027-07-20" }] }], [G, ["expand:30", "spostavisita:30", "spostain:30:2027-07-15"], { manda: ["PUT", /\/activities\/30$/, { date: "2027-07-15" }] }],
  [B, [volo, "detach:20:80"], { vero: testo("dialog[open] .scarto", "Togliere «") }], [B, [volo, "detach:20:80", "detachsi:20:80"], { manda: ["PATCH", /\/allegati\/80$/], detto: /Tolto dal biglietto/, vero: "!get('books','20').files.length" }], [B, [volo, "allega:20", "collega:20:81"], { manda: ["PATCH", /\/allegati\/81$/, { biglietto: 20 }], detto: "Allegato al biglietto" }],
  [B, [volo, "bookstate:20"], { manda: ["PUT", /\/bookings\/20$/, { prenotato: false }] }], [D, ["doc:81", "privacy:81"], { manda: ["PATCH", /\/allegati\/81$/, { privato: true }], detto: "Documento privato" }],
  [V, ["toggle:1"], { manda: ["PUT", /\/checklist\/1$/, { done: true }] }], [V, ["vsi:contanti"], { manda: ["POST", /\/checklist$/, { text: "Un po’ di contanti" }] }], [V, ["vno:contanti"], { manda: ["PUT", /\/segni$/, { chiave: "val-n-contanti" }], vero: "!document.querySelector('[data-do=\"vsi:contanti\"]')" }],
  [V, ["vtutti"], { manda: ["POST", /\/checklist$/], detto: /17 cose aggiunte/, vero: "T.pack.length===19" }], [V, ["vkit:Mare"], { detto: "Mare: 5 cose aggiunte", vero: "T.pack.some(x=>x.name==='Costume da bagno')" }],
  [V, ["vlista:ritorno", "vritorno:"], { manda: ["PUT", /\/segni$/, { tipo: "risolto" }] }],
  [M, ["places", "explore:sight", "savemap"], { manda: ["POST", /\/idee$/], detto: "Salvato nelle idee" }], [M, ["places", "found:0", "starplace"], { manda: ["POST", /\/idee$/, { nome: "Osaka" }], detto: "Luogo salvato nelle idee" }], [M, ["whichmap", "mapview:day", "mnext", "placeinfo", "savepicked"], { manda: ["POST", /\/idee$/], detto: "Salvato nelle idee", vero: "T.ideas.length===3" }],
  // Dove si va, e che cosa si vede
  [P, ["go:money"], { vero: "nav==='money'&&location.pathname.endsWith('/spese')" }], [P, ["day:2027-07-17"], { vero: "nav==='plan'&&day==='2027-07-17'" }], [P, ["mostra:30:2027-07-17"], { vero: "nav==='plan'&&!!document.querySelector('[data-do=\"expand:30\"]')" }], [P, ["trips", "selecttrip:7"], { vero: "nav==='home'&&T.id==='7'", chiusa: true }],
  [P, ["city:0", "citymap:0"], { vero: "nav==='map'&&mapMode==='route'&&stopIndex===0" }], [P, ["js:settings()", "close"], { chiusa: true }], [P, ["deck:1"], { oggi: "2027-07-10", vero: "deckIndex===1" }],
  [P, ["ideascheda:mangiare"], { vero: "guScheda==='mangiare'" }], [P, ["ideatappa:11"], { vero: "guTappa==='11'" }], [P, ["idearipeti"], { chiede: /wiki/ }],
  [G, ["calendar:week"], { vero: "calendarMode==='week'&&document.querySelectorAll('.fieldCalendar .railweek:not(.letterdays)').length===1" }], [G, ["calendar:week", "calendar:month"], { vero: "calendarMode==='month'&&document.querySelectorAll('.fieldCalendar .railweek:not(.letterdays)').length>3" }], [G, ["calendar:week", "period:1"], { vero: "day>'2027-07-17'" }],
  [G, ["tomorrow"], { vero: "day==='2027-07-18'" }], [G, ["yesterday"], { vero: "day==='2027-07-16'" }], [G, ["expand:30"], { vero: "opened==='30'&&!!document.querySelector('.opened .eventtools')" }], [G, ["daymap"], { vero: "nav==='map'&&mapMode==='day'" }],
  [B, ["bookfilter:train"], { vero: "[...document.querySelectorAll('.passGroup')].filter(s=>!s.hidden).map(s=>s.dataset.kind).join()==='train'" }], [B, ["cercabiglietti"], { vero: "!document.querySelector('.findrail').hidden&&document.activeElement.id==='bookfind'" }], [B, ["cercabiglietti", "js:query.q='zzz';drawTickets()", "cercabiglietti"], { vero: "document.querySelector('.findrail').hidden&&query.q===''&&[...document.querySelectorAll('.coupon')].some(e=>!e.hidden)" }],
  [S, ["person:p0"], { vero: "costMember!=='all'&&" + testo(".sp-conto", "I tuoi conti") }], [S, ["person:p0", "person:all"], { vero: testo(".sp-conto", "I conti del viaggio") }], [S, ["expfilter:planned"], { vero: "!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spval:JPY"], { vero: testo(".sp-speso", "160") + "&&" + testo(".sp-speso", "¥") }],
  [S, ["spday:2027-07-15"], { vero: "!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spcat:"], { vero: "spCat==='Cibo'&&!!document.querySelector('[data-do=\"expense:1\"]')" }], [S, ["spday:2027-07-15", "spazzera"], { vero: "!!document.querySelector('[data-do=\"expense:1\"]')" }],
  [V, ["vlista:prima"], { vero: "listaV==='prima'&&!!document.querySelector('[data-do=\"newpack:prima\"]')" }], [V, ["vchi:0"], { vero: sceglie("vchi:0") }],
  [D, ["doccat:medical"], { vero: "docKind==='medical'&&" + sceglie("doccat:medical") }], [D, ["soloGruppo"], { vero: "docScope==='shared'" }],
  [M, ["mnext"], { vero: "stopIndex===1" }], [M, ["mnext", "mprev"], { vero: "stopIndex===0" }], [M, ["drawer"], { vero: "drawer===2" }], [M, ["drawer", "focus:1"], { vero: "stopIndex===1" }], [M, ["whichmap", "mapview:ideas"], { vero: "mapMode==='ideas'" }], [M, ["cityideas:10"], { vero: "mapMode==='ideas'&&cityIdeas==='10'&&mapped().every(p=>p.name!=='Fushimi Inari')" }],
  [M, ["whichmap", "mapview:day", "mapday:2027-07-16"], { vero: "mapMode==='day'&&day==='2027-07-16'" }], [M, ["reframe"], { vero: "mapEngine.getPitch()===0" }], [M, ["places", "found:0"], { chiusa: true, vero: testo(".placepopup", "Osaka") }], [M, ["places", "explore:sight"], { vero: "mapMode==='near'", detto: /luoghi disponibili/ }], [M, ["places", "explore:sight", "morehere"], { vero: "mapMode==='near'" }],
  [M, ["js:new Promise(r=>{const t=setInterval(()=>{if(cartina.atlante){clearInterval(t);r()}},50)})", "tilt"], { detto: "Per il 3D serve la connessione." }], [M, ["where"], { detto: /Posizione non disponibile/ }], [M, ["places", "js:document.querySelector('#placeQuery').value='Takoyaki inesistente'", "globalSearch"], { chiede: /photon/, vero: testo("#foundPlaces", "Ricerca online non disponibile") }],
  [G, ["newact", "js:document.querySelector('dialog [name=place]').value='Museo inventato'", "locate"], { vero: "!!document.querySelector('#locresults,#poshint').textContent.trim()" }],
  // File, copie, condivisione
  [B, [volo, "getfile:20:80"], { scheda: true }], [D, ["doc:81", "aprifile:81"], { scheda: true }], [P, ["custom", "pronto", "apricopia:80"], { scheda: true }], [B, [volo, "downloadticket:20"], { scheda: true, detto: "PDF pronto da salvare" }], [P, ["planpdf"], { finestra: "Scarica PDF" }], [P, ["planpdf", "planpdf:codici"], { scheda: true }],
  [P, ["more", "calendario"], { scarica: /\.ics$/ }], [B, ["copy:20"], { vero: "navigator.clipboard.readText().then(t=>t==='PROVA1')" }], [P, [via, "condividi"], { vero: "navigator.clipboard.readText().then(t=>t.endsWith('/invito/abc'))" }],
  [P, ["js:document.querySelector('#incolla').value='Conferma inventata'", "leggimail"], { finestra: /Compila da una mail/, vero: "document.querySelector('dialog[open] [name=mail]').value==='Conferma inventata'" }],
  // I consigli della guida: che cosa si compila per ogni tipo
  [P, ["idea:p0"], { finestra: "Nuova attività", vero: campo("name", "Museo finto") }], [P, ["ideascheda:mangiare", "idea:p1"], { finestra: "Nuova attività", vero: campo("name", "Trattoria finta") + "&&" + campo("time", "12:30") }],
  [P, ["ideascheda:dormire", "idea:p2"], { finestra: "Nuova prenotazione", vero: campo("name", "Locanda finta") }], [P, ["idea:c0"], { finestra: "Aggiungi tappa", vero: campo("city", "Kanazawa") }],
  [P, ["ideatappa:11", "ideascheda:mangiare", "ideamia"], { finestra: "Nuova attività", vero: campo("place", "Kyoto") + "&&" + campo("time", "12:30") }],
  [V, ["next"], { largo: true, vero: "document.querySelector('.vl-consigli .vl-striscia').scrollLeft>0" }], [V, ["next", "js:new Promise(r=>setTimeout(r,300))", "prev"], { largo: true, vero: "document.querySelector('.vl-consigli .vl-striscia').scrollLeft===0" }],
  // Qui il browser non dà il permesso: si vede che lo dice. L'arrivo di una notifica vera si prova solo su un telefono
  [P, [tu, "notifiche", "notifichesi:poco"], { detto: "Le notifiche sono bloccate" }],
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
  for (const s of strada) {
    if (s.startsWith("js:")) { await page.evaluate(async (c) => { await (0, eval)(c); }, s.slice(3)); continue; }
    const uno = /[:\d]$/.test(s) && !s.endsWith(":") ? `[data-do="${s}"]` : `[data-do="${s}"],[data-do^="${s}${s.endsWith(":") ? "" : ":"}"]`;
    // Una finestra che si sta chiudendo conta ancora come aperta: si riprova finché il comando è dove si può toccare
    await expect(async () => {
      const dove = (await page.locator("dialog[open]").count()) ? page.locator("dialog[open]") : page.locator("body");
      await dove.locator(uno).filter({ visible: true }).first().click({ timeout: 700 });
    }).toPass({ timeout: 6000 });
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
  scartamodifiche: "qualita", continua: "qualita", conflitti: "vero", scelgo: "vero", dopo: "vero", riprova: "vero", annulla: "vero", titoli: "vero", creaaltro: "vero", riprendicrea: "creazione.vero", sincronizzaprima: "mirate.vero", notificheno: "mirate.vero",
  preparatutto: "finale", salvacopia: "finale", rifaicopia: "finale", toglicopia: "finale",
  bozze: "comandi", bozza: "comandi", scarta: "comandi", letta: "comandi", scartaletta: "comandi", confermato: "comandi", copialocale: "comandi", taxi: "comandi", collegasi: "comandi", share: "comandi", docreset: "comandi", salda: "comandi", vprepara: "comandi", resolve: "comandi", undo: "comandi",
  fix: "comandi", lasciaviaggio: "comandi", pianoscelto: "comandi", dropidea: "comandi", larger: "comandi", smaller: "comandi", sortnear: "comandi", looknear: "comandi", porta: "comandi", bookreset: "comandi",
};
test("ogni comando del codice ha un risultato atteso", () => {
  const qui = new URL("../src/kippu/", import.meta.url), codice = readdirSync(qui).filter((n) => n.endsWith(".js") && n !== "icons.js").map((n) => readFileSync(new URL(n, qui), "utf8")).join("\n");
  const comandi = new Set([...codice.matchAll(/\bcase '(\w+)':/g)].map((m) => m[1])), scritti = new Set(ESITI.map(([, s]) => s.at(-1)!.split(":")[0]));
  expect([...comandi].filter((c) => !scritti.has(c) && !ALTROVE[c]).sort()).toEqual([]);
  for (const [c, dove] of Object.entries(ALTROVE)) expect(readFileSync(new URL(`${dove}.spec.ts`, import.meta.url), "utf8"), `${c} in ${dove}`).toMatch(new RegExp(c === "scartamodifiche" ? "Scarta modifiche" : c === "continua" ? "Continua a modificare" : c));
});
