// Due versioni compilate dell'app, un gesto alla volta e a turno, nello stesso Chrome: stessi dati, stesso orologio, processore rallentato 4 volte.
//   ../server/node_modules/.bin/tsx strumenti/confronto.ts http://localhost:5196 http://localhost:5192 normale|grande [ripetizioni] [ripetizioni degli scorrimenti, 0 = niente]
// Tocchi, tre tempi diversi:
//  - lavoroSincrono: quanto dura el.click(), cioè il JavaScript del tocco. NON è il tempo per aprire una pagina
//  - rispostaApprossimata: dal tocco a due requestAnimationFrame dopo. Stima quando si vede qualcosa di nuovo, non lo misura
//  - tuttoFermo: dal tocco a immagini pronte e animazioni finite
// Nelle misure salvate prima del 24/12/2026 si chiamavano calcolo, primo e fine: stesso calcolo, si confrontano così come sono (`nomiStorici`).
// Scorrimenti: un dito sintetico (Input.synthesizeScrollGesture), andata e ritorno. Se la pagina non si muove davvero la misura è «valida: false» e il comando esce con errore.
// È un laboratorio: un dito vero su un telefono vero, la batteria e il calore restano da provare a mano.
import { writeFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { serverFinto, viaggioPieno } from "../e2e/finto.ts";

const [prima, dopo, misura, quante = "24", quanteScorse = quante] = process.argv.slice(2), RISCALDA = 4;
const basi = { prima, dopo };
for (const b of Object.values(basi)) if (new URL(b).hostname !== "localhost") throw new Error("Solo su localhost");
const viaggio = misura === "grande" ? viaggioPieno(90, 250, 1000) : viaggioPieno(20, 25, 80);
const percentile = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] * 10) / 10; };
const riga = (v: number[]) => ({ n: v.length, mediana: percentile(v, 0.5), p95: percentile(v, 0.95), massimo: percentile(v, 1) });

