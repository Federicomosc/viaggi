// Misura la versione finale (compilata), col processore rallentato 4 volte e un viaggio inventato:
//   ../server/node_modules/.bin/tsx strumenti/prestazioni.ts http://localhost:5192 normale|grande
// 5 aperture a freddo e 20 ripetizioni per gesto. Da lanciare da sola: altri programmi pesanti falsano i tempi.
import { chromium } from "@playwright/test";
import { serverFinto, viaggioPieno } from "../e2e/finto.ts";

const [base, misura] = process.argv.slice(2);
if (new URL(base).hostname !== "localhost") throw new Error("Solo su localhost");
const viaggio = misura === "grande" ? viaggioPieno(90, 250, 1000) : viaggioPieno(20, 25, 80);
const percentile = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)] * 10) / 10; };
const riga = (v: number[]) => ({ n: v.length, mediana: percentile(v, 0.5), p95: percentile(v, 0.95), peggiore: percentile(v, 1) });
const browser = await chromium.launch({ channel: "chrome" });

async function apri(pagina = "panoramica") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome", serviceWorkers: "block" });
  const page = await context.newPage(), cdp = await context.newCDPSession(page);
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
  const finto = await serverFinto(page);
  finto.viaggio = viaggio as typeof finto.viaggio;
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  let byte = 0;
  cdp.on("Network.loadingFinished", (e) => { byte += e.encodedDataLength; });
  await page.addInitScript(() => {
    const w = window as unknown as { lunghi: number[]; pronta?: number; grande: number; salti: number };
    w.grande = w.salti = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.grande = e.startTime; })).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => (l.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]).forEach((e) => { if (!e.hadRecentInput) w.salti += e.value; })).observe({ type: "layout-shift", buffered: true });
    w.lunghi = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => w.lunghi.push(e.duration))).observe({ type: "longtask", buffered: true });
    // l'orologio finto ferma Date, non le prestazioni
    new MutationObserver((_, o) => { if (document.querySelector(".tabs")) { w.pronta = document.timeline.currentTime as number; o.disconnect(); } }).observe(document, { childList: true, subtree: true });
  });
  await page.goto(`${base}/trips/7/${pagina}`);
  await page.waitForFunction(() => (window as unknown as { pronta?: number }).pronta);
  const pronta = await page.evaluate(() => (window as unknown as { pronta: number }).pronta);
  return { context, page, pronta, byte: () => byte };
}

const esiti: Record<string, unknown> = {}, aperture: number[] = [], subito: number[] = [], dopo: number[] = [], grande: number[] = [], salti: number[] = [];
for (let i = 0; i < 5; i++) {
  const { context, page, pronta, byte } = await apri();
  aperture.push(pronta);
  subito.push(byte() / 1024);
  if (!i) { await page.waitForTimeout(4500); dopo.push(byte() / 1024); }   // la mappa, se si scarica da sola, parte entro 3 secondi. I byte non cambiano: basta una volta
  else await page.waitForTimeout(1500);
  const v = await page.evaluate(() => { const w = window as unknown as { grande: number; salti: number }; return [w.grande, w.salti]; });
  grande.push(v[0]); salti.push(v[1] * 1000);
  await context.close();
}
esiti["elemento più grande disegnato, LCP di laboratorio (ms)"] = riga(grande);
esiti["spostamenti da soli, CLS di laboratorio (millesimi)"] = riga(salti);
esiti["apertura a freddo (ms)"] = riga(aperture);
esiti["KB scaricati all'apertura"] = riga(subito);
esiti["KB dopo 4,5 s senza toccare niente"] = riga(dopo);

const { page } = await apri();
// Dal tocco al fotogramma successivo già disegnato
const tocca = (sel: string) => page.evaluate(async (s) => {
  const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.checkVisibility());
  if (!el) throw new Error("Non c'è " + s);
  const canale = new MessageChannel();
  const t0 = await new Promise<number>((ok) => requestAnimationFrame(ok));
  el.click();
  return new Promise<number>((ok) => requestAnimationFrame(() => { canale.port1.onmessage = () => requestAnimationFrame((t) => ok(t - t0)); canale.port2.postMessage(0); }));
}, sel);
const gesti: Record<string, number[]> = {};
const segna = async (nome: string, sel: string) => { (gesti[nome] ??= []).push(await tocca(sel)); };
for (let i = 0; i < 20; i++) {
  await segna("Home → Programma", '.tabs [data-do="go:plan"]');
  await segna("Programma → Biglietti", '.tabs [data-do="go:book"]');
  await segna("apre un biglietto", '[data-do^="ticket:"]');
  await page.keyboard.press("Escape");
  await page.waitForTimeout(60);
  await segna("filtro nei Biglietti", '.typeTab:not(.current)');
  await segna("Biglietti → Home", '.tabs [data-do="go:home"]');
}
// Scorrimento dei Biglietti: quanto passa fra un fotogramma e l'altro
await tocca('.tabs [data-do="go:book"]');
const fotogrammi = await page.evaluate(() => new Promise<number[]>((ok) => {
  const v: number[] = []; let prima = 0;
  const passo = (t: number) => { if (prima) v.push(t - prima); prima = t; scrollBy(0, 40); if (v.length < 180) requestAnimationFrame(passo); else ok(v); };
  requestAnimationFrame(passo);
}));
esiti["scorrimento: ms fra i fotogrammi"] = riga(fotogrammi);
esiti["scorrimento: % entro 20 ms"] = Math.round(fotogrammi.filter((v) => v <= 20).length / fotogrammi.length * 1000) / 10;
// Memoria dopo aver aperto e chiuso tutto venti volte, e dopo altre venti
const lunghi = await page.evaluate(() => (window as unknown as { lunghi: number[] }).lunghi);   // prima dei giri a raffica qui sotto
const cdp = await page.context().newCDPSession(page);
const memoria = async () => { await cdp.send("HeapProfiler.collectGarbage"); return Math.round((await cdp.send("Runtime.getHeapUsage")).usedSize / 1048576 * 10) / 10; };
const giro = () => page.evaluate(() => { for (const p of ["plan", "book", "money", "bag", "docs", "home"]) document.querySelector<HTMLElement>(`.sidebar [data-do="go:${p}"]`)!.click(); });
for (let i = 0; i < 5; i++) await giro();
const mb = [await memoria()];
for (let i = 0; i < 20; i++) await giro();
mb.push(await memoria());
esiti["memoria (MB) prima e dopo 20 giri"] = mb.join(" → ");
esiti["gesti (ms)"] = Object.fromEntries(Object.entries(gesti).map(([k, v]) => [k, riga(v)]));
esiti["blocchi oltre 100 ms durante i gesti"] = lunghi.filter((d) => d > 100).length;
await browser.close();
console.log(JSON.stringify({ misura, base, ...esiti }, null, 1));
