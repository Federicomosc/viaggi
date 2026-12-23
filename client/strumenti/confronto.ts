// Due versioni compilate dell'app, un gesto alla volta e a turno, nello stesso Chrome: stessi dati, stesso orologio, processore rallentato 4 volte.
//   node strumenti/confronto.ts http://localhost:5196 http://localhost:5192 normale|grande [ripetizioni]
// Per ogni gesto: `calcolo` = quanto il tocco tiene occupata la pagina; `primo` = dal tocco al primo fotogramma nuovo;
// `fine` = dal tocco a immagini pronte e animazioni finite. È un laboratorio: non dice niente di un telefono vero o della batteria.
import { chromium, type Page } from "@playwright/test";
import { serverFinto, viaggioPieno } from "../e2e/finto.ts";

const [prima, dopo, misura, quante = "24"] = process.argv.slice(2), RISCALDA = 4;
const basi = { prima, dopo };
for (const b of Object.values(basi)) if (new URL(b).hostname !== "localhost") throw new Error("Solo su localhost");
const viaggio = misura === "grande" ? viaggioPieno(90, 250, 1000) : viaggioPieno(20, 25, 80);
const percentile = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] * 10) / 10; };
const riga = (v: number[]) => ({ n: v.length, mediana: percentile(v, 0.5), p95: percentile(v, 0.95), massimo: percentile(v, 1) });

type Tempi = { calcolo: number; primo: number; fine: number };
// Un gesto: il nome, e dove si tocca. Senza nome serve solo ad arrivare al prossimo
const GIRO: [string, string][] = [
  ["Home → Programma", '.tabs [data-do="go:plan"]'],
  ["apre un'attività del giorno", '.dayAgenda [data-do^="expand:"]'],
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
async function apri(base: string) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome", serviceWorkers: "block" });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
  (await serverFinto(page)).viaggio = structuredClone(viaggio) as never;
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await page.addInitScript(() => { const w = window as unknown as { lunghi: number[] }; w.lunghi = []; new PerformanceObserver((l) => l.getEntries().forEach((e) => w.lunghi.push(e.duration))).observe({ type: "longtask" }); });
  await page.goto(`${base}/trips/7/panoramica`);
  await page.locator(".tabs").waitFor();
  await page.waitForTimeout(1500);
  return page;
}
const tocca = (page: Page, sel: string) => page.evaluate(async (s) => {
  const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.checkVisibility());
  if (!el) throw new Error("Non c'è " + s);
  const foto = () => new Promise<number>((ok) => requestAnimationFrame(ok)), canale = new MessageChannel();
  const t0 = await foto(), a = performance.now();
  el.click();
  const calcolo = performance.now() - a;
  const primo = await new Promise<number>((ok) => requestAnimationFrame(() => { canale.port1.onmessage = () => requestAnimationFrame((t) => ok(t - t0)); canale.port2.postMessage(0); }));
  const vere = document.getAnimations().filter((x) => x.effect?.getComputedTiming().endTime !== Infinity && x.playState === "running");
  const immagini = [...document.images].filter((i) => { if (i.complete && !i.naturalWidth) return false; const r = i.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; });
  await Promise.race([Promise.allSettled([...vere.map((x) => x.finished), ...immagini.map((i) => i.decode())]), new Promise((ok) => setTimeout(ok, 1500))]);
  return { calcolo, primo, fine: (await foto()) - t0 };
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
for (const [nome, t] of Object.entries(tempi)) esiti[nome] = Object.fromEntries((["calcolo", "primo", "fine"] as const).map((k) => [k, { prima: riga(t.prima.map((x) => x[k])), dopo: riga(t.dopo.map((x) => x[k])) }]));
const altro: Record<string, unknown> = {};
for (const v of ["prima", "dopo"] as const) {
  await pagine[v].bringToFront();
  const lunghi = await pagine[v].evaluate(() => (window as unknown as { lunghi: number[] }).lunghi);
  await tocca(pagine[v], '.tabs [data-do="go:plan"]');
  const f = await pagine[v].evaluate(() => new Promise<number[]>((ok) => {
    const l: number[] = []; let p = 0, su = 40;
    const passo = (t: number) => { if (p) l.push(t - p); p = t; const y = scrollY; scrollBy(0, su); if (scrollY === y) su = -su; if (l.length < 180) requestAnimationFrame(passo); else ok(l); };
    requestAnimationFrame(passo);
  }));
  altro[v] = { "thread principale: blocchi oltre 50 ms": lunghi.length, "oltre 100 ms": lunghi.filter((x) => x > 100).length, "ms bloccati in tutto": Math.round(lunghi.reduce((a, b) => a + b, 0)), "scorrimento del Programma, ms fra i fotogrammi": riga(f), "% fotogrammi entro 20 ms": Math.round(f.filter((x) => x <= 20).length / f.length * 1000) / 10 };
}
await browser.close();
console.log(JSON.stringify({ misura, ripetizioni: Number(quante), riscaldamento: RISCALDA, rallentamento: 4, gesti: esiti, altro }, null, 1));
