import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { serverFinto } from "./finto.ts";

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

test("la mappa si avvia solo quando serve", async ({ page }) => {
  const chieste: string[] = [];
  page.on("request", (r) => { if (/maplibre/.test(r.url()) && !r.url().endsWith("?url")) chieste.push(r.url()); });
  await serverFinto(page);
  await page.goto("/trips/7/panoramica");
  await page.waitForTimeout(4000);
  expect(chieste).toEqual([]);   // nemmeno scaricata: pesa più di tutto il resto insieme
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
