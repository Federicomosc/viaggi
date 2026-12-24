// Chi ha installato la versione di prima riceve questa, con una modifica ancora da inviare e i titoli scaricati.
// CARTELLA=<build di prima> (accanto, con "-b" in fondo, quella nuova): npx playwright test --config e2e/ordinaria.config.ts
import { expect, test, type Page } from "@playwright/test";

let d: { viaggio: number; file: number[] };
test.beforeEach(async ({ request }) => { d = await (await request.post("/prova", { data: { daCapo: true } })).json(); });
const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
const copie = (page: Page, scatola = "kippu-dati-ada") => page.evaluate(async (s) => ((await caches.has(s)) ? (await (await caches.open(s)).keys()).map((r) => new URL(r.url).pathname) : []), scatola);
const inAttesa = (page: Page) => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
const NUOVA = "/-b[^/]{7}\\.js$/.test(document.querySelector('script[type=module][src]').src)";   // solo la versione nuova è compilata con VERSIONE=b

// Con RITORNO=1 la cartella è quella del ritorno compatibile, e si prova la strada opposta
const RITORNO = !!process.env.RITORNO;

if (!RITORNO) for (const rete of [true, false]) test(`dalla versione di prima a questa, riaperta ${rete ? "con" : "senza"} rete`, async ({ context, request }) => {
  const banco = async (data: object) => (await request.post("/prova", { data })).json();
  await context.addInitScript(() => localStorage.setItem("prova-chi", "ada"));
  const apri = async () => { const p = await context.newPage(); await p.goto(`/trips/${d.viaggio}/programma`); await expect(p.locator(".stage")).toBeVisible(); return p; };
  let page = await apri();
  expect(await js(page, NUOVA)).toBe(false);
  await expect.poll(async () => [...await copie(page, "kippu-dati"), ...await copie(page)], { timeout: 15_000 }).toEqual(expect.arrayContaining(d.file.map((f) => `/api/allegati/${f}`)));
  await banco({ giu: true });
  await js(page, "upsert('activities',{id:'ncastello',name:'Castello',date:'2027-07-11',time:'09:00',until:'',place:'Osaka',kind:'visit',via:'',reserve:'',next:''},'Fatto')");
  await expect(page.locator("#offline")).toBeVisible();
  await banco({ giu: false, versione: "b", barriera: { metodo: "POST", indirizzo: "/activities$", quando: "prima" } });   // esce la nuova, ma la modifica non passa ancora
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
  await expect.poll(() => inAttesa(page)).toBe(true);
  await page.close();
  await banco({ perdi: true, giu: !rete });
  for (let i = 0; i < 3; i++) { page = await apri(); if (await js(page, NUOVA) && !(await inAttesa(page))) break; await page.waitForTimeout(500); if (i < 2) await page.close(); }
  await js(page, "day='2027-07-11';render()");
  await expect(page.locator(".stage")).toContainText("Castello");
  // Quello che c'era prima c'è ancora, subito: anche se la prima apertura dopo l'aggiornamento è in aereo
  expect(await copie(page)).toEqual(expect.arrayContaining([`/api/trips/${d.viaggio}/tutto`, ...d.file.map((f) => `/api/allegati/${f}`)]));
  expect(await js(page, `KIPPU.file({id:'${d.file[0]}'}).then(b=>b.text())`)).toBe("%PDF-1.4 titolo 1");
  if (!rete) { await banco({ giu: false }); await page.waitForTimeout(500); await page.close(); page = await apri(); }
  await expect.poll(async () => (await banco({ sql: "SELECT count(*)::int AS n FROM activities WHERE title = 'Castello'" })).righe[0].n, { timeout: 20_000 }).toBe(1);
  await page.close();
  page = await apri();
  expect(await js(page, NUOVA)).toBe(true);
  expect(await inAttesa(page)).toBe(false);
  expect(await copie(page)).toEqual(expect.arrayContaining(d.file.map((f) => `/api/allegati/${f}`)));
  expect((await banco({ sql: "SELECT count(*)::int AS n FROM activities WHERE title = 'Castello'" })).righe[0].n).toBe(1);
  await expect.poll(() => page.evaluate(() => caches.has("kippu-dati"))).toBe(false);   // la scatola senza nome non resta
});

// Tornare indietro col ritorno compatibile (server/strumenti/ritorno.patch) e poi rientrare: la modifica scritta senza rete arriva una volta sola,
// e chi entra dopo non trova le copie di chi c'era. Con la versione di prima così com'era questa prova fallisce: butta la modifica
if (RITORNO) test("da questa al ritorno compatibile, e di nuovo a questa", async ({ context, request }) => {
  const banco = async (data: object) => (await request.post("/prova", { data })).json();
  const castelli = async () => (await banco({ sql: "SELECT count(*)::int AS n FROM activities WHERE title = 'Castello'" })).righe[0].n;
  await context.addInitScript(() => localStorage.setItem("prova-chi", "ada"));
  const apri = async () => { const p = await context.newPage(); await p.goto(`/trips/${d.viaggio}/programma`); await expect(p.locator(".stage")).toBeVisible(); return p; };
  // Si apre e si chiude finché comanda la versione che c'è sul sito, come farebbe una persona
  const finoA = async (nuova: boolean) => { for (let i = 0; ; i++) { const p = await apri(); if ((await js(p, NUOVA)) === nuova && !(await inAttesa(p))) return p; expect(i, "la versione non cambia").toBeLessThan(5); await p.close(); } };
  await banco({ versione: "b" });
  let page = await finoA(true);
  await expect.poll(() => copie(page), { timeout: 15_000 }).toEqual(expect.arrayContaining(d.file.map((f) => `/api/allegati/${f}`)));
  await banco({ giu: true });
  await js(page, "upsert('activities',{id:'ncastello',name:'Castello',date:'2027-07-11',time:'09:00',until:'',place:'Osaka',kind:'visit',via:'',reserve:'',next:''},'Fatto')");
  await expect(page.locator("#offline")).toContainText("1 modifica da inviare");
  await page.close();
  await banco({ giu: false, versione: "a" });
  page = await finoA(false);
  await expect.poll(castelli, { timeout: 20_000 }).toBe(1);
  await page.close();
  await banco({ versione: "b" });
  page = await finoA(true);
  await expect.poll(castelli).toBe(1);
  await js(page, "day='2027-07-11';render()");
  await expect(page.locator(".stage")).toContainText("Castello");
  await expect.poll(() => copie(page), { timeout: 15_000 }).toEqual(expect.arrayContaining([`/api/trips/${d.viaggio}/tutto`, ...d.file.map((f) => `/api/allegati/${f}`)]));
  await expect.poll(() => page.evaluate(() => caches.has("kippu-dati"))).toBe(false);
  // Di nuovo indietro, e sullo stesso telefono entra un altro: niente di chi c'era
  await page.close();
  await banco({ versione: "a" });
  page = await finoA(false);
  await page.close();
  await context.addInitScript(() => localStorage.setItem("prova-chi", "bea"));
  page = await apri();
  await expect.poll(() => page.evaluate(() => caches.has("kippu-dati-ada"))).toBe(false);
});
