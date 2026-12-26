// La mappa: i gesti veri (col dito), la posizione, l'uso senza rete e i casi difficili. Che cosa fa ogni pulsante lo dice esiti.spec.ts
import { expect, test, type CDPSession, type Page } from "@playwright/test";
import { riempi, serverFinto, viaggioFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
const errori: string[] = [];
test.beforeEach(({ page }) => { errori.length = 0; page.on("pageerror", (e) => errori.push(e.message)); });
test.afterEach(() => expect(errori).toEqual([]));

const js = <T = unknown>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<T>;
type Finto = Awaited<ReturnType<typeof serverFinto>>;
async function apri(page: Page, { cambia, ora = "2027-07-17T09:00:00+09:00", vista = "", pagina = "mappa" }: { cambia?: (f: Finto) => void; ora?: string; vista?: string; pagina?: string } = {}) {
  const f = await serverFinto(page);
  cambia?.(f);
  await page.clock.setFixedTime(new Date(ora));
  await page.goto(`/trips/7/${pagina}`);
  if (pagina === "mappa") await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
  if (vista) await js(page, `mpVista('${vista}')`);
  await page.waitForTimeout(700);
  return f;
}
// Un dito vero: passa dal browser, come su un telefono
async function dito(page: Page) {
  const c: CDPSession = await page.context().newCDPSession(page);
  const t = (type: string, punti: [number, number][]) => c.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints: punti.map(([x, y], id) => ({ x, y, id })) });
  return {
    giu: (...p: [number, number][]) => t("touchStart", p), muovi: (...p: [number, number][]) => t("touchMove", p), su: () => t("touchEnd", []),
    async tira(da: [number, number], a: [number, number], { passi = 10, pausa = 16, lascia = true } = {}) {
      await t("touchStart", [da]);
      for (let i = 1; i <= passi; i++) { await t("touchMove", [[da[0] + ((a[0] - da[0]) * i) / passi, da[1] + ((a[1] - da[1]) * i) / passi]]); await page.waitForTimeout(pausa); }
      if (lascia) await t("touchEnd", []);
    },
    // Un colpo secco: i tocchi partono tutti insieme, senza aspettarsi, così è veloce anche se il computer va a batteria e disegna piano
    colpo: (da: [number, number], a: [number, number]) => Promise.all([t("touchStart", [da]), ...[1, 2, 3].map((i) => t("touchMove", [[da[0] + ((a[0] - da[0]) * i) / 3, da[1] + ((a[1] - da[1]) * i) / 3]])), t("touchEnd", [])]),
    async tocca(x: number, y: number) { await t("touchStart", [[x, y]]); await t("touchEnd", []); },
  };
}
const alto = (page: Page) => js<number>(page, "(()=>{const p=document.querySelector('.mp').getBoundingClientRect(),q=document.querySelector('.mp-pannello').getBoundingClientRect();return (p.bottom-q.top)/p.height})()");
const centro = async (page: Page, sel: string) => { const b = (await page.locator(sel).first().boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as [number, number]; };
const fermo = (page: Page) => page.waitForTimeout(500);

test("il pannello segue il dito, si ferma alle tre altezze giuste e si riprende al volo", async ({ page }) => {
  await apri(page, { vista: "giorno" });
  const d = await dito(page), [x, y] = await centro(page, ".mp-maniglia"), prima = await alto(page);
  expect(prima).toBeGreaterThan(0.4); expect(prima).toBeLessThan(0.52);
  await d.tira([x, y], [x, y - 120], { lascia: false });
  const alta = await js<number>(page, "document.querySelector('.mp').clientHeight");
  expect(Math.abs((await alto(page)) - prima - 120 / alta)).toBeLessThan(0.035);   // sta sotto al dito, non lo rincorre
  await d.muovi([x, y - 260]); await d.su(); await fermo(page);
  const tutto = await alto(page);
  expect(tutto).toBeGreaterThan(0.85); expect(tutto).toBeLessThanOrEqual(0.92);
  // Lasciato e ripreso mentre sta ancora scendendo: riparte da dove si vede, senza saltare
  const m = await centro(page, ".mp-maniglia");
  await d.tira(m, [m[0], m[1] + 330], { passi: 5 });
  await page.waitForTimeout(60);
  const [mx, my] = await centro(page, ".mp-maniglia"), a = await alto(page);
  await d.giu([mx, my]); await d.muovi([mx, my + 10]);
  expect(Math.abs((await alto(page)) - a)).toBeLessThan(0.15);
  await d.su(); await fermo(page);
  // Un colpo secco verso il basso basta anche se è corto
  await js(page, "mpAltezza(1)"); await fermo(page);
  const q = await centro(page, ".mp-maniglia");
  await d.colpo(q, [q[0], q[1] + 60]); await fermo(page);
  expect(await js(page, "mp.altezza")).toBe(0);
  const basso = await alto(page);
  expect(basso).toBeGreaterThan(0.11); expect(basso).toBeLessThan(0.35);
});

test("dentro il pannello aperto si scorre l'elenco; tornati in cima, lo stesso gesto lo abbassa", async ({ page }) => {
  await apri(page, { cambia: (f) => { f.viaggio.activities = Array.from({ length: 24 }, (_, i) => ({ ...viaggioFinto().activities[0], id: 300 + i, title: `Posto ${i}`, time: `${String(8 + (i >> 1)).padStart(2, "0")}:${i % 2 ? "30" : "00"}` })); }, vista: "giorno" });
  await js(page, "mpAltezza(2)"); await fermo(page);
  const d = await dito(page);
  await d.tira([195, 600], [195, 300]); await fermo(page);
  expect(await js<number>(page, "document.querySelector('.mp-corpo').scrollTop")).toBeGreaterThan(100);
  expect(await js(page, "mp.altezza")).toBe(2);
  await js(page, "document.querySelector('.mp-corpo').scrollTop=0");
  await d.tira([195, 400], [195, 640]); await fermo(page);
  expect(await js(page, "mp.altezza")).toBeLessThan(2);
});

test("di lato sulla scheda si passa al posto dopo; di lato sul giorno, al giorno dopo", async ({ page }) => {
  await apri(page, { vista: "giorno" });
  const d = await dito(page), t = await centro(page, ".mp-testa h2");
  await js(page, "mpScegli('a30')"); await fermo(page);
  const s = await centro(page, ".mp-testa h2");
  await d.tira([300, s[1]], [150, s[1]]); await fermo(page);
  expect(await js(page, "mp.scelto")).toBe("a31");
  await js(page, "mpDeseleziona()"); await fermo(page);
  await d.tira([300, t[1]], [150, t[1]]); await fermo(page);
  expect(await js(page, "day")).toBe("2027-07-18");
});

test("sulla cartina: un tocco sceglie, uno a vuoto lascia, tenere premuto apre il punto, due tocchi avvicinano", async ({ page }) => {
  await apri(page, { vista: "giorno" });
  const d = await dito(page);
  await js(page, "mpAltezza(0)"); await fermo(page);
  const dove = await js<[number, number]>(page, "(()=>{const l=mpLuogo('a30'),p=mpMappa.project([l.xy[1],l.xy[0]]),r=mpMappa.getContainer().getBoundingClientRect();return [r.x+p.x,r.y+p.y]})()");
  await d.tocca(...dove);
  await expect.poll(() => js(page, "mp.scelto")).toBe("a30");
  await fermo(page);
  // Il posto scelto si vede tutto, sopra al pannello
  const [segno, pannello] = await js<[number, number]>(page, "(()=>{const l=mpLuogo('a30');return [mpMappa.project([l.xy[1],l.xy[0]]).y,document.querySelector('.mp-pannello').getBoundingClientRect().top-document.querySelector('.mp').getBoundingClientRect().top]})()");
  expect(segno).toBeLessThan(pannello - 10);
  const vuoto: [number, number] = [40, 250];
  await d.tocca(...vuoto);
  await expect.poll(() => js(page, "[mp.scelto,mp.altezza].join()")).toBe(",0");
  await fermo(page);
  await d.giu(vuoto); await page.waitForTimeout(700); await d.su();
  await expect(page.locator(".mp-testa h2")).toHaveText("Punto sulla mappa");
  await js(page, "mpTorna();mpAltezza(0)"); await fermo(page);
  const z = await js<number>(page, "mpMappa.getZoom()");
  await d.tocca(200, 300); await page.waitForTimeout(70); await d.tocca(200, 300); await page.waitForTimeout(700);
  expect(await js<number>(page, "mpMappa.getZoom()")).toBeGreaterThan(z + 0.5);
});

for (const [w, h] of [[320, 568], [390, 844]]) test(`il menù delle viste si legge e si tocca tutto a ${w}×${h}`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: h });
  await apri(page);
  await page.locator('[data-do="mpviste"]').tap(); await fermo(page);
  for (const v of ["viaggio", "giorno", "adesso", "esplora", "idee", "mia"]) {
    const b = page.locator(`[data-do="mpvista:${v}"]`);
    await b.scrollIntoViewIfNeeded();
    expect(await b.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.x + 30, r.y + r.height / 2)); }), v).toBe(true);
  }
});

