import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { cartinaFinta, serverFinto, viaggioPieno } from "./finto.ts";

const PROGRAMMA = "/trips/7/programma";
const errori: string[] = [];
test.beforeEach(({ page }) => { errori.length = 0; page.on("pageerror", (e) => errori.push(e.message)); });
test.afterEach(() => expect(errori).toEqual([]));

test("il Programma: calendario, giornata e mappa", async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await serverFinto(page);
  await page.goto(PROGRAMMA);
  await page.locator('.fieldCalendar [data-do="day:2027-07-17"]').click();
  await expect(page.locator(".dayAgenda")).toContainText("Castello di Osaka");
  await expect(page.locator("#geo .maplibregl-canvas")).toBeVisible();
  await expect(page.locator("#geo .maplibregl-marker").first()).toBeVisible();
});

// Fino al dicembre 2026 non partiva finché non si toccava «Mappa». Ora si prepara a riposo: al tocco era sempre lei a farsi aspettare
const mappaChiesta = (page: Page) => {
  const chieste: string[] = [];
  page.on("request", (r) => { if (/maplibre|openfreemap/.test(r.url()) && !r.url().endsWith("?url")) chieste.push(r.url()); });
  return chieste;
};
const pronta = (page: Page) => page.evaluate(() => (0, eval)("typeof mpCarta!=='undefined'&&!!mpCarta&&!mpMappa&&!mpCarta.nodo.parentNode")) as Promise<boolean>;

test("la mappa si prepara da sola, senza farsi vedere, e al tocco è quella", async ({ page }) => {
  await serverFinto(page);
  await cartinaFinta(page);
  await page.goto("/trips/7/panoramica");
  await expect.poll(() => pronta(page), { timeout: 15_000 }).toBe(true);
  await expect(page.locator(".mp-riposo, .maplibregl-canvas")).toHaveCount(0);
  const camera = "(()=>{const m=mpCarta.map,c=m.getCenter();return [c.lng.toFixed(2),c.lat.toFixed(2),m.getZoom().toFixed(2)].join()})()", js = (c: string) => page.evaluate((x) => (0, eval)(x), c);
  const prima = await js("window.mia=mpCarta.map," + camera);
  await page.locator('.tabs [data-do="go:map"], .sidebar [data-do="go:map"]').locator("visible=true").first().click();
  await expect(page.locator("#geo .maplibregl-canvas")).toHaveCount(1);
  await expect(page.locator("#geo .maplibregl-marker").first()).toBeVisible();
  expect(await js("mpCarta.map===mia")).toBe(true);
  expect(await js(camera)).toBe(prima);   // inquadrata già giusta: se no le piastrelle preparate non servirebbero
  // Andando e tornando resta la stessa: né una cartina nuova né un salto
  for (let i = 0; i < 3; i++) for (const dove of ["home", "map"]) await page.locator(`.tabs [data-do="go:${dove}"], .sidebar [data-do="go:${dove}"]`).locator("visible=true").first().click();
  await expect(page.locator("#geo .maplibregl-marker").first()).toBeVisible();
  await expect(page.locator(".maplibregl-canvas")).toHaveCount(1);
  expect(await js("mpCarta.map===mia")).toBe(true);
  expect(await js(camera)).toBe(prima);
});

