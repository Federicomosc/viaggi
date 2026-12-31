import { expect, test } from "@playwright/test";
import { serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 } });
test.beforeEach(async ({ page }) => {
  (await serverFinto(page)).viaggio = viaggioPieno(90, 250, 1000) as never;
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
  await page.goto("/trips/7/panoramica");
  await page.locator(".tabs").waitFor();
});

test("Le frecce della Home conservano la pagina e il focus", async ({ page }) => {
  const intestazione = await page.locator(".topbar").elementHandle();
  const avanti = page.locator('[data-do="deck:1"]');
  await avanti.focus();
  await avanti.press("Enter");
  await expect(page.locator(".decknav span")).toContainText("2 /");
  await expect(avanti).toBeFocused();
  expect(await intestazione.evaluate(e => e.isConnected)).toBe(true);
});

test("Il calendario resta al suo posto e aggiorna la selezione con le frecce", async ({ page }) => {
  await page.locator('.tabs [data-do="go:plan"]').click();
  const calendario = await page.locator(".sheetDates").elementHandle();
  const prima = page.locator(".daytile.picked");
  await prima.press("ArrowRight");
  await expect(prima).toHaveAttribute("data-do", "day:2027-07-16");
  await expect(prima).toBeFocused();
  expect(await calendario.evaluate(e => e.isConnected)).toBe(true);
  await page.locator('[data-do="period:1"]').click();
  await expect(prima).toHaveAttribute("data-do", "day:2027-07-23");
});

test("Filtro, ricerca immediata e ritorno mostrano risultati completi", async ({ page }) => {
  await page.locator('.tabs [data-do="go:book"]').click();
  await page.locator('[data-do="bookfilter:hotel"]').click();
  await page.locator(".cercaBtn").click();
  await page.locator("#bookfind").fill("Hotel 246");
  const visibili = page.locator(".coupon:not([hidden])");
  await expect(visibili).toHaveCount(1);
  await expect(visibili.locator(".bookstate")).toHaveCount(1);
  await page.locator('.tabs [data-do="go:plan"]').click();
  await page.locator('.tabs [data-do="go:book"]').click();
  await expect(visibili.locator(".bookstate")).toHaveCount(1);
  await page.locator(".cercaBtn").click();
  await page.locator('[data-do="bookfilter:all"]').click();
  await expect(page.locator(".coupon .bookstate")).toHaveCount(250);
});

test("Mappa, il trascinamento col mouse scorre i giorni senza selezionarli", async ({ page }) => {
  await page.locator('.tabs [data-do="go:plan"]').click();
  await page.locator('.tabs [data-do="go:map"]').click();
  const barra = page.locator(".mp-giorni");
  const scelto = barra.locator('[aria-current="date"]');
  await expect(scelto).toHaveCount(1);
  const prima = await scelto.getAttribute("data-do");
  const zona = (await barra.boundingBox())!;
  const x = zona.x + zona.width * .8, y = zona.y + zona.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 160, y, { steps: 8 });
  await page.mouse.up();
  expect(await barra.evaluate(e => e.scrollLeft)).toBeGreaterThan(50);
  await expect(scelto).toHaveAttribute("data-do", prima!);
  const data = barra.locator(".mp-giorno").nth(5);
  const nodo = await data.elementHandle();
  await data.click();
  await expect(data).toHaveAttribute("aria-current", "date");
  expect(await nodo.evaluate(e => e.isConnected)).toBe(true);
});
