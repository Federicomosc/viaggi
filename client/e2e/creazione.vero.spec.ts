// Q14: creare un viaggio quando il telefono non lascia scrivere. Si contano le richieste, i codici e le righe create davvero
import { expect, test, type Page } from "@playwright/test";
import { banco, d, daCapo, entra, js, sql } from "./banco.ts";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

const PIENA = "Impossibile salvare la richiesta su questo dispositivo. Libera spazio e riprova";
const compila = async (page: Page, nome: string) => { await js(page, "tripForm(true)"); await page.locator("dialog [name=name]").fill(nome); };
const bottone = (page: Page) => page.locator("dialog .redbtn").last();
const errore = (page: Page) => page.locator("dialog [role=alert]").first();
const nati = async () => (await sql("SELECT name FROM trips WHERE name <> 'Giappone vero' ORDER BY id")).map((r) => r.name);
const post = async () => (await banco({})).codici;
// Da qui in poi localStorage non scrive (o non cancella) le chiavi che somigliano a `quali`
const memoria = (page: Page, quali: string | null, metodo: "setItem" | "removeItem" = "setItem") => page.evaluate(([q, m]) => {
  const g = Storage.prototype as unknown as Record<string, unknown>, w = window as unknown as Record<string, unknown>, vero = (w["vero" + m] ??= g[m!]) as (...a: unknown[]) => void;
  g[m!] = function (this: Storage, k: string, ...a: unknown[]) { if (q && new RegExp(q).test(k)) throw new DOMException("pieno", "QuotaExceededError"); return vero.call(this, k, ...a); };
}, [quali, metodo]);
let rotti: string[];
const guarda = (page: Page) => { rotti = []; page.on("pageerror", (e) => rotti.push(e.message)); };
test.afterEach(() => expect(rotti, "errori non gestiti").toEqual([]));

test("Q14: la memoria non lascia segnare la richiesta: non parte niente, il modulo resta, e liberato lo spazio nasce un viaggio solo", async ({ context }) => {
  const page = await entra(context);
  guarda(page);
  await memoria(page, "kippu-creazioni");
  await compila(page, "Lisbona");
  for (let i = 0; i < 2; i++) {
    await bottone(page).click();
    await expect(errore(page)).toContainText(PIENA);
    await expect(bottone(page)).toBeEnabled();
  }
  await expect(page.locator("dialog [name=name]")).toHaveValue("Lisbona");
  expect([await post(), await nati(), await js(page, "KIPPU.creazione()")]).toEqual([[], [], undefined]);
  await memoria(page, null);
  await bottone(page).dblclick();
  await expect(page.locator(".stage")).toContainText("Lisbona");
  expect([(await post()).length, await nati()]).toEqual([1, ["Lisbona"]]);
});

test("Q14: la conferma arriva ma non si può segnare, e l'apertura fallisce: si riprova solo ad aprire; anche dopo la chiusura ne resta uno", async ({ context }) => {
  let page = await entra(context);
  guarda(page);
  await banco({ guasto: { indirizzo: "/tutto$", stato: 503, corpo: '{"error":"Riprova"}' }, barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Porto");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await memoria(page, "kippu-");   // il telefono si riempie mentre si aspetta la risposta
  await banco({ libera: true });
  await expect(errore(page)).toContainText("Viaggio creato. Riprova ad aprirlo");
  await bottone(page).click();
  await expect(errore(page)).toContainText("Viaggio creato. Riprova ad aprirlo");
  expect([(await post()).length, await nati()]).toEqual([1, ["Porto"]]);
  expect(await js(page, "KIPPU.stato.trips.map(t=>t.name)")).toContain("Porto");   // nell'elenco c'è già
  // Chiusa senza aver potuto segnare l'id: resta la richiesta, e riprenderla non ne crea un altro
  await page.close({ runBeforeUnload: false });
  await banco({ guasto: null });
  page = await context.newPage();
  guarda(page);
  await page.goto("/trips");
  await page.locator('dialog [data-do^="riprendicrea:"]').click();
  await expect(page.locator(".stage")).toContainText("Porto");
  const codici = await post();
  expect([codici.length, new Set(codici).size, await nati()]).toEqual([2, 1, ["Porto"]]);
});

test("Q14: il viaggio si apre ma il telefono non può segnare altro: nessun errore finto", async ({ context }) => {
  const page = await entra(context);
  guarda(page);
  await compila(page, "Siviglia");
  await memoria(page, "^kippu-(viaggio|piano|vista|fuso)");
  await bottone(page).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".stage")).toContainText("Siviglia");
  await js(page, "go('plan')");
  await page.locator('[data-do^="calendar:"]:not(.current)').first().click();
  expect([(await post()).length, await nati()]).toEqual([1, ["Siviglia"]]);
});