test("con mille posti il telefono mostra gruppi più larghi, e non ne perde nessuno", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  (await serverFinto(page)).viaggio = viaggioPieno(30, 100, 1000) as never;
  await page.goto("/trips/7/mappa");
  const js = (c: string) => page.evaluate((x) => (0, eval)(x), c);
  await expect.poll(() => js("typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
  await js("mpVista('viaggio');mpMappa.jumpTo({center:[135.5,34.69],zoom:10})");
  await expect.poll(() => js("mpNodi.size")).toBeGreaterThan(0);
  const [segni, dentro, attesi] = await js("(()=>{const l=[...mpNodi.values()].map(n=>n.s),b=mpMappa.getBounds();return [l.length,new Set(l.flatMap(s=>s.ids||[s.id])).size,mpSegniAdesso().filter(s=>b.contains([s.xy[1],s.xy[0]])).length]})()");
  expect(segni).toBeLessThanOrEqual(140);
  expect(dentro).toBeGreaterThanOrEqual(attesi);
});

test("chi risparmia dati non scarica la mappa finché non la apre", async ({ page }) => {
  const chieste = mappaChiesta(page);
  await page.addInitScript(() => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g", addEventListener() {} } }));
  await serverFinto(page);
  await page.goto("/trips/7/panoramica");
  await page.waitForTimeout(4000);
  expect(chieste).toEqual([]);
  await page.locator('.tabs [data-do="go:map"], .sidebar [data-do="go:map"]').locator("visible=true").first().click();
  await expect(page.locator("#geo .maplibregl-canvas")).toBeVisible();
});

test("senza rete la modifica resta sul telefono, e alla riapertura parte una volta sola", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const finto = await serverFinto(page);
  await page.goto(PROGRAMMA);
  await page.locator('.fieldCalendar [data-do="day:2027-07-17"]').click();
  finto.rete = false;
  await page.evaluate(() => (window as unknown as { upsert(dove: string, x: object): void }).upsert("activities", { id: "nuova1", name: "Acquario Kaiyukan", date: "2027-07-17", time: "", until: "", place: "Osaka", kind: "visit", via: "", reserve: "" }));
  await expect(page.getByText("tengo le modifiche su questo dispositivo")).toBeVisible();
  await page.goto("about:blank");   // come chiudere l'app
  await page.goto(PROGRAMMA);
  await page.locator('.fieldCalendar [data-do="day:2027-07-17"]').click();
  await expect(page.locator(".dayAgenda")).toContainText("Acquario Kaiyukan");
  expect(finto.arrivate).toEqual([]);
  finto.rete = true;
  await page.reload();
  await expect.poll(() => finto.arrivate.filter((a) => a.metodo === "POST").length).toBe(1);
  expect(finto.arrivate[0].codice).toMatch(/^activities:/);
  await expect.poll(() => page.evaluate(() => new Promise<number>((ok) => { const r = indexedDB.open("keyval-store"); r.onsuccess = () => { const k = r.result.transaction("keyval").objectStore("keyval").count(); k.onsuccess = () => { r.result.close(); ok(k.result); }; }; }))).toBe(0);
  await page.reload();
  await page.locator('.fieldCalendar [data-do="day:2027-07-17"]').click();
  await expect(page.locator(".dayAgenda .event", { hasText: "Acquario Kaiyukan" })).toHaveCount(1);
  expect(finto.arrivate.filter((a) => a.metodo === "POST").length).toBe(1);
});

test("il viaggio si scarica per il calendario", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await serverFinto(page);
  await page.goto(PROGRAMMA);
  await page.locator('[data-do="more"]:visible').click();
  const [file] = await Promise.all([page.waitForEvent("download"), page.locator('dialog [data-do="calendario"]').click()]);
  expect(file.suggestedFilename()).toBe("Giappone-di-prova.ics");
  const testo = await readFile(await file.path(), "utf8");
  for (const riga of ["DTSTART:20270715T091500Z", "DTEND:20270715T231000Z", "DTSTART:20270717T010000Z", "UID:bookings-20@kippu"]) expect(testo).toContain(riga);
});

test("dalla sigla dell'aeroporto arrivano città e fuso", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await serverFinto(page);
  await page.goto("/trips/7/prenotazioni");
  await page.locator('[data-do="newbook"]:visible').first().click();
  const da = page.locator("dialog [name=from]");
  if (!(await da.count())) await page.locator('dialog .tipi [data-k="flight"]').click();
  await da.fill("LIN");
  await expect(page.locator("dialog [name=a]")).toHaveValue("Milano");
  await page.locator("dialog [name=to]").fill("YVR");
  await expect(page.locator("dialog [name=b]")).toHaveValue("Vancouver");
  await expect(page.locator("dialog [name=toZone]")).toHaveValue("America/Vancouver");
});