test("due dita allargano e girano la cartina; la bussola rimette il nord", async ({ page }) => {
  await apri(page, { vista: "giorno" });
  await js(page, "mpAltezza(0)"); await fermo(page);
  const d = await dito(page), z = await js<number>(page, "mpMappa.getZoom()");
  await d.giu([170, 300], [220, 300]);
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * 2, r = 25 + i * 6; await d.muovi([195 - Math.cos(a) * r, 300 - Math.sin(a) * r], [195 + Math.cos(a) * r, 300 + Math.sin(a) * r]); await page.waitForTimeout(16); }
  await d.su(); await fermo(page);
  expect(await js<number>(page, "mpMappa.getZoom()")).toBeGreaterThan(z + 0.5);
  expect(Math.abs(await js<number>(page, "mpMappa.getBearing()"))).toBeGreaterThan(15);
  await page.locator(".mp-bussola").tap(); await fermo(page);
  expect(Math.abs(await js<number>(page, "mpMappa.getBearing()"))).toBeLessThan(0.5);
});

// ---- La posizione
test("la posizione: mi trova, mi segue, smette se muovo la cartina, dice quando partire e quando sono arrivato", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 34.665, longitude: 135.501, accuracy: 40 });
  await apri(page);
  expect(await js(page, "mpIo.stato")).toBe("spenta");                       // finché non lo chiedi non parte niente
  await page.locator(".mp-dove").tap();
  await expect.poll(() => js(page, "mpIo.stato")).toBe("segui");
  await expect(page.locator(".mp-io")).toHaveCount(1);
  await expect(page.locator(".mp-testa")).toContainText("Castello di Osaka");
  await expect(page.locator(".mp-parti")).toContainText("Partenza consigliata");
  await fermo(page);
  const d = await dito(page);
  await d.tira([200, 330], [120, 260]);
  await expect.poll(() => js(page, "mpIo.stato")).toBe("attiva");
  await expect(page.locator(".mp-dove")).toHaveAttribute("aria-label", "Segui la mia posizione");
  await context.setGeolocation({ latitude: 34.6871, longitude: 135.5262, accuracy: 12 });
  await expect(page.locator(".mp-corpo")).toContainText("Segna come fatta");
  // Uscendo dalla mappa si spegne
  await page.locator('.tabs [data-do="go:plan"]').tap();
  expect(await js(page, "mpIo.ascolto")).toBe(null);
});