test("Q14: memoria piena o negata già all'avvio: Kippu si apre lo stesso, e la creazione lo dice", async ({ context }) => {
  const page = await entra(context);
  guarda(page);
  await page.addInitScript(() => { Storage.prototype.setItem = () => { throw new DOMException("pieno", "QuotaExceededError"); }; });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await compila(page, "Granada");
  await bottone(page).click();
  await expect(errore(page)).toContainText(PIENA);
  expect([await post(), await nati()]).toEqual([[], []]);
});

test("Q14: due schede riprendono insieme la stessa richiesta: un viaggio; due viaggi uguali voluti restano due", async ({ context }) => {
  const una = await entra(context);
  guarda(una);
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(una, "Berlino");
  await bottone(una).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await una.close({ runBeforeUnload: false });
  await banco({ perdi: true });
  const schede = [await context.newPage(), await context.newPage()];
  for (const p of schede) { p.on("pageerror", (e) => rotti.push(e.message)); await p.goto("/trips"); await expect(p.locator('dialog [data-do^="riprendicrea:"]')).toBeVisible(); }
  await Promise.all(schede.map((p) => p.locator('dialog [data-do^="riprendicrea:"]').click()));
  // Chi arriva quando l'altra ha già finito non trova più la richiesta: non ne manda una nuova, rilegge l'elenco e lo dice
  for (const p of schede) {
    await expect(p.locator(".stage", { hasText: "Berlino" }).or(errore(p).filter({ hasText: "Guarda nell'elenco se il viaggio c'è già" }))).toHaveCount(1);
    expect(await js(p, "KIPPU.stato.trips.filter(t=>t.name==='Berlino').length")).toBe(1);
  }
  expect(await Promise.all(schede.map((p) => p.locator(".stage", { hasText: "Berlino" }).count())), "almeno una si apre").toContain(1);
  await js(schede[0], "close()");
  expect([new Set(await post()).size, await nati()]).toEqual([1, ["Berlino"]]);
  await compila(schede[0], "Berlino");
  await bottone(schede[0]).click();
  await expect(schede[0].locator("dialog[open]")).toHaveCount(0);
  expect([new Set(await post()).size, await nati()]).toEqual([2, ["Berlino", "Berlino"]]);
});

test("Q14: la richiesta è sparita dal telefono: non se ne inventa una nuova, si guarda l'elenco vero", async ({ context }) => {
  const page = await entra(context);
  guarda(page);
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Praga");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await banco({ perdi: true });
  await expect(errore(page)).toContainText(/rete|offline/i);
  await js(page, "close()");
  await js(page, "tripForm(true)");
  await expect(page.locator("dialog")).toContainText("Un viaggio rimasto a metà");
  await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith("kippu-creazioni")) localStorage.removeItem(k); });
  await page.locator('dialog [data-do^="riprendicrea:"]').click();
  await expect(errore(page)).toContainText("Guarda nell'elenco se il viaggio c'è già");
  expect([(await post()).length, await nati(), await js(page, "KIPPU.stato.trips.map(t=>t.name)")]).toEqual([1, ["Praga"], ["Giappone vero", "Praga"]]);
});

test("Q14: la richiesta di Ada non si vede entrando come Bea, neanche se non si era potuta cancellare", async ({ context }) => {
  const page = await entra(context);
  guarda(page);
  await compila(page, "Vienna");
  await memoria(page, "kippu-creazioni", "removeItem");
  await bottone(page).click();
  await expect(page.locator(".stage")).toContainText("Vienna");
  expect(await js(page, "KIPPU.creazione()")).toBeUndefined();   // aperto: finita, anche se la memoria ha detto di no
  await page.evaluate(() => { localStorage.setItem("prova-chi", "bea"); });
  await page.goto("/trips");
  await expect(page.locator(".stage")).toBeVisible();
  expect(await js(page, "[KIPPU.creazione(),KIPPU.stato.trips.map(t=>t.name)]")).toEqual([undefined, ["Giappone vero"]]);
});
