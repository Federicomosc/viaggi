// Misura la Mappa compilata con la rete e la cartina VERE (OpenFreeMap), su viaggi inventati. Da client/:
//   npx vite build --config e2e/finale.config.ts --outDir <cartella>
//   ../server/node_modules/.bin/tsx strumenti/mappa-vera.mts <cartella> <uscita.json> <apertura|gesti> <luoghi> [cpu=4] [rete=vera|lenta] [volte=5] [schermo=telefono|computer] [parti=riapertura,tocchi,moto,memoria]
// «apertura»: a freddo (niente in memoria) e a caldo (l'app già usata su questo telefono). «gesti»: riapertura, giorni, luoghi, trascinamento, memoria.
// Da lanciare da sola: altri programmi pesanti falsano i tempi. A differenza di misura-mappa.ts qui non si intercetta niente: le richieste escono davvero.
import { chromium, type BrowserContext, type CDPSession, type Page } from "@playwright/test";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, resolve } from "node:path";
import { brotliCompressSync, constants } from "node:zlib";
import { mappaFinta, viaggioPieno } from "../e2e/finto.ts";

const [cartella, uscita, che, quanti, ...resto] = process.argv.slice(2);
const op = Object.fromEntries(resto.map((x) => x.split("="))) as Record<string, string>, n = Number(quanti), cpu = Number(op.cpu ?? 4), lenta = op.rete === "lenta", volte = Number(op.volte ?? 5), largo = op.schermo === "computer", parti = (op.parti ?? "riapertura,tocchi,moto,memoria").split(",");
const aspetta = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), uno = (x: number) => Math.round(x * 10) / 10;
const riga = (v: number[]) => { const s = [...v].sort((a, b) => a - b), q = (p: number) => uno(s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]); return s.length ? { n: s.length, mediana: q(0.5), p95: q(0.95), peggiore: q(1) } : null; };

// Il viaggio: i posti stanno attorno alla città del loro giorno, sparsi come in una città vera
const caso = (seme: number) => () => { seme = (seme * 1103515245 + 12345) & 0x7fffffff; return seme / 0x7fffffff; };
const [giorni, libri] = n <= 30 ? [8, 6] : n <= 150 ? [15, 20] : n <= 1000 ? [60, 120] : [120, 300];
const viaggio = viaggioPieno(giorni, libri, n), dado = caso(7);
for (const a of viaggio.activities) {
  const s = viaggio.stops.find((x) => x.start <= (a.date as string) && (a.date as string) < x.end) ?? viaggio.stops.at(-1)!, r = 0.07 * Math.sqrt(dado()), g = dado() * 2 * Math.PI;
  Object.assign(a, { lat: s.lat + r * Math.sin(g), lng: s.lng + r * 1.2 * Math.cos(g), place: s.city });
}