test("siamo in ritardo: lo dice, propone che cosa fare e non cambia niente da solo", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 34.55, longitude: 135.45, accuracy: 20 });
  const f = await apri(page, { ora: "2027-07-17T09:55:00+09:00" });
  await page.locator(".mp-dove").tap();
  await expect(page.locator(".mp-corpo .alto")).toContainText("di ritardo");
  for (const c of ["mpalternative", "activity:30", "mpottimizza", "mpsalta:30", "mptieni"]) await expect(page.locator(`.mp-corpo [data-do="${c}"]`).first()).toBeVisible();
  expect(f.arrivate).toEqual([]);
});

// ---- Foto, e usare la mappa senza rete
test("una foto mia resta sul luogo, privata", async ({ page }) => {
  await apri(page, { vista: "giorno" });
  const caricate: string[] = [];
  await page.route((u) => u.pathname.endsWith("/allegati"), (r) => { caricate.push(r.request().url()); return r.fulfill({ status: 201, headers: { "x-kippu": "1" }, json: { id: 555 } }); });
  await js(page, "mpScegli('a30')"); await js(page, "mpAltezza(2)"); await fermo(page);
  const scelta = page.waitForEvent("filechooser");
  await page.locator('[data-do="mpfoto:a30"]').tap();
  await (await scelta).setFiles({ name: "io.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64") });
  await expect.poll(() => js(page, "T.resolved['val-mp-r-d555']")).toBe("a30");
  expect(caricate[0]).toContain("privato=1");
  await expect(page.locator(".mp-fotina")).toHaveCount(1);
});

