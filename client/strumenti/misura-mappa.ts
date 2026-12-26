// Misura la Mappa compilata, col processore rallentato 4 volte, su un telefono finto, un viaggio inventato e foto finte (25 KB, 80 ms l'una):
//   ../server/node_modules/.bin/tsx strumenti/misura-mappa.ts <cartella client da compilare> <uscita.json>
// Da client/. La versione compilata finisce accanto all'uscita. Da lanciare da sola: altri programmi pesanti falsano i tempi.
import { chromium, type CDPSession, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { build, preview } from "vite";
import { serverFinto, viaggioPieno } from "../e2e/finto.ts";

const [client, uscita] = process.argv.slice(2).map((p) => resolve(p));
if (!uscita) throw new Error("Servono la cartella client da compilare e il file di uscita");
const PORTA = 5296, base = `http://localhost:${PORTA}`, RALLENTA = 4, PESO = 25_600, RITARDO = 80, VISTE = ["viaggio", "giorno", "adesso", "esplora", "idee", "mia"];
const comune = { root: client, configFile: resolve(client, "e2e/finale.config.ts"), logLevel: "error" as const, build: { outDir: resolve(dirname(uscita), "misura-mappa-dist"), emptyOutDir: true } };
await build(comune);
const servito = await preview({ ...comune, preview: { port: PORTA, strictPort: true } });

const uno = (n: number) => Math.round(n * 10) / 10;
const percentile = (v: number[], p: number) => { const s = [...v].sort((a, b) => a - b); return uno(s[Math.min(s.length - 1, Math.ceil(p * s.length) - 1)]); };
const riga = (v: (number | null)[]) => { const l = v.filter((x) => x !== null); return l.length ? { n: l.length, mediana: percentile(l, 0.5), p95: percentile(l, 0.95), peggiore: percentile(l, 1) } : null; };
const aspetta = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const js = <T = unknown>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<T>;

const browser = await chromium.launch({ channel: "chrome" });
// La foto: un disegno sgranato, portato a 25 KB giusti con byte che chi la legge salta
const vuota = await browser.newPage();
const disegno = Buffer.from((await js<string>(vuota, `(()=>{const c=document.createElement('canvas');c.width=330;c.height=220;const g=c.getContext('2d');for(let i=0;i<900;i++){g.fillStyle='hsl('+i*37%360+' 60% 50%)';g.fillRect(i*53%330,i*29%220,24,18)}return c.toDataURL('image/jpeg',.6)})()`)).split(",")[1], "base64");
await vuota.close();
if (disegno.length > PESO) throw new Error(`La foto finta pesa ${disegno.length} byte: più di ${PESO}`);
const FOTO = Buffer.concat([disegno, Buffer.alloc(PESO - disegno.length)]);
const indirizzoFoto = (n: string | number) => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/a0/F${n}.jpg/330px-F${n}.jpg`;

// Il viaggio inventato, più le idee con la foto: 50 posti nuovi e quelli di cinque giornate del programma, che così hanno la foto anche lì
function viaggioConFoto(giorni: number, prenotazioni: number, quante: number) {
  const v = viaggioPieno(giorni, prenotazioni, quante), programma = v.activities.filter((_, i) => i % giorni > 1 && i % giorni < 7);
  v.idee = [...programma.map((a) => ({ nome: a.title, lat: a.lat, lng: a.lng })), ...Array.from({ length: 50 }, (_, i) => ({ nome: `Idea ${i}`, lat: 34.61 + (i % 9) / 60, lng: 135.41 + (i % 11) / 60 }))]
    .map((x, i) => ({ id: 9000 + i, zona: "Osaka", foto: indirizzoFoto(i), wiki: null, ...x })) as never;
  return v;
}

type Spia = { t0: number; testa: number; cartina: number; trascina: number; salti: number; chi: Record<string, number>; lunghi: number[]; foto: { prima: number; tutte: number; quante: number }; fr: number[]; dito: number[]; ora(): number; guardaFoto(): void; fotogrammi(su: boolean): void; attendi(): void; risposta: number };
declare const window: { spia: Spia };
// Dentro la pagina. L'orologio è quello degli eventi: quello finto delle prove non lo tocca
const SPIA = `globalThis.__name??=f=>f;(()=>{
  const w=window.spia={t0:0,testa:0,cartina:0,trascina:0,salti:0,chi:{},lunghi:[],foto:{prima:0,tutte:0,quante:0},fr:[],dito:[],risposta:0,ora:()=>new Event('x').timeStamp};
  new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(e.hadRecentInput)return;w.salti+=e.value;const n=e.sources[0]?.node,k=n?.className||n?.nodeName||'?';w.chi[k]=(w.chi[k]||0)+e.value})).observe({type:'layout-shift',buffered:true});
  new PerformanceObserver(l=>l.getEntries().forEach(e=>w.lunghi.push(e.duration))).observe({type:'longtask',buffered:true});
  const viste=()=>[...document.querySelectorAll('.mp img')].filter(i=>{const r=i.getBoundingClientRect();if(!r.width||r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth||!i.checkVisibility())return false;const c=i.closest('.mp-corpo,.mp-pannello')?.getBoundingClientRect();return !c||r.top<Math.min(c.bottom,innerHeight)&&r.bottom>c.top});
  let giro=0;
  w.guardaFoto=()=>{const io=++giro,da=w.ora();w.t0=da;w.foto={prima:0,tutte:0,quante:0};const passo=()=>{if(io!==giro)return;const l=viste(),ok=l.filter(i=>i.complete&&i.naturalWidth>1),t=w.ora()-da;
    if(ok.length&&!w.foto.prima)w.foto.prima=t;if(l.length&&ok.length===l.length){if(!w.foto.tutte||w.foto.quante!==l.length)w.foto.tutte=t}else w.foto.tutte=0;w.foto.quante=l.length;requestAnimationFrame(passo)};requestAnimationFrame(passo)};
  let conta=false,scorso=0;
  w.fotogrammi=su=>{conta=su;if(!su)return;w.fr=[];w.lunghi.length=0;scorso=0;const passo=t=>{if(!conta)return;if(scorso)w.fr.push(t-scorso);scorso=t;requestAnimationFrame(passo)};requestAnimationFrame(passo)};
  // Dal dito che si alza al primo fotogramma in cui pannello o pulsanti sono cambiati
  w.attendi=()=>{w.risposta=0;let su=0;addEventListener('touchend',e=>{su=e.timeStamp},{once:true,capture:true});const o=new MutationObserver(()=>{if(!su)return;o.disconnect();const c=new MessageChannel();requestAnimationFrame(()=>{c.port1.onmessage=()=>{w.risposta=w.ora()-su};c.port2.postMessage(0)})});for(const s of ['.mp-pannello','.mp-sopra'])o.observe(document.querySelector(s),{subtree:true,childList:true,attributes:true})};
  let mosso=0,dove='';addEventListener('touchmove',e=>{mosso=e.timeStamp},{capture:true,passive:true});
  w.seguiDito=su=>{w.seguo=su;if(!su)return;const p=document.querySelector('.mp-pannello');dove=p.style.transform;mosso=0;const passo=()=>{if(!w.seguo)return;const q=p.style.transform;if(q!==dove&&mosso)w.dito.push(w.ora()-mosso);dove=q;requestAnimationFrame(passo)};requestAnimationFrame(passo)};
  w.apri=()=>{w.guardaFoto();const t0=w.t0;let legata=false;const passo=()=>{const t=w.ora()-t0;
    if(!w.testa&&document.querySelector('.mp-testa h2')?.textContent)w.testa=t;
    const m=typeof mpMappa!=='undefined'&&mpMappa;
    if(m&&!legata){legata=true;m.once('drag',()=>requestAnimationFrame(()=>{w.trascina=w.ora()-t0}))}
    if(m&&!w.cartina&&m.loaded())w.cartina=t;
    if(!w.testa||!w.cartina||!w.trascina)requestAnimationFrame(passo)};
    [...document.querySelectorAll('[data-do="go:map"]')].find(e=>e.checkVisibility()).click();requestAnimationFrame(passo)};
})()`;

type Viaggio = ReturnType<typeof viaggioConFoto>;
const errori: string[] = [];
async function apri(viaggio: Viaggio) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: "it-IT", timezoneId: "Europe/Rome", serviceWorkers: "block" });
  const page = await context.newPage(), cdp = await context.newCDPSession(page), foto: string[] = [], conto = { byte: 0 };
  page.on("pageerror", (e) => errori.push(e.message));
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
  (await serverFinto(page)).viaggio = structuredClone(viaggio) as never;
  // Fuori da qui: foto, una cartina minuscola con piastrelle vuote, e una Wikipedia che conosce i posti inventati
  const pagina = (nome: string, i: number, lat: number, lon: number) => ({ pageid: 100 + i, title: nome, fullurl: "https://it.wikipedia.org/wiki/Prova", extract: "Un posto inventato.", description: "museo", coordinates: [{ lat, lon }], thumbnail: { source: indirizzoFoto("w" + i), width: 330, height: 220 } });
  await page.route((u) => u.hostname !== "localhost" || /^\/api\/.*foto/.test(u.pathname), async (r) => {
    const u = new URL(r.request().url()), fatto = (f: object) => r.fulfill({ headers: { "access-control-allow-origin": "*", "cache-control": "max-age=86400", "x-kippu": "1" }, ...f }).catch(() => {});
    if (r.request().resourceType() === "image" || u.hostname === "upload.wikimedia.org") { foto.push(u.href); await aspetta(RITARDO); return fatto({ body: FOTO, contentType: "image/jpeg" }); }
    if (u.hostname === "localhost") return r.fallback();
    if (u.pathname === "/styles/liberty") return fatto({ json: { version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf", sources: { openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" } }, layers: [{ id: "background", type: "background", paint: { "background-color": "#fff" } }, { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": "#00f" } }] } });
    if (u.pathname === "/planet") return fatto({ json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/20270101/{z}/{x}/{y}.pbf"], minzoom: 0, maxzoom: 14 } });
    if (u.hostname === "tiles.openfreemap.org") return fatto(u.pathname.endsWith(".json") ? { json: {} } : { body: Buffer.alloc(0), contentType: "application/x-protobuf" });
    if (/wikipedia\.org$/.test(u.hostname)) {
      const [lat, lon] = (u.searchParams.get("ggscoord") ?? "").split("|").map(Number), nomi = u.searchParams.get("titles")?.split("|") ?? [];
      const pages = u.searchParams.get("generator") === "geosearch" ? Array.from({ length: 24 }, (_, i) => pagina(`Museo ${i}`, i, lat + (i % 5) / 900, lon + (i % 7) / 900))
        : nomi.flatMap((n) => { const i = viaggio.activities.findIndex((a) => a.title === n), a = viaggio.activities[i]; return a ? [pagina(n, 100 + i, a.lat as number, a.lng as number)] : []; });
      return fatto({ json: { query: { pages } } });
    }
    return r.abort().catch(() => {});
  });
  await page.addInitScript(SPIA);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: RALLENTA });
  await cdp.send("Network.enable");
  cdp.on("Network.loadingFinished", (e) => { conto.byte += e.encodedDataLength; });
  await page.goto(`${base}/trips/7/panoramica`);
  await page.locator('.tabs [data-do="go:map"]').waitFor();
  await page.waitForTimeout(300);
  return { context, page, cdp, foto, conto };
}
const pronta = (page: Page, campo: "testa" | "cartina" | "trascina") => page.waitForFunction((c) => window.spia[c] > 0, campo, { timeout: 20_000 });
const mano = (c: CDPSession) => {
  const t = (type: string, punti: number[][]) => c.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: punti.map(([x, y], id) => ({ x, y, id })) });
  return async (strada: number[][][], pausa = 16) => { await t("touchStart", strada[0]); for (const p of strada.slice(1)) { await t("touchMove", p); await aspetta(pausa); } await t("touchEnd", []); };
};
const linea = (da: number[], a: number[], passi = 10) => Array.from({ length: passi + 1 }, (_, i) => [[da[0] + ((a[0] - da[0]) * i) / passi, da[1] + ((a[1] - da[1]) * i) / passi]]);
const pizzico = (da: number, a: number, passi = 10) => Array.from({ length: passi + 1 }, (_, i) => { const r = da + ((a - da) * i) / passi; return [[195 - r, 300], [195 + r, 300]]; });

async function misura(viaggio: Viaggio) {
  const esito: Record<string, unknown> = {}, testa: number[] = [], cartina: number[] = [], trascina: number[] = [], salti: number[] = [], kb: number[] = [];
  for (let i = 0; i < 5; i++) {
    const { context, page, conto } = await apri(viaggio), prima = conto.byte;
    await js(page, "spia.salti=0;spia.apri()");
    await pronta(page, "testa"); await pronta(page, "cartina");
    await page.waitForTimeout(400);
    const v = await page.evaluate(() => ({ ...window.spia }));
    testa.push(v.testa); cartina.push(v.cartina); salti.push(v.salti * 1000); kb.push((conto.byte - prima) / 1024);
    await context.close();
  }
  // Un dito che prova a trascinare la cartina dal primo istante: quando risponde? In aperture a parte, perché disturba le altre misure
  for (let i = 0; i < 2; i++) {
    const { context, page, cdp } = await apri(viaggio), tira = mano(cdp);
    await js(page, "spia.apri()");
    for (let k = 0; k < 100 && !(await page.evaluate(() => window.spia.trascina)); k++) await tira(linea([200, 230], [200, 290], 3), 8);
    trascina.push(await page.evaluate(() => window.spia.trascina));
    await context.close();
  }
  esito["dal tocco su Mappa: si vede il pannello (ms)"] = riga(testa);
  esito["dal tocco su Mappa: si vede la cartina (ms)"] = riga(cartina);
  esito["dal tocco su Mappa: la cartina segue il dito (ms)"] = riga(trascina);
  esito["CLS all'apertura (millesimi)"] = riga(salti);
  esito["KB scaricati aprendo la mappa"] = riga(kb);

  const { context, page, cdp, foto, conto } = await apri(viaggio), tira = mano(cdp);
  await js(page, "spia.apri()");
  await pronta(page, "cartina");
  await page.waitForTimeout(500);
  if (await js(page, "mpCarta.atlante")) throw new Error("La cartina finta non è entrata: c'è ancora l'atlante, e i tempi non si confrontano");
  const giorni = viaggio.activities.slice(2, 7).map((a) => a.date as string);
  await js(page, `mpGiornoVai('${giorni[0]}')`);
  await page.waitForTimeout(500);

  // Le foto, vista per vista: dal cambio di vista alla prima e all'ultima che si vedono
  await js(page, "spia.salti=0;spia.chi={}");
  for (const v of ["viaggio", "giorno", "idee", "esplora"]) {
    const chieste = foto.length;
    await js(page, `spia.guardaFoto();mpVista('${v}')${v === "esplora" ? ";void mpEsplora('vedere')" : ""}`);
    await page.waitForTimeout(1300);
    const f = await page.evaluate(() => window.spia.foto);
    esito[`foto in ${v}: quante se ne vedono, prima e ultima (ms)`] = f.quante ? `${f.quante} · ${f.prima ? Math.round(f.prima) : "mai"} · ${f.tutte ? Math.round(f.tutte) : "mai"} (chieste ${foto.length - chieste})` : "nessuna";
  }
  esito["CLS cambiando vista, con le foto (millesimi)"] = uno((await page.evaluate(() => window.spia.salti)) * 1000);
  esito["CLS: che cosa si sposta di più"] = Object.entries(await page.evaluate(() => window.spia.chi)).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, v]) => `${k} ${Math.round(v * 1000)}`).join(", ") || "niente";

  // Tocchi veri, uno alla volta: dal dito che si alza al fotogramma in cui qualcosa è cambiato
  const tocchi: Record<string, (number | null)[]> = {};
  const tocca = async (nome: string, sel: string) => {
    const dove = await js<number[] | null>(page, `(()=>{for(const e of document.querySelectorAll(${JSON.stringify(sel)})){const r=e.getBoundingClientRect(),x=r.x+Math.min(r.width/2,60),y=r.y+r.height/2;if(r.width&&x>0&&x<innerWidth&&y>0&&y<innerHeight&&e.contains(document.elementFromPoint(x,y)))return [x,y]}return null})()`);
    if (!dove) return void (tocchi[nome] ??= []).push(null);
    await js(page, "spia.attendi()");
    await tira([[dove]]);
    const v = await page.waitForFunction(() => window.spia.risposta, undefined, { timeout: 1500 }).then((h) => h.jsonValue(), () => null);
    (tocchi[nome] ??= []).push(v);
    await page.waitForTimeout(260);
  };
  await js(page, `mpGiornoVai('${giorni[0]}')`); await page.waitForTimeout(600);
  for (let i = 0; i < 4; i++) {
    await tocca("un altro giorno", ".mp-giorno:not(.on)");
    await tocca("il menù delle viste", '[data-do="mpviste"]');
    await tocca("la vista Idee", '[data-do="mpvista:idee"]');
    await tocca("un luogo dell'elenco", '.mp-corpo [data-do^="mpscegli:"]');
    await tocca("chiude il luogo", '.mp-testa [data-do="mpindietro"]');
    await js(page, `mpGiornoVai('${giorni[i % 5]}')`); await page.waitForTimeout(450);
  }
  for (const [k, v] of Object.entries(tocchi)) esito[`risposta al tocco: ${k} (ms)`] = riga(v);
  await js(page, "mpAltezza(1);spia.seguiDito(true)"); await page.waitForTimeout(400);
  for (let i = 0; i < 4; i++) {
    const [x, y] = await js<number[]>(page, "(()=>{const r=document.querySelector('.mp-maniglia').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
    await tira(linea([x, y], [x, y + (i % 2 ? 210 : -210)])); await page.waitForTimeout(420);
  }
  await js(page, "spia.seguiDito(false)");
  esito["il pannello insegue il dito: ritardo (ms)"] = riga(await page.evaluate(() => window.spia.dito));

  // Trascinare e pizzicare la cartina, di seguito, con tutti i segnaposti
  for (const v of ["idee", "mia"]) {
    await js(page, `mpVista('${v}');mpAltezza(0);mpMappa.jumpTo({center:[135.48,34.69],zoom:12})`);
    await page.waitForTimeout(1200);
    esito[`segnaposti sulla cartina in ${v}`] = await js(page, "document.querySelectorAll('#geo .maplibregl-marker').length");
    await js(page, "spia.fotogrammi(true)");
    for (let i = 0; i < 4; i++) await tira(linea([195, 300], [i % 2 ? 320 : 70, i % 2 ? 380 : 220]));
    for (let i = 0; i < 4; i++) await tira(i % 2 ? pizzico(150, 40) : pizzico(40, 150));
    await js(page, "spia.fotogrammi(false)");
    const { fr, lunghi } = await page.evaluate(() => ({ fr: window.spia.fr, lunghi: window.spia.lunghi }));
    esito[`trascino e pizzico in ${v}: ms fra i fotogrammi`] = riga(fr);
    esito[`trascino e pizzico in ${v}: oltre 20 ms, oltre 50 ms`] = `${fr.filter((x) => x > 20).length} e ${fr.filter((x) => x > 50).length} su ${fr.length}`;
    esito[`trascino e pizzico in ${v}: blocchi, il peggiore (ms)`] = `${lunghi.length} · ${Math.round(Math.max(0, ...lunghi))}`;
  }

  // Le sei viste una dietro l'altra, senza aspettare
  const cambi = await page.evaluate(async (viste) => {
    const v: number[] = [], vai = (0, eval)("mpVista") as (v: string) => void;
    for (let i = 0; i < 30; i++) {
      const c = new MessageChannel(), da = window.spia.ora();
      vai(viste[i % viste.length]);
      await new Promise<void>((ok) => requestAnimationFrame(() => { c.port1.onmessage = () => ok(); c.port2.postMessage(0); }));
      v.push(window.spia.ora() - da);
    }
    return v;
  }, VISTE);
  esito["trenta cambi di vista di fila (ms l'uno)"] = riga(cambi);

  // Memoria: sessanta giri di giorno, luogo e vista. Il freno al processore qui non serve
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
  await cdp.send("Performance.enable");
  const memoria = async () => {
    await js(page, "mpVista('viaggio')"); await page.waitForTimeout(700);
    await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage");
    const { metrics } = await cdp.send("Performance.getMetrics"), m = (n: string) => metrics.find((x) => x.name === n)!.value;
    return { mb: uno(m("JSHeapUsedSize") / 1048576), nodi: m("Nodes"), ascolti: m("JSEventListeners") };
  };
  const giro = (n: number) => js(page, `(async()=>{const g=${JSON.stringify(giorni)},v=${JSON.stringify(VISTE)};for(let i=0;i<${n};i++){mpGiornoVai(g[i%5]);const l=mpInFila();if(l.length)mpScegli(l[i%l.length]);await new Promise(r=>setTimeout(r,35));mpVista(v[i%6]);await new Promise(r=>setTimeout(r,35))}})()`);
  await giro(6);
  const inizio = await memoria();
  await giro(30);
  const mezzo = await memoria();
  await giro(30);
  const fine = await memoria();
  esito["memoria JavaScript (MB): inizio, 30 giri, 60 giri"] = `${inizio.mb} → ${mezzo.mb} → ${fine.mb}`;
  esito["nodi della pagina: inizio, 30 giri, 60 giri"] = `${inizio.nodi} → ${mezzo.nodi} → ${fine.nodi}`;
  esito["ascolti: inizio, 30 giri, 60 giri"] = `${inizio.ascolti} → ${mezzo.ascolti} → ${fine.ascolti}`;
  await js(page, "mpVista('idee')"); await page.waitForTimeout(1200);
  esito["foto nella pagina in idee, MB una volta aperte"] = await js(page, "(()=>{const l=[...document.querySelectorAll('.mp img')].filter(i=>i.naturalWidth>1);return l.length+' · '+Math.round(l.reduce((t,i)=>t+i.naturalWidth*i.naturalHeight*4,0)/104857.6)/10})()");
  esito["foto chieste in tutta la prova, diverse"] = `${foto.length} · ${new Set(foto).size}`;
  esito["KB in tutta la prova"] = Math.round(conto.byte / 1024);
  await context.close();
  return esito;
}

const partenza = Date.now();
const casi = { normale: await misura(viaggioConFoto(20, 25, 80)), grande: await misura(viaggioConFoto(90, 250, 1000)) };
await browser.close();
await servito.close();
const git = (...a: string[]) => execFileSync("git", ["-C", client, ...a], { encoding: "utf8" }).trim();
const versione = git("rev-parse", "--short", "HEAD") + (git("status", "--porcelain", "--untracked-files=no", ".") ? " con modifiche" : "");
writeFileSync(uscita, JSON.stringify({ quando: new Date().toISOString(), client, versione, secondi: Math.round((Date.now() - partenza) / 1000), errori, casi }, null, 1));
const testo = (v: unknown) => (v && typeof v === "object" ? (({ mediana, p95, n }) => `${mediana} / ${p95} (${n})`)(v as { mediana: number; p95: number; n: number }) : String(v ?? "—"));
console.log(`${versione}: mediana / p95 (misure)\n${"".padEnd(66)}${"normale".padEnd(30)}grande`);
for (const k of Object.keys(casi.normale)) console.log(k.padEnd(66) + testo(casi.normale[k]).padEnd(30) + testo(casi.grande[k]));
console.log(errori.length ? `ERRORI NELLA PAGINA: ${[...new Set(errori)].join(" | ")}` : "Nessun errore nella pagina", `· ${Math.round((Date.now() - partenza) / 1000)} s`);
process.exit(0);