// Un server come quello online: file compressi e «immutable», risposte firmate
const TIPI: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".jpg": "image/jpeg" };
const { headers: [{ headers }] } = JSON.parse(readFileSync(new URL("../../vercel.json", import.meta.url), "utf8")) as { headers: [{ headers: { key: string; value: string }[] }] };
const memoria = new Map<string, Buffer>(), radice = resolve(cartella);
const server = createServer((req, res) => {
  const u = new URL(req.url!, "http://x"), via = u.pathname;
  for (const h of headers) res.setHeader(h.key, h.value);
  if (via.startsWith("/api/")) {
    const corpo: Buffer[] = [];
    return void req.on("data", (p) => corpo.push(p)).on("end", () => {
      const dati = corpo.length ? JSON.parse(Buffer.concat(corpo).toString() || "{}") : null;
      const r = via === "/api/me" ? { nome: "Ada", cognome: "Prova", email: "ada@test.it", tema: "chiaro" } : via === "/api/trips" ? [viaggio.trip] : via.endsWith("/tutto") ? viaggio : via.endsWith("/cambiato") ? { cambiato: "1", tu: true, nome: "Ada" }
        : via.startsWith("/api/mappa/") ? mappaFinta(u, req.method === "POST" ? dati : null) : via === "/api/foto" ? { luoghi: (dati?.luoghi ?? []).map(() => null) } : via.startsWith("/api/foto") ? { foto: [] } : [];
      res.setHeader("x-kippu", "1"); res.setHeader("content-type", "application/json");
      setTimeout(() => res.end(JSON.stringify(r)), 60);   // il server vero sta lontano: 60 ms sempre uguali
    });
  }
  let f = join(radice, via);
  if (!f.startsWith(radice) || !extname(via) || !statSync(f, { throwIfNoEntry: false })?.isFile()) { if (via.startsWith("/assets/")) { res.statusCode = 404; return void res.end(); } f = join(radice, "index.html"); }
  const est = extname(f), testo = /\.(html|m?js|css|json|svg)$/.test(f);
  if (!memoria.has(f)) memoria.set(f, testo ? brotliCompressSync(readFileSync(f), { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : readFileSync(f));
  res.setHeader("content-type", TIPI[est] ?? "application/octet-stream");
  if (testo) res.setHeader("content-encoding", "br");
  res.setHeader("cache-control", via.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache");
  res.end(memoria.get(f));
});
await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://localhost:${(server.address() as { port: number }).port}`;

if (che === "servi") { console.log(base); await new Promise(() => {}); }
// Dentro la pagina: quando si vede il pannello, quando ci sono i segnaposti, quando le strade, quando è tutto finito
type Spia = { apre?: Record<string, number>; fr: number[]; lunghi: number[] };
declare const window: { spia: Spia };
const SPIA = `globalThis.__name??=f=>f;(()=>{
 const w=window.spia={fr:[],lunghi:[]};let conta=0,scorso=0;
 try{new PerformanceObserver(l=>l.getEntries().forEach(e=>w.lunghi.push(Math.round(e.duration)))).observe({type:'longtask',buffered:true})}catch{}
 const dopo=()=>new Promise(ok=>requestAnimationFrame(()=>{const c=new MessageChannel();c.port1.onmessage=ok;c.port2.postMessage(0)}));
 w.dopo=dopo;
 w.apri=()=>new Promise(ok=>{const a=w.apre={},t0=performance.now();w.lunghi.length=0;[...document.querySelectorAll('[data-do="go:map"]')].find(e=>e.checkVisibility()).click();a.elabora=performance.now()-t0;let legata=false;
  const passo=()=>{const t=performance.now()-t0,m=typeof mpMappa!=='undefined'&&mpMappa;
   if(!a.pannello&&document.querySelector('.mp-testa h2')?.textContent)a.pannello=t;
   if(m){if(!legata){legata=true;m.on('sourcedata',e=>{if(e.sourceId==='openmaptiles'&&e.tile?.state==='loaded')requestAnimationFrame(()=>{a.strade??=performance.now()-t0})})}if(mpCarta.atlante)a.atlante??=t;
    if(!a.segni&&mpNodi.size&&m.style?._loaded)a.segni=t;
    if(!mpCarta.atlante){if(!a.strade&&m.areTilesLoaded()&&m.loaded()&&['water','boundary','transportation'].some(l=>m.querySourceFeatures('openmaptiles',{sourceLayer:l}).length))a.strade=t;   // c'erano già
     if(!a.finita&&a.strade&&m.areTilesLoaded()&&m.loaded())a.finita=t}}
   if(a.finita&&a.pannello&&a.segni||t>45000)return ok(a);requestAnimationFrame(passo)};requestAnimationFrame(passo)});
 w.tempo=async f=>{const t=performance.now();f();const e=performance.now()-t;await dopo();return [e,performance.now()-t]};
 w.fotogrammi=su=>{const io=++conta;if(!su)return;w.fr=[];w.lunghi.length=0;scorso=0;const passo=t=>{if(io!==conta)return;if(scorso)w.fr.push(t-scorso);scorso=t;requestAnimationFrame(passo)};requestAnimationFrame(passo)};
})()`;
const js = <T = unknown>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<T>;

const browser = await chromium.launch({ channel: "chrome", args: ["--enable-gpu"] }), errori: string[] = [];
const contesto = () => browser.newContext({ ...(largo ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }), locale: "it-IT", timezoneId: "Europe/Rome" });
async function pagina(context: BrowserContext, sosta: number) {
  const page = await context.newPage(), cdp = await context.newCDPSession(page), rete = { byte: 0, richieste: [] as string[] };
  page.on("pageerror", (e) => errori.push(e.message));
  await page.addInitScript(SPIA);
  await cdp.send("Network.enable");
  cdp.on("Network.loadingFinished", (e) => { rete.byte += e.encodedDataLength; });
  cdp.on("Network.requestWillBeSent", (e) => { if (!e.request.url.startsWith("data:")) rete.richieste.push(e.request.url.replace(base, "")); });
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  if (lenta) await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 300, downloadThroughput: 200_000, uploadThroughput: 90_000 });   // 1,6 Mbit/s, 300 ms
  await page.goto(`${base}/trips/7/panoramica`);
  await page.locator('[data-do="go:map"] >> visible=true').first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(sosta);
  return { page, cdp, rete };
}
const esito: Record<string, unknown> = {};

