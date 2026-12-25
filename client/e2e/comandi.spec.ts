// Tutti i comandi che si vedono: si parte da ogni sezione, si preme quello che c'è, e poi quello che si è aperto.
// Ogni comando si prova da una pagina appena caricata. Non dice che il risultato è giusto (lo dicono le altre prove):
// dice che il comando si raggiunge davvero col dito, che fa qualcosa e che non rompe niente
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { riempi, serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", acceptDownloads: true } as object);
const TUTTO = !!process.env.TUTTI_I_COMANDI;   // anche al terzo livello: due minuti invece di pochi secondi
const DOVE = { home: "panoramica", plan: "programma", map: "mappa", book: "prenotazioni", money: "spese", bag: "valigia", docs: "documenti", quest: "sidequest", impostazioni: "panoramica", tappa: "panoramica" };
const APRE: Record<string, string> = { impostazioni: "settings('tu')", tappa: "fai({dataset:{do:'stop:10'}})" };

type Visto = { comando: string; via: string[] };

for (const [sezione, pagina] of Object.entries(DOVE))
  test(`i comandi di ${sezione} si raggiungono, fanno qualcosa e non danno errori`, async ({ page, context }) => {
    test.setTimeout(240_000);
    const guai: string[] = [], muti: string[] = [], coperti: string[] = [], provati = new Set<string>();
    let adesso = "", rumore = 0;
    page.on("pageerror", (e) => guai.push(`${adesso}: ${e.message}`));
    context.on("page", (p) => { rumore++; void p.close().catch(() => {}); });
    page.on("download", () => rumore++);
    page.on("request", () => rumore++);
    page.on("filechooser", () => rumore++);
    const f = await serverFinto(page);
    riempi(f.viaggio);
    const partenza = JSON.stringify(f.viaggio);
    await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
    const parti = async () => {
      f.viaggio = JSON.parse(partenza);
      f.quest = null;
      await page.goto(`/trips/7/${pagina}`);
      await page.locator(".tabs").waitFor();
      if (APRE[sezione]) await page.evaluate((c) => (0, eval)(c), APRE[sezione]);
      await page.waitForTimeout(120);
    };
    // Quello che si può premere adesso: nella finestra, se ce n'è una aperta. Uno per nome: «apri la spesa 1» vale per tutte le spese
    const visibili = () => page.evaluate(() => {
      const dove = document.querySelector("dialog[open]") ?? document.body, nomi: Record<string, string> = {};
      for (const e of dove.querySelectorAll<HTMLElement>("[data-do]")) {
        if (e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !(e as HTMLButtonElement).disabled) nomi[e.dataset.do!] = "";
      }
      return Object.keys(nomi);
    });
    // Le altre sezioni (go) hanno la loro prova; le righe della Valigia (toggle, pack) hanno un codice nuovo a ogni caricamento
    const nome = (c: string) => { const [a, b = ""] = c.split(":"); return /^[a-z]{3,}$/i.test(b) && !/^(toggle|pack|vsi|vno)$/.test(a) ? `${a}:${b}` : a; };
    const daProvare = async (via: string[]) => { const nuovi = new Map<string, string>(); for (const c of await visibili()) if (!c.startsWith("go:") && !(via.length && /^(toggle|pack):/.test(c)) && !provati.has(nome(c)) && !nuovi.has(nome(c))) nuovi.set(nome(c), c); return [...nuovi.values()].map((comando) => ({ comando, via })); };
    const premi = async (c: string) => page.locator(`dialog[open] [data-do="${CSS_(c)}"], body:not(:has(dialog[open])) [data-do="${CSS_(c)}"]`).filter({ visible: true }).first().click({ timeout: 1500 });
    const firma = () => page.evaluate(() => document.body.innerHTML.length + "|" + document.body.innerText + "|" + scrollY + "|" + location.href + "|" + [...document.querySelectorAll("[class]")].map((e) => e.getAttribute("class")).join() + "|" + (document.activeElement as HTMLElement)?.outerHTML.slice(0, 80));
    // «Esci» ricarica la pagina, e la lettura può cadere a metà: null vuol dire che il comando ha portato via
    const seResta = <R>(lettura: Promise<R>) => lettura.catch(async (e: Error) => { if (!/context was destroyed/.test(e.message)) throw e; await page.waitForLoadState(); return null; });
    await parti();
    const coda: Visto[] = await daProvare([]);
    while (coda.length) {
      const { comando, via } = coda.shift()!;
      if (provati.has(nome(comando))) continue;
      provati.add(nome(comando));
      adesso = [...via, comando].join(" → ");
      await parti();
      try { for (const p of via) { await premi(p); await page.waitForTimeout(60); } } catch { coperti.push(adesso + " (strada)"); continue; }
      const prima = await firma(), r = rumore;
      try { await premi(comando); } catch { coperti.push(adesso); continue; }
      await page.waitForTimeout(120);
      const dopo = await seResta(firma());
      if (dopo === null) continue;
      if (prima === dopo && r === rumore) muti.push(adesso);
      if (via.length < (TUTTO ? 2 : 1) && !page.isClosed() && page.url().includes("/trips/7")) coda.push(...((await seResta(daProvare([...via, comando]))) ?? []));
    }
    mkdirSync("test-results/comandi", { recursive: true });
    writeFileSync(`test-results/comandi/${sezione}.json`, JSON.stringify({ provati: [...provati].sort(), muti, coperti, guai }, null, 1));
    expect(guai).toEqual([]);
    expect(coperti).toEqual([]);
    expect(muti.filter((m) => !/(doccat:all|vlista:dentro|vchi:tutti|globalSearch)$/.test(m))).toEqual([]);   // i filtri già scelti, e la ricerca vuota che lascia il cursore dov'è
  });
function CSS_(s: string) { return s.replace(/["\\]/g, "\\$&"); }

// I comandi che compaiono solo in una situazione precisa: ognuno col suo risultato, non solo «è successo qualcosa»
const mare = { id: 23, type: "hotel", title: "Ryokan Prova", date: "2027-07-18", end_date: "2027-07-20", place: "Kyoto", lat: 35.01, lng: 135.77, locale: "京都市東山区 1-1", prenotato: false, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" };
type Finto = Awaited<ReturnType<typeof serverFinto>>;
const CASI: { nome: string; pagina: string; largo?: number; cambia?: (f: Finto) => void; rotta?: [string, number, object]; prima?: string; premi: string[]; vedi: string | RegExp | ((page: Page, f: Finto) => Promise<unknown>) }[] = [
  { nome: "filtro dei biglietti per tipo", pagina: "prenotazioni", premi: ["bookfilter:treno|bookfilter:train"], vedi: /Haruka|Osaka/ },
  { nome: "filtri dei biglietti, poi azzera", pagina: "prenotazioni", premi: ["cercabiglietti", "refine", "bookreset"], vedi: (p) => expect(p.locator("dialog[open]")).toHaveCount(0) },
  { nome: "aggiungi un biglietto dal suo gruppo", pagina: "prenotazioni", largo: 1440, premi: ["addkind:"], vedi: (p) => expect(p.locator("dialog[open] form")).toBeVisible() },
  { nome: "comprato in un piano: vale per tutti", pagina: "prenotazioni", cambia: (f) => { f.viaggio.segni.push({ tipo: "piano", chiave: "bookings23", valore: "a", uid: null }); }, prima: "fai({dataset:{do:'ticket:23'}})", premi: ["bookstate:23", "confermato:tutti"], vedi: /Prenotato in tutti i piani/ },
  { nome: "indirizzo per il tassista, e copia", pagina: "prenotazioni", prima: "fai({dataset:{do:'ticket:23'}})", premi: ["taxi:23", "copialocale:23"], vedi: /Indirizzo copiato|Non riesco a copiarlo/ },
  { nome: "allega un documento privato: prima lo dice", pagina: "prenotazioni", cambia: (f) => { f.viaggio.allegati[1].privato = true; }, prima: "fai({dataset:{do:'collega:22:81'}})", premi: ["collegasi:22:81"], vedi: (_, f) => expect.poll(() => f.arrivate.some((a) => a.url.includes("81"))).toBe(true) },
  { nome: "condividi un documento privato", pagina: "documenti", cambia: (f) => { f.viaggio.allegati[1].privato = true; }, prima: "fai({dataset:{do:'privacy:81'}})", premi: ["share:81"], vedi: /Ora lo vede il gruppo/ },
  { nome: "documenti: nessun risultato, poi azzera", pagina: "documenti", prima: "docFind='zzzz';render()", premi: ["docreset"], vedi: /assicurazione/ },
  { nome: "salda un debito", pagina: "spese", premi: ["salda:"], vedi: async (p, f) => { await p.locator("dialog[open] form [type=submit], dialog[open] form .redbtn").first().click(); await expect.poll(() => f.arrivate.some((a) => /rimborsi/.test(a.url) && a.metodo === "POST" && Number(a.corpo.importo) > 0)).toBe(true); } },
  { nome: "spese di una categoria", pagina: "spese", premi: ["spcat:"], vedi: (p) => expect(p.locator('[data-do^="spcat:"][aria-pressed="true"]')).toHaveCount(1) },
  { nome: "spese in un'altra valuta", pagina: "spese", premi: ["spval:JPY"], vedi: (p) => expect(p.locator('[data-do="spval:JPY"]')).toHaveAttribute("aria-pressed", "true") },
  { nome: "valigia vuota: la prepara Kippu", pagina: "valigia", cambia: (f) => { f.viaggio.checklist = []; }, premi: ["vprepara"], vedi: (p) => expect.poll(() => p.locator('[data-do^="toggle:"]').count()).toBeGreaterThan(5) },
  { nome: "da sistemare: già organizzato, e si riapre", pagina: "panoramica", cambia: (f) => { f.viaggio.bookings.splice(1, 1); }, prima: "tasks().length||null;fai({dataset:{do:'task:'+tasks().find(q=>q.kind==='stay').k}})", premi: ["resolve:"], vedi: async (p) => { await expect(p.locator("#status")).toContainText("Segnato come organizzato"); await p.waitForTimeout(420); await p.evaluate(() => (0, eval)("fai({dataset:{do:'tasks'}})")); await p.locator('[data-do^="undo:"]').click(); await expect(p.locator("#status")).toContainText("Promemoria riaperto"); } },
  { nome: "da sistemare: manca la notte, si aggiunge l'hotel", pagina: "panoramica", cambia: (f) => { f.viaggio.bookings.splice(1, 1); }, prima: "fai({dataset:{do:'task:'+tasks().find(q=>q.kind==='stay').k}})", premi: ["fix:"], vedi: (p) => expect(p.locator("dialog[open] form")).toBeVisible() },
  { nome: "chi non ha creato il viaggio può uscirne", pagina: "panoramica", cambia: (f) => { f.viaggio.trip.sei_creatore = false; }, prima: "settings('viaggio')", premi: ["lasciaviaggio", "toglisi:"], vedi: (_, f) => expect.poll(() => f.arrivate.some((a) => a.metodo === "DELETE" && /members/.test(a.url))).toBe(true) },
  { nome: "tieni un piano solo", pagina: "programma", prima: "fai({dataset:{do:'tienipiano'}})", premi: ["pianoscelto"], vedi: /Hai scelto il piano/ },
  { nome: "togli un posto dalle idee", pagina: "mappa", prima: "chooseMap('ideas')", premi: ["placeinfo", "dropidea:"], vedi: (_, f) => expect.poll(() => f.arrivate.some((a) => /idee/.test(a.url))).toBe(true) },
  { nome: "ingrandisci e riduci la mappa", pagina: "mappa", largo: 1440, premi: ["larger", "smaller"], vedi: (p) => expect(p.locator('[data-do="larger"]')).toBeVisible() },
  { nome: "luoghi in zona: ordina e guarda", pagina: "mappa", prima: "nearby=[{name:'Zoo',xy:[34.69,135.5],dist:1,subtitle:'1 km',icon:'MapPin'},{name:'Arco',xy:[34.7,135.5],dist:2,subtitle:'2 km',icon:'MapPin'}];photoList()", premi: ["sortnear:name"], vedi: async (p) => { const primo = p.locator('[data-do^="looknear:"]').first(); await expect(primo).toContainText("Arco"); await primo.click(); await expect(p.locator("dialog[open]")).toHaveCount(0); } },
  { nome: "da una mail escono due prenotazioni: una si scarta, l'altra si apre", pagina: "prenotazioni", rotta: ["/leggi", 200, { prenotazioni: [{ ...mare, id: undefined, title: "Primo letto" }, { ...mare, id: undefined, title: "Secondo letto", date: "2027-07-19" }] }],
    prima: "importBox('Conferma inventata di due hotel')", premi: ["=Leggi", "scartaletta:0", "letta:0"], vedi: (p) => expect(p.locator("dialog[open] form")).toHaveCount(1) },
  { nome: "in dogana, le cose da avere in mano si spuntano", pagina: "programma", cambia: (f) => { f.viaggio.activities[0].title = "Immigrazione con passaporto, codice QR"; }, prima: "selectDay('2027-07-17')", premi: ["porta:"], vedi: (p) => expect(p.locator('[data-do^="porta:"][aria-pressed="true"]')).toHaveCount(1) },
  { nome: "il server rifiuta una modifica: si scarta", pagina: "programma", rotta: ["/activities", 400, { error: "Rifiutata per prova" }], prima: "upsert('activities',{id:uid(),name:'Museo rifiutato',date:'2027-07-17',time:'12:00',place:'Osaka',type:'visita'},'Salvata')", premi: ["bozze", "scarta:"], vedi: /Modifica scartata/ },
  { nome: "il server rifiuta una modifica: si corregge, con quello che avevi scritto", pagina: "programma", rotta: ["/activities", 400, { error: "Rifiutata per prova" }], prima: "upsert('activities',{id:uid(),name:'Museo rifiutato',date:'2027-07-17',time:'12:00',place:'Osaka',type:'visita'},'Salvata')", premi: ["bozze", "bozza:"], vedi: async (p) => { await expect(p.locator("dialog[open] form")).toContainText("Rifiutata per prova"); await expect(p.locator('dialog[open] form [name="name"]')).toHaveValue("Museo rifiutato"); } },
];
for (const c of CASI) test(`comando in situazione: ${c.nome}`, async ({ page }) => {
  const errori: string[] = [];
  page.on("pageerror", (e) => errori.push(e.message));
  await page.setViewportSize({ width: c.largo ?? 390, height: c.largo ? 940 : 844 });
  const f = await serverFinto(page);
  riempi(f.viaggio);
  f.viaggio.bookings.push(mare as never);
  c.cambia?.(f);
  if (c.rotta) { const [fine, status, json] = c.rotta; await page.route((u) => u.pathname.endsWith(fine), (r) => r.fulfill({ status, json, headers: { "x-kippu": "1" } })); }
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+09:00"));
  await page.goto(`/trips/7/${c.pagina}`);
  await page.locator(`[data-do^="go:"]`).filter({ visible: true }).first().waitFor({ timeout: 8000 });
  await page.waitForTimeout(150);
  if (c.prima) await page.evaluate((x) => (0, eval)(x), c.prima);
  for (const p of c.premi) {
    if (p !== c.premi[0]) await page.waitForTimeout(420);   // due tocchi più vicini di così, nello stesso punto, Kippu li prende per uno
    const dove = (await page.locator("dialog[open]").count()) ? page.locator("dialog[open]") : page.locator("body");   // con una finestra aperta conta solo quella
    const quale = p.startsWith("=") ? dove.getByRole("button", { name: p.slice(1), exact: true }) : dove.locator(p.split("|").map((x) => `[data-do^="${x}"]`).join());
    await quale.filter({ visible: true }).first().click({ timeout: 4000 });
  }
  if (typeof c.vedi === "function") await c.vedi(page, f); else await expect(page.locator("body")).toContainText(c.vedi);
  expect(errori).toEqual([]);
});