type Tempi = { lavoroSincrono: number; rispostaApprossimata: number; tuttoFermo: number };
// Un gesto: il nome, e dove si tocca. Senza nome serve solo ad arrivare al prossimo
const GIRO: [string, string][] = [
  ["Home → Programma", '.tabs [data-do="go:plan"]'],
  ["apre un'attività del giorno", '.dayAgenda [data-do^="expand:"]'],
  ["", '[data-do="calendar:month"]'],   // le frecce del giorno ci sono solo col mese
  ["cambia giorno", '.dayAgenda [data-do="tomorrow"]'],
  ["", '.dayAgenda [data-do="yesterday"]'],
  ["Mese → Settimana", '[data-do="calendar:week"]'],
  ["settimana successiva", '[data-do="period:1"]'],
  ["", '[data-do="period:-1"]'],
  ["", '[data-do="calendar:month"]'],
  ["Agenda → Mappa", '.dayAgenda [data-do="daymap"]'],
  ["Mappa → Agenda", '.tabs [data-do="go:plan"]'],
  ["Programma → Biglietti", '.tabs [data-do="go:book"]'],
  ["filtro nei Biglietti", ".typeTab:not(.current)"],
  ["Biglietti → Home", '.tabs [data-do="go:home"]'],
];
const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost"] });
async function apri(base: string, dito = false) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome", serviceWorkers: "block", ...(dito ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  page.on("console", (m) => { if (/MIME type/.test(m.text())) throw new Error(m.text()); });   // una mappa che non si carica falserebbe «Agenda → Mappa»
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
  (await serverFinto(page)).viaggio = structuredClone(viaggio) as never;
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript("globalThis.__name = (f) => f");   // tsx lo mette nelle funzioni che poi girano nella pagina
  await page.addInitScript(() => { const w = window as unknown as { lunghi: number[] }; w.lunghi = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => w.lunghi.push(e.duration))).observe({ type: "longtask" }); });
  await page.goto(`${base}/trips/7/panoramica`);
  await page.locator(".tabs").waitFor();
  await page.waitForTimeout(1500);
  return Object.assign(page, { cdp });
}
const tocca = (page: Page, sel: string) => page.evaluate(async (s) => {
  const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.checkVisibility());
  if (!el) throw new Error("Non c'è " + s);
  const foto = () => new Promise<number>((ok) => requestAnimationFrame(ok)), canale = new MessageChannel();
  const t0 = await foto(), a = performance.now();
  el.click();
  const lavoroSincrono = performance.now() - a;
  const rispostaApprossimata = await new Promise<number>((ok) => requestAnimationFrame(() => { canale.port1.onmessage = () => requestAnimationFrame((t) => ok(t - t0)); canale.port2.postMessage(0); }));
  const vere = document.getAnimations().filter((x) => x.effect?.getComputedTiming().endTime !== Infinity && x.playState === "running");
  const immagini = [...document.images].filter((i) => { if (i.complete && !i.naturalWidth) return false; const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  await Promise.race([Promise.allSettled([...vere.map((x) => x.finished), ...immagini.map((i) => i.decode())]), new Promise((ok) => setTimeout(ok, 1500))]);
  return { lavoroSincrono, rispostaApprossimata, tuttoFermo: (await foto()) - t0 };
}, sel) as Promise<Tempi>;

const pagine = { prima: await apri(prima), dopo: await apri(dopo) }, tempi: Record<string, Record<string, Tempi[]>> = {};
for (let i = 0; i < RISCALDA + Number(quante); i++) {
  // Un giro per una, cominciando ogni volta dall'altra: se il Mac rallenta, rallenta per tutte e due
  for (const v of i % 2 ? (["dopo", "prima"] as const) : (["prima", "dopo"] as const)) {
    await pagine[v].bringToFront();
    for (const [nome, sel] of GIRO) {
      const inizio = Date.now();
      const t = await tocca(pagine[v], sel);
      if (process.env.DIMMI) console.error(v, sel, Date.now() - inizio, JSON.stringify(t));
      if (nome && i >= RISCALDA) ((tempi[nome] ??= { prima: [], dopo: [] })[v]).push(t);
    }
    if (i === RISCALDA - 1) await pagine[v].evaluate(() => { (window as unknown as { lunghi: number[] }).lunghi.length = 0; });
  }
}
const esiti: Record<string, unknown> = {};
for (const [nome, t] of Object.entries(tempi)) esiti[nome] = Object.fromEntries((["lavoroSincrono", "rispostaApprossimata", "tuttoFermo"] as const).map((k) => [k, { prima: riga(t.prima.map((x) => x[k])), dopo: riga(t.dopo.map((x) => x[k])) }]));
const lunghi: Record<string, unknown> = {};
for (const v of ["prima", "dopo"] as const) {
  const l = await pagine[v].evaluate(() => (window as unknown as { lunghi: number[] }).lunghi);
  lunghi[v] = { "blocchi oltre 50 ms": l.length, "oltre 100 ms": l.filter((x) => x > 100).length, "ms bloccati in tutto": Math.round(l.reduce((a, b) => a + b, 0)) };
  await pagine[v].context().close();
}

// ---- Lo scorrimento. Ogni posto: come ci si arriva, che cosa scorre, e che cosa si conta come riga
const POSTI: [string, string[], string, string][] = [
  ["Biglietti", ['.tabs [data-do="go:book"]'], "", "#bookresults .coupon"],
  ["Programma", ['.tabs [data-do="go:plan"]'], "", ".dayAgenda .event"],
  ["Mappa, elenco dei luoghi", ['.tabs [data-do="go:map"]', '?.mp[data-altezza="0"] .mp-maniglia', '?.mp[data-altezza="1"] .mp-maniglia'], ".mp-corpo", ".mp-corpo [data-do]"],
  ["Mappa, trascinata", ['.tabs [data-do="go:map"]', '?.mp[data-altezza="2"] .mp-maniglia', '?.mp[data-altezza="0"] .mp-maniglia'], "#geo", ""],   // qui non scorre una pagina: si guarda di quanti px si sposta il centro di partenza
];
const MOSSA = 2400, VELOCE = 3000, MINIMO = 200;   // px, px al secondo, e sotto quanto non è uno scorrimento
type Scorsa = { mosso: number; tornato: number; disponibile: number; righe: number; fotogrammi: number[]; mossi: number[]; blocchi: number; immagini: number; altezze: number; salti: number };
const dita = { prima: await apri(prima, true), dopo: await apri(dopo, true) }, scorse: Record<string, Record<string, Scorsa[]>> = {};
async function scorri(page: (typeof dita)["prima"], [, passi, chi, righe]: (typeof POSTI)[number]): Promise<Scorsa> {
  for (const p of passi) if (!p.startsWith("?")) await tocca(page, p); else if (await page.locator(p.slice(1)).count()) await tocca(page, p.slice(1));
  const mappa = chi === "#geo";
  if (mappa && !(await page.locator("#geo .maplibregl-canvas").count())) throw new Error("La mappa non si è aperta: chi serve i file deve dare ai .mjs il tipo text/javascript");
  const quanto = await page.evaluate(([c, r]) => {
    const e = c ? document.querySelector(c)! : document.scrollingElement!, w = window as unknown as { corsa: { ferma: () => object }; lunghi: number[] };
    const carta = c === "#geo" ? (0, eval)("mpMappa") : null, fermo = carta?.getCenter(), m0 = carta?.project(fermo).x, dove = () => (carta ? m0 - carta.project(fermo).x : e.scrollTop);
    e.scrollTop = 0;
    const alto = () => (c ? e.getBoundingClientRect().top : 0), sopra = () => [...document.querySelectorAll(r || "nessuna")].filter((x) => x.getBoundingClientRect().bottom < alto()).length;
    const pronte = () => [...document.images].filter((i) => i.complete && i.naturalWidth).length;
    const fotogrammi: number[] = [], mossi: number[] = [], b0 = w.lunghi.length, i0 = pronte();
    let t0 = 0, dov = dove(), vivo = true, massimo = 0, righe = 0, h = e.scrollHeight, altezze = 0, salti = 0, guida: Element | undefined, posto = 0;
    const passo = (t: number) => {
      // Il dito finto si stacca in fondo e riparte: un ritardo a pagina ferma non è uno scatto. Si contano anche a parte
      const qui = dove();
      if (t0) { fotogrammi.push(t - t0); mossi.push(Math.abs(qui - dov) >= 1 ? 1 : 0); }
      dov = qui;
      t0 = t;
      massimo = Math.max(massimo, dove());
      if (Math.abs(e.scrollHeight - h) > 1) { altezze++; h = e.scrollHeight; }
      // Un salto che si vede: una riga nello schermo si sposta senza che c'entri il dito
      const ora = guida?.getBoundingClientRect(), giu = ora && ora.top + e.scrollTop;
      if (giu !== undefined && Math.abs(giu - posto) > 1) salti++;
      if (!ora || ora.bottom < alto() || ora.top > innerHeight) guida = [...document.querySelectorAll(r || "nessuna")].find((x) => { const q = x.getBoundingClientRect(); return q.height && q.top >= alto() && q.top < innerHeight; });
      if (guida) posto = guida.getBoundingClientRect().top + e.scrollTop;
      if (vivo) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    Object.assign(w, { corsa: { mezzo: () => { righe = sopra(); }, ferma: () => { vivo = false; return { mosso: Math.round(massimo), tornato: Math.round(dove()), righe, fotogrammi, mossi, blocchi: w.lunghi.length - b0, immagini: pronte() - i0, altezze, salti }; } } });
    return c === "#geo" ? 240 : e.scrollHeight - e.clientHeight;
  }, [chi, righe]);
  const strada = quanto < MINIMO ? 0 : Math.min(MOSSA, quanto), y = mappa ? 300 : chi ? 700 : 500;
  if (strada > 0) for (const verso of [-1, 1]) {
    await page.cdp.send("Input.synthesizeScrollGesture", { x: mappa ? (verso < 0 ? 320 : 70) : 195, y, ...(mappa ? { xDistance: verso * strada } : { yDistance: verso * strada }), speed: mappa ? 600 : VELOCE, gestureSourceType: "touch", preventFling: true });
    if (verso < 0) await page.evaluate(() => (window as unknown as { corsa: { mezzo: () => void } }).corsa.mezzo());
  }
  // L'ultimo spostamento arriva sullo schermo qualche fotogramma dopo la fine del gesto
  await page.evaluate(() => new Promise<void>((ok) => { let n = 6; const p = () => (n-- ? requestAnimationFrame(p) : ok()); p(); }));
  return { ...(await page.evaluate(() => (window as unknown as { corsa: { ferma: () => object } }).corsa.ferma())) as Omit<Scorsa, "disponibile">, disponibile: quanto };
}
for (let i = 0; i < (Number(quanteScorse) && RISCALDA + Number(quanteScorse)); i++) for (const v of i % 2 ? (["dopo", "prima"] as const) : (["prima", "dopo"] as const)) {
  await dita[v].bringToFront();
  for (const p of POSTI) { const s = await scorri(dita[v], p); if (i >= RISCALDA) ((scorse[p[0]] ??= { prima: [], dopo: [] })[v]).push(s); }
}
await browser.close();
const una = (n: number) => Math.round(n * 10) / 10;
const scorrimento = Object.fromEntries(Object.entries(scorse).map(([nome, vv]) => [nome, Object.fromEntries(Object.entries(vv).map(([v, l]) => {
  const f = l.flatMap((s) => s.fotogrammi), mossi = l.flatMap((s) => s.fotogrammi.filter((_, i) => s.mossi[i])), strada = l[0].disponibile < MINIMO ? 0 : Math.min(MOSSA, l[0].disponibile);
  return [v, {
    valida: strada > 0 && l.every((s) => s.mosso >= Math.min(MOSSA, s.disponibile) * 0.9),
    ...(strada ? {} : { perche: `c'è da scorrere meno di ${MINIMO} px: non è uno scorrimento` }),
    "px chiesti": strada, "px percorsi": riga(l.map((s) => s.mosso)), "righe attraversate": riga(l.map((s) => s.righe)),
    "ms fra i fotogrammi": riga(f), "% fotogrammi lenti (oltre 20 ms)": una(f.filter((x) => x > 20).length / f.length * 100), "% lenti mentre si muove": una(mossi.filter((x) => x > 20).length / mossi.length * 100), "fotogrammi oltre 50 ms": f.filter((x) => x > 50).length,
    "blocchi oltre 50 ms": l.reduce((a, s) => a + s.blocchi, 0), "immagini arrivate mentre scorre": riga(l.map((s) => s.immagini)),
    "torna al punto di partenza": l.filter((s) => Math.abs(s.tornato) <= 10).length + " su " + l.length, "la pagina cambia altezza (volte)": riga(l.map((s) => s.altezze)), "salti visibili": riga(l.map((s) => s.salti)),
  }];
}))]));
// I campioni uno per uno, senza niente della macchina o della persona: servono a rifare i conti
const campioni = { gesti: tempi, scorrimento: Object.fromEntries(Object.entries(scorse).map(([n, vv]) => [n, Object.fromEntries(Object.entries(vv).map(([v, l]) => [v, l.map((s) => ({ ...s, fotogrammi: s.fotogrammi.map(una) }))]))])) };
console.log(JSON.stringify({ misura, ripetizioni: Number(quante), riscaldamento: RISCALDA, rallentamento: 4, gestoSintetico: true, nomiStorici: { lavoroSincrono: "calcolo", rispostaApprossimata: "primo", tuttoFermo: "fine" }, gesti: esiti, lunghi, scorrimento }, null, 1));
if (process.env.CAMPIONI) writeFileSync(process.env.CAMPIONI, JSON.stringify(campioni));
if (Object.values(scorrimento).some((vv) => Object.values(vv).some((x) => !x.valida && !("perche" in x)))) { console.error("Misura invalida: qualcosa non ha scorso davvero"); process.exitCode = 1; }