async function apertura() {
  // La sosta sulla Home prima di toccare «Mappa»: chi ha fretta e chi guarda un attimo
  for (const [nome, caldo, sosta] of [["a freddo, dopo 0,5 s di Home", false, 500], ["a freddo, dopo 5 s di Home", false, 5000], ["a caldo, dopo 0,5 s di Home", true, 500], ["a caldo, dopo 5 s di Home", true, 5000]] as const) {
    if (op.solo && !nome.includes(op.solo)) continue;
    const v: Record<string, number>[] = [];
    let kb = 0, richieste: string[] = [], lunghi: number[] = [];
    for (let i = 0; i < volte; i++) {
      const context = await contesto();
      if (caldo) { const x = await pagina(context, 500); await js(x.page, "spia.apri()"); await x.page.waitForTimeout(2500); await x.page.close(); }
      const { page, rete } = await pagina(context, sosta), prima = rete.byte, da = rete.richieste.length;
      v.push(await js(page, "spia.apri()"));
      kb = Math.round((rete.byte - prima) / 1024); richieste = rete.richieste.slice(da); lunghi = await page.evaluate(() => window.spia.lunghi);
      if (i === 0 && op.foto) await page.screenshot({ path: `${op.foto}-${nome.replace(/\W+/g, "-")}.png` });
      await context.close();
    }
    const col = (k: string) => riga(v.map((x) => x[k]).filter((x) => x !== undefined));
    esito[nome] = { "pannello": col("pannello"), "segnaposti sulla cartina": col("segni"), "strade": col("strade"), "tutto finito": col("finita"), "partita dall'atlante": v.filter((x) => x.atlante).length, "KB dal tocco (ultima)": kb, "richieste dal tocco (ultima)": richieste.length, "fuori": richieste.filter((u) => u.startsWith("http")).length, "blocchi oltre 50 ms (ultima)": lunghi };
  }
}