// OpenFreeMap finto: uno stile minuscolo e piastrelle vuote
async function cartinaFinta(page: Page, lenta = 0) {
  const chieste: string[] = [];
  await page.route((u) => u.hostname === "tiles.openfreemap.org", async (r) => {
    const u = new URL(r.request().url()).pathname; chieste.push(u);
    if (u === "/styles/liberty") return r.fulfill({ json: { version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf", sources: { openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" } }, layers: [{ id: "background", type: "background", paint: { "background-color": "#fff" } }, { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": "#00f" } }] } });
    if (u === "/planet") return r.fulfill({ json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/20270101/{z}/{x}/{y}.pbf"], minzoom: 0, maxzoom: 14 } });
    if (lenta) await new Promise((ok) => setTimeout(ok, lenta));
    return r.fulfill(u.endsWith(".json") ? { json: {} } : { body: Buffer.alloc(0), contentType: "application/x-protobuf" }).catch(() => {});
  });
  return chieste;
}
test("una città si scarica, si può fermare e togliere, e senza rete la sua cartina c'è", async ({ page, context }) => {
  await apri(page, { pagina: "panoramica" });
  const chieste = await cartinaFinta(page, 25);
  await page.locator('.tabs [data-do="go:map"]').tap();
  await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&!mpCarta.atlante"), { timeout: 15_000 }).toBe(true);
  await js(page, "mpApriScarica()");
  await page.locator('[data-do="mpscaricacitta:10"]').tap();
  await expect(page.locator(".mp-barra")).toBeVisible();
  await page.locator('[data-do^="mpfermascarico"]').tap();
  await expect(page.locator("#status")).toContainText("Download interrotto");
  await page.locator('[data-do="mpscaricacitta:10"]').tap();
  await expect(page.locator("#status")).toContainText("Osaka è pronta senza rete", { timeout: 25_000 });
  await context.setOffline(true);
  const prima = chieste.length;
  await js(page, "mpStileBase=null;mpCarta.stile='';void mpCambiaStile()");
  await expect.poll(() => js(page, "mpCarta.stile!==''&&!mpCarta.atlante")).toBe(true);
  expect(chieste.slice(prima)).toEqual([]);
  // I servizi intorno all'hotel sono nella copia; il resto dice perché non c'è
  await js(page, "mpEsplora('servizi',{xy:[34.665,135.501]})");
  await expect.poll(() => js<number>(page, "mpTrovatiVisti().length")).toBeGreaterThan(0);
  await js(page, "mpEsplora('notte',{xy:[34.665,135.501]})");
  await expect(page.locator(".mp-corpo")).toContainText("Senza rete non posso cercare posti nuovi");
  await context.setOffline(false);
  await js(page, "mpApriScarica()");
  await page.locator('[data-do="mptoglicitta:10"]').tap();
  await expect(page.locator("#status")).toContainText("Cartina di Osaka tolta");
  expect(await page.evaluate(async () => (await caches.keys()).includes("kippu-cartine"))).toBe(false);
});

test("con la rete lenta si parte dall'atlante, e la cartina vera entra quando arriva", async ({ page }) => {
  await apri(page, { pagina: "panoramica" });
  await cartinaFinta(page);
  await page.route("https://tiles.openfreemap.org/styles/liberty", async (r) => { await new Promise((ok) => setTimeout(ok, 4000)); return r.fallback(); });
  await page.locator('.tabs [data-do="go:map"]').tap();
  await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpCarta.atlante"), { timeout: 3800 }).toBe(true);
  await expect.poll(() => js(page, "mpCarta.atlante"), { timeout: 8000 }).toBe(false);
});

// ---- I viaggi difficili
const lista = (n: number, dove: (i: number) => [number, number], giorno: (i: number) => string) => Array.from({ length: n }, (_, i) => { const [lat, lng] = dove(i); return { ...viaggioFinto().activities[0], id: 5000 + i, title: `Posto ${i}`, date: giorno(i), time: `${String(8 + (i % 12)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`, lat, lng }; });
const VISTE = ["viaggio", "giorno", "adesso", "esplora", "idee", "mia"];
const giraTutto = async (page: Page) => { for (const v of VISTE) { await js(page, `mpVista('${v}')`); await page.waitForTimeout(120); expect((await page.locator(".mp-testa h2").textContent())!.length, v).toBeGreaterThan(1); } };
const casi: [string, (f: Finto) => void][] = [
  ["un giorno solo", (f) => { f.viaggio.trip.start = f.viaggio.trip.end = "2027-07-17"; f.viaggio.stops = [{ ...f.viaggio.stops[0], start: "2027-07-17", end: "2027-07-17" }]; f.viaggio.bookings = []; }],
  ["senza niente", (f) => { f.viaggio.stops = []; f.viaggio.bookings = []; f.viaggio.activities = []; f.viaggio.idee = []; }],
  ["solo voli", (f) => { f.viaggio.stops = []; f.viaggio.activities = []; f.viaggio.idee = []; f.viaggio.bookings.length = 1; }],
  ["hotel senza posizione precisa", (f) => { Object.assign(f.viaggio.bookings[1], { lat: null, lng: null }); }],
  ["45 giorni e 60 prenotazioni", (f) => { Object.assign(f.viaggio, viaggioPieno(45, 60, 200)); }],
  ["caratteri grandi", () => {}],
];
for (const [nome, cambia] of casi) test(`viaggio difficile: ${nome}`, async ({ page }) => {
  await apri(page, { cambia });
  if (nome === "caratteri grandi") { await page.addStyleTag({ content: "html{font-size:26px!important}" }); await js(page, "mpAltezza(1,{anima:false})"); }
  await giraTutto(page);
  expect(await js(page, "document.documentElement.scrollWidth<=innerWidth")).toBe(true);
  if (nome === "solo voli") { await js(page, "mpVista('viaggio')"); await expect(page.locator('.mp-corpo [data-do="mptratta:b20"]')).toBeVisible(); }
  if (nome === "hotel senza posizione precisa") { await js(page, "mpGiornoVai('2027-07-17')"); await expect(page.locator(".mp-corpo")).toContainText("posizione indicativa"); }
  if (nome === "caratteri grandi") { const t = (await page.locator(".mp-testa h2").boundingBox())!, b = (await page.locator(".tabs").boundingBox())!; expect(t.y + t.height).toBeLessThan(b.y); }
});

test("venti cose nello stesso palazzo: un segno solo, e si sceglie da un elenco", async ({ page }) => {
  await apri(page, { cambia: (f) => { f.viaggio.activities = lista(20, () => [34.687, 135.526], () => "2027-07-17").map((x, i) => ({ ...x, title: String.fromCharCode(65 + i).repeat(5) })); }, vista: "giorno" });
  const segno = page.locator("#geo .maplibregl-marker").filter({ hasText: /\d/ }).first();
  await segno.tap();
  await expect.poll(async () => (await js<boolean>(page, "!!mp.ventaglio||mp.foglio?.tipo==='vicini'"))).toBe(true);
});

test("più di mille posti: si apre, si cambia giorno in fretta e la pagina non si blocca", async ({ page }) => {
  const giorno = (i: number) => `2027-07-${15 + (i % 6)}`;
  await apri(page, { cambia: (f) => { f.viaggio.activities = lista(1200, (i) => [34.6 + (i % 40) / 200, 135.4 + (i % 53) / 200], giorno); }, vista: "mia" });
  await js(page, "mpMappa.jumpTo({center:[135.52,34.69],zoom:14})"); await fermo(page);
  expect(await page.locator("#geo .maplibregl-marker").count()).toBeLessThanOrEqual(150);
  await js(page, "mpVista('giorno')"); await fermo(page);
  // Venti cambi di giorno uno sull'altro: vince l'ultimo, e nessuno aspetta la fine di quello prima
  const tempi = await js<number[]>(page, "(()=>{const t=[],g=days();for(let i=0;i<20;i++){const a=performance.now();mpGiornoVai(g[i%6]);t.push(performance.now()-a)}return t})()");
  expect(await js(page, "mp.giorno")).toBe("2027-07-16");
  console.log("giorno con 200 cose, ms:", tempi.map((t) => Math.round(t)).join(" "));
  expect(tempi.sort((a, b) => a - b)[10]).toBeLessThan(process.env.CI ? 1000 : 200);   // su GitHub il computer è molto più lento: lì si vede solo se si blocca
});

test("avanti e indietro tra le pagine: una cartina sola, nessun segno o ascolto che resta", async ({ page }) => {
  await apri(page, { cambia: (f) => riempi(f.viaggio), vista: "giorno" });
  const conta = () => js<string>(page, "[document.querySelectorAll('canvas.maplibregl-canvas').length,document.querySelectorAll('.maplibregl-marker').length,mpTocchi.length].join()");
  const prima = await conta(), camera = await js(page, "mpMappa.getCenter().lng.toFixed(3)");
  for (let i = 0; i < 12; i++) for (const p of ["plan", "book", "map"]) await js(page, `go('${p}')`);
  await expect.poll(() => js(page, "nav==='map'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 10_000 }).toBe(true);
  await fermo(page);
  expect(await conta()).toBe(prima);
  expect(await js(page, "mpMappa.getCenter().lng.toFixed(3)")).toBe(camera);   // torna dov'era
});

test("i tempi: apertura, tocco e cambio di giorno", async ({ page }) => {
  await apri(page, { pagina: "panoramica" });
  await js(page, "conMappa(()=>{})");
  const apre = await js<number>(page, "(async()=>{const a=performance.now();go('map');while(!document.querySelector('.mp-testa h2'))await new Promise(r=>setTimeout(r,4));return performance.now()-a})()");
  await expect.poll(() => js(page, "!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
  await js(page, "mpVista('giorno')"); await fermo(page);
  const scegli = await js<number>(page, "(()=>{const a=performance.now();mpScegli('a30');return performance.now()-a})()"), giorno = await js<number>(page, "(()=>{const a=performance.now();mpGiornoVai('2027-07-18');return performance.now()-a})()");
  console.log(`apre in ${Math.round(apre)} ms, sceglie in ${Math.round(scegli)}, cambia giorno in ${Math.round(giorno)}`);
  expect(apre).toBeLessThan(300); expect(scegli).toBeLessThan(100); expect(giorno).toBeLessThan(200);
});

test("chi preferisce meno movimento non vede animazioni", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await apri(page, { vista: "giorno" });
  await js(page, "mpGiornoVai('2027-07-18');mpAltezza(2)");
  expect(await js(page, "mpMappa.isMoving()")).toBe(false);
  expect(await alto(page)).toBeGreaterThan(0.85);
});

test("da un altro fuso: l'ora che si propone è quella del posto", async ({ page }) => {
  await apri(page, { ora: "2027-06-01T10:00:00+02:00", vista: "giorno" });
  const [dentro, ora] = await js<[string, string]>(page, "[during()||'', mpOra(Date.parse('2027-07-17T10:30:00+09:00'),'2027-07-17')]");
  expect([dentro, ora]).toEqual(["", "10:30"]);
});

test("i segni arrivati storti da un altro telefono non rompono la pagina e non ci scrivono dentro", async ({ page }) => {
  await apri(page, { vista: "idee" });
  const r = await js<{ letta: object; html: boolean }>(page, `(()=>{
    T.ideas=[{id:'5',name:'Prova',place:'Kyoto',xy:[35.01,135.76]}];
    T.resolved['val-mp-i-i5']=JSON.stringify({p:'<img src=x>',k:'constructor',d:'<b id=rotto>',c:'12',v:4.6});
    mp.versione++;const letta=mpIdea(T.ideas[0]);mpAggiorna();return {letta,html:!!document.querySelector('#rotto,.mp img[src="x"]')}
  })()`);
  expect(r).toEqual({ letta: { c: 12, v: 5 }, html: false });
});

test("chi parte da dove si trova: il punto va nel corpo della domanda, arrotondato, mai nell'indirizzo", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 35.0101234, longitude: 135.7609876, accuracy: 10 });
  const domande: { url: string; corpo: string | null }[] = [];
  page.on("request", (q) => { if (q.url().includes("/api/mappa/")) domande.push({ url: q.url(), corpo: q.postData() }); });
  await apri(page, { vista: "adesso" });
  await js(page, "void mpAccendiPosizione()");
  await expect.poll(() => js(page, "!!mpIo.xy")).toBe(true);
  await js(page, "void mpEsplora('caffe',{xy:mpIo.xy,nome:'dove sei'})");
  await expect.poll(() => domande.some((d) => d.url.endsWith("/posti") && !!d.corpo?.includes("35.0101"))).toBe(true);
  expect(domande.filter((d) => /35\.0101|135\.761/.test(decodeURIComponent(d.url)) || d.corpo?.includes("35.01012"))).toEqual([]);
});

test("il viaggio che si rivede si ferma toccando la cartina a vuoto, e il cursore non salta", async ({ page }) => {
  await apri(page);
  await js(page, "void mpRiproduci()");
  await expect(page.locator(".mp-cursore")).toBeVisible();
  await page.evaluate(() => { const c = document.querySelector<HTMLInputElement>(".mp-cursore")!; c.dataset.mio = "1"; c.value = "1"; c.dispatchEvent(new Event("input", { bubbles: true })); });
  await expect(page.locator(".mp-cursore[data-mio]")).toBeVisible();
  await expect(page.locator(".mp-conta")).toHaveText("2");
  await js(page, "mpDeseleziona()");
  await expect(page.locator(".mp-cursore")).toHaveCount(0);
});

test("la rete cade a metà di una ricerca e intanto cambi vista: niente errori, e quando torna si cerca", async ({ page }) => {
  const f = await apri(page, { vista: "esplora" });
  f.rete = false;
  await js(page, "(()=>{void mpEsplora('caffe');mpVista('giorno')})()");
  await page.waitForTimeout(600);
  expect(await js(page, "mp.vista+!!mp.cerca")).toBe("giornofalse");
  await js(page, "void mpEsplora('natura')");
  await expect(page.locator(".mp-corpo")).toContainText("non risponde");
  f.rete = true;
  await js(page, "void mpEsplora('natura')");
  await expect(page.locator(".mp-corpo")).toContainText("Posto natura");
});
