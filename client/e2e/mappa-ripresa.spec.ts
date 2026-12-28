import { expect, test } from "@playwright/test";
import { cartinaFinta, serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
});

test("Dopo una modifica la miniatura mostra il nome nuovo. Aprire la mappa stacca i gesti della miniatura", async ({ page }) => {
  await serverFinto(page);
  await cartinaFinta(page);
  await page.goto("/trips/7/programma");
  const marker = page.locator("#geo .mp-segno");
  await expect(marker.filter({ hasText: "Castello di Osaka" })).toHaveCount(1);
  await page.locator('[data-do="expand:30"]').click();
  await page.locator('.eventtools [data-do="activity:30"]').click();
  await page.locator('#edit [name="name"]').fill("Castello e giardino");
  await page.getByRole("button", { name: "Salva", exact: true }).click();
  await expect(page.locator(".dayAgenda")).toContainText("Castello e giardino");
  await expect(marker.filter({ hasText: "Castello e giardino" })).toHaveCount(1);
  const apri = async () => {
    await page.locator('.sidebar [data-do="go:map"]').click();
    await expect(page.locator(".mp-mappa .mp-segno").first()).toBeVisible();
    return page.evaluate("mpTocchi.length");
  };
  const daProgramma = await apri();
  await page.locator('.sidebar [data-do="go:home"]').click();
  expect(await apri()).toBe(daProgramma);
});

test("Caricamento interrotto. Riprova prosegue senza dichiarare due volte gli script della mappa", async ({ page }) => {
  const errori: string[] = [];
  page.on("pageerror", e => errori.push(e.message));
  await serverFinto(page);
  await cartinaFinta(page);
  let guasto = true;
  await page.route(u => u.pathname.endsWith("/mappa-viste.js") && !u.searchParams.has("url"), r => guasto ? r.abort() : r.fallback());
  await page.goto("/trips/7/mappa");
  const riprova = page.getByRole("button", { name: "Riprova", exact: true });
  await expect(riprova).toBeVisible();
  guasto = false;
  await riprova.click();
  await expect(page.locator(".mp-testa h2").first()).toBeVisible();
  await expect(page.locator("#geo canvas.maplibregl-canvas")).toHaveCount(1);
  expect(await page.locator('script[src*="mappa-base"]').count()).toBe(1);
  expect(errori).toEqual([]);
});

test("Senza WebGL il pannello funziona e il tasto Indietro ripristina la navigazione", async ({ page }) => {
  await serverFinto(page);
  await page.addInitScript(() => {
    const originale = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value(this: HTMLCanvasElement, tipo: string, ...args: unknown[]) {
        return tipo === "webgl2" ? null : Reflect.apply(originale, this, [tipo, ...args]);
      },
    });
  });
  await page.goto("/trips/7/panoramica");
  await page.locator('.sidebar [data-do="go:map"]').click();
  await expect(page.locator(".nomap")).toBeVisible();
  await expect(page.locator(".mp-testa h2").first()).toBeVisible();
  await page.locator(".mp-espandi").click();
  await expect(page.locator("html[data-mappa-piena]")).toHaveCount(1);
  await page.goBack();
  await expect(page.locator("html[data-mappa-piena]")).toHaveCount(0);
  await expect(page.locator(".sidebar")).toBeVisible();
});

test("Allo scoccare del minuto il mazzo mantiene il focus e risponde ancora allo swipe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  (await serverFinto(page)).viaggio = viaggioPieno(12, 16, 20) as never;
  await page.goto("/trips/7/panoramica");
  const avanti = page.locator('.nextdeck [data-do="deck:1"]');
  await avanti.focus();
  await page.clock.setFixedTime(new Date("2027-07-17T09:01:00+09:00"));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(page.locator(".og-ora")).toContainText("09:01");
  await expect(avanti).toBeFocused();
  await page.locator(".nextdeck").evaluate(el => {
    const dito = (clientX: number) => new Touch({ identifier: 1, target: el, clientX, clientY: 300 });
    el.dispatchEvent(new TouchEvent("touchstart", { touches: [dito(250)] }));
    el.dispatchEvent(new TouchEvent("touchend", { changedTouches: [dito(120)] }));
  });
  await expect(page.locator(".decknav span")).toContainText("2 /");
});