const mano = (c: CDPSession) => {
  const t = (type: string, punti: number[][]) => c.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: punti.map(([x, y], id) => ({ x, y, id })) });
  return async (strada: number[][][]) => { await t("touchStart", strada[0]); for (const p of strada.slice(1)) { await t("touchMove", p); await aspetta(12); } await t("touchEnd", []); };
};
async function gesti() {
  const context = await contesto(), { page, cdp } = await pagina(context, 1500), tira = mano(cdp);
  esito["scheda grafica"] = await js(page, "(()=>{const g=document.createElement('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e.UNMASKED_RENDERER_WEBGL)})()");
  await js(page, "spia.apri()");
  await page.waitForTimeout(1500);
  const giri = async (nome: string, quante: number, passo: string, pausa = 120) => {
    const v = await js<number[][]>(page, `(async()=>{const o=[];for(let i=0;i<${quante};i++){${passo};await new Promise(r=>setTimeout(r,${pausa}))}return o})()`);
    esito[nome + ": elaborazione (ms)"] = riga(v.map((x) => x[0])); esito[nome + ": al fotogramma dopo (ms)"] = riga(v.map((x) => x[1]));
  };
  const vai = (dove: string) => `[...document.querySelectorAll('[data-do="go:${dove}"]')].find(e=>e.checkVisibility()).click()`;
  if (parti.includes("riapertura")) {
  // Riapertura: la pagina c'è, con i segnaposti, e la cartina ha disegnato
  const riapre = await js<number[][]>(page, `(async()=>{const o=[];for(let i=0;i<${volte * 4};i++){${vai("home")};await new Promise(r=>setTimeout(r,250));const t=performance.now();${vai("map")};const e=performance.now()-t;while(!(mpMappa&&mpNodi.size&&mpMappa.style._loaded))await new Promise(r=>requestAnimationFrame(r));await spia.dopo();o.push([e,performance.now()-t]);await new Promise(r=>setTimeout(r,350))}return o})()`);
  esito["riapertura: elaborazione (ms)"] = riga(riapre.map((x) => x[0])); esito["riapertura: segnaposti e cartina (ms)"] = riga(riapre.map((x) => x[1]));
  }
  if (parti.includes("tocchi")) {
  await js(page, "mpVista('giorno')"); await page.waitForTimeout(900);
  await giri("cambio di giornata", volte * 6, "const l=[...document.querySelectorAll('.mp-giorno')],k=l.findIndex(e=>e.classList.contains('on'));const b=l[(k+1+i%3)%l.length];o.push(await spia.tempo(()=>b.click()))", 500);
  await giri("tocco un segnaposto", volte * 4, "const s=[...mpNodi.values()].filter(n=>!n.s.n&&n.s.id!==mp.scelto);if(!s.length)continue;const b=s[i%s.length].el;o.push(await spia.tempo(()=>b.click()));await new Promise(r=>setTimeout(r,500));mpFai('mpindietro')", 400);
  await giri("apro una scheda dall'elenco", volte * 4, "const s=[...document.querySelectorAll('.mp-corpo [data-do^=\"mpscegli:\"]')];if(!s.length)continue;const b=s[i%s.length];o.push(await spia.tempo(()=>b.click()));await new Promise(r=>setTimeout(r,500));mpFai('mpindietro')", 400);
  await giri("cambio di vista", volte * 6, "const v=['viaggio','giorno','idee','mia'][i%4];o.push(await spia.tempo(()=>mpVista(v)))", 700);
  }
  if (parti.includes("moto")) for (const v of ["giorno", "mia"]) {
    await js(page, `mpVista('${v}');${largo ? "" : "mpAltezza(0);"}mpMappa.jumpTo({center:[135.5,34.69],zoom:12.2})`);
    await page.waitForTimeout(2500);
    esito[`segnaposti sullo schermo in ${v}`] = await js(page, "mpNodi.size");
    for (const gesto of ["trascino", "zoom"]) {
      await js(page, "spia.fotogrammi(true)");
      for (let i = 0; i < 8; i++) {
        const da = i % 2 ? 1 : -1, passi = 24;
        if (largo) {
          if (gesto === "zoom") for (let k = 0; k < 20; k++) { await cdp.send("Input.dispatchMouseEvent", { type: "mouseWheel", x: 900, y: 450, deltaX: 0, deltaY: da * 40 }); await aspetta(12); }
          else { const m = (type: string, x: number, y: number) => cdp.send("Input.dispatchMouseEvent", { type: type as "mousePressed", x, y, button: "left", buttons: 1, clickCount: 1 }); await m("mousePressed", 900, 450); for (let k = 1; k <= passi; k++) { await m("mouseMoved", 900 + da * k * 12, 450 + da * k * 5); await aspetta(12); } await m("mouseReleased", 900 + da * passi * 12, 450 + da * passi * 5); }
        } else await tira(Array.from({ length: passi + 1 }, (_, k) => gesto === "zoom" ? [[195 - (da > 0 ? 40 + k * 4 : 136 - k * 4), 330], [195 + (da > 0 ? 40 + k * 4 : 136 - k * 4), 330]] : [[195 + da * (k - passi / 2) * 11, 330 + da * (k - passi / 2) * 6]]));
      }
      await js(page, "spia.fotogrammi(false)");
      const { fr, lunghi } = await page.evaluate(() => ({ fr: window.spia.fr, lunghi: window.spia.lunghi }));
      esito[`${gesto} in ${v}: ms fra i fotogrammi`] = { ...riga(fr), persi: fr.reduce((t, x) => t + Math.max(0, Math.round(x / 16.7) - 1), 0), blocchi: lunghi.length, bloccoPeggiore: Math.max(0, ...lunghi) };
    }
  }
  // Memoria: quaranta aperture e chiusure
  if (!parti.includes("memoria")) return void (await context.close());
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await cdp.send("Performance.enable");
  const peso = async () => { await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); const { metrics } = await cdp.send("Performance.getMetrics"), m = (k: string) => metrics.find((x) => x.name === k)!.value; return `${uno(m("JSHeapUsedSize") / 1048576)} MB, ${m("Nodes")} nodi, ${m("JSEventListeners")} ascolti`; };
  const giro = (k: number) => js(page, `(async()=>{for(let i=0;i<${k};i++){${vai("home")};await new Promise(r=>setTimeout(r,60));${vai("map")};await new Promise(r=>setTimeout(r,160))}})()`);
  await giro(5); const m0 = await peso(); await giro(20); const m1 = await peso(); await giro(20); const m2 = await peso();
  esito["memoria: 5, 25 e 45 aperture"] = [m0, m1, m2];
  await context.close();
}
const da = Date.now();
if (che === "apertura") await apertura(); else await gesti();
await browser.close(); server.close();
const tutto = { quando: new Date().toISOString(), cartella, che, luoghi: n, cpu, rete: lenta ? "lenta" : "vera", schermo: largo ? "computer" : "telefono", secondi: Math.round((Date.now() - da) / 1000), errori: [...new Set(errori)], esito };
writeFileSync(uscita, JSON.stringify(tutto, null, 1));
const scrivi = (o: Record<string, unknown>, rientro = "") => { for (const [k, v] of Object.entries(o)) { const r = v as { mediana?: number; p95?: number; n?: number; persi?: number; bloccoPeggiore?: number; blocchi?: number } | null; if (r && typeof r === "object" && !Array.isArray(r) && r.mediana === undefined) { console.log(rientro + k); scrivi(r as Record<string, unknown>, rientro + "  "); } else console.log(rientro + k.padEnd(52 - rientro.length), r && typeof r === "object" && r.mediana !== undefined ? `${r.mediana} / ${r.p95} (${r.n})${r.persi !== undefined ? ` · persi ${r.persi}, blocchi ${r.blocchi}, peggiore ${r.bloccoPeggiore}` : ""}` : JSON.stringify(v)); } };
console.log(`== ${che}, ${n} luoghi, cpu ×${cpu}, rete ${tutto.rete}, ${tutto.schermo}: mediana / p95 (misure) · ${tutto.secondi} s`); scrivi(esito);
if (errori.length) console.log("ERRORI NELLA PAGINA:", [...new Set(errori)].join(" | "));
process.exit(0);
