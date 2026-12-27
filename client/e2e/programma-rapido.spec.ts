import { expect, test } from "@playwright/test";
import { serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
});

test("Aprire una visita conserva le righe e il focus anche durante una riapertura rapida", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/programma");
  const a = page.locator('[data-do="expand:30"]'), b = page.locator('[data-do="expand:31"]');
  const nodi = await Promise.all([a.elementHandle(), b.elementHandle(), page.locator(".dayAgenda").elementHandle()]);
  await a.tap();
  await expect(a).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('.eventtools [data-do="activity:30"]')).toBeVisible();
  await b.press("Enter");
  await expect(a).toHaveAttribute("aria-expanded", "false");
  await expect(b).toBeFocused();
  await b.evaluate(el => { (el as HTMLElement).click(); (el as HTMLElement).click(); });
  await expect(page.locator(".eventtools")).toHaveCount(1);
  await expect(page.locator('.eventtools [data-do="activity:31"]')).toBeVisible();
  await b.press("Enter");
  await expect(page.locator(".eventtools")).toHaveCount(0);
  await expect(b).toBeFocused();
  for (const nodo of nodi) expect(await nodo.evaluate(el => el.isConnected)).toBe(true);
});

test("Oggi aggiorna il programma e conserva il calendario nella stessa settimana", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/programma");
  const calendario = await page.locator(".fieldCalendar").elementHandle();
  const oggi = page.locator('.daytile[aria-current="date"]');
  await expect(oggi).toHaveAttribute("data-do", "day:2027-07-17");
  await page.locator('[data-do="day:2027-07-16"]').tap();
  await expect(oggi).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".dayAgenda")).not.toContainText("Dotonbori");
  await page.locator(".nowBtn").press("Enter");
  await expect(page.locator(".nowBtn")).toHaveCount(0);
  await expect(oggi).toBeFocused();
  await expect(page.locator(".daytile[aria-pressed=true]")).toHaveCount(1);
  await expect(page.locator(".dayAgenda")).toContainText("Dotonbori");
  expect(await calendario.evaluate(el => el.isConnected)).toBe(true);
});

test("La data locale cambia senza lasciare due evidenziazioni di Oggi", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/programma");
  await page.locator(".daytile.picked").waitFor();
  await page.clock.setFixedTime(new Date("2027-07-18T09:00:00+09:00"));
  await page.locator('[data-do="day:2027-07-16"]').click();
  await expect(page.locator(".todayDate")).toHaveAttribute("data-do", "day:2027-07-18");
  await expect(page.locator(".nowBtn")).toHaveAttribute("data-do", "day:2027-07-18");
});

test("Un salto in fondo dà precedenza all’ultimo biglietto rispetto alle schede lontane", async ({ page }) => {
  (await serverFinto(page)).viaggio = viaggioPieno(90, 500, 1000) as never;
  await page.goto("/trips/7/panoramica");
  const vuoti = await page.locator('.tabs [data-do="go:book"]').evaluate(async el => {
    (el as HTMLElement).click();
    const ultima = document.querySelectorAll(".coupon")[499];
    ultima.scrollIntoView({ block: "center" });
    for (let i = 0; i < 40 && !ultima.firstChild; i++) await new Promise(resolve => requestAnimationFrame(resolve));
    return ultima.querySelector(".bookstate") ? document.querySelectorAll(".coupon:empty").length : -1;
  });
  expect(vuoti).toBeGreaterThan(0);
  await expect(page.locator(".coupon:empty")).toHaveCount(0, { timeout: 10000 });
});

test("La mappa inizia dall’alto quando si cambia data a elenco aperto", async ({ page }) => {
  (await serverFinto(page)).viaggio = viaggioPieno(20, 25, 300) as never;
  await page.goto("/trips/7/programma");
  await page.locator('.tabs [data-do="go:map"]').click();
  const corpo = page.locator(".mp-corpo");
  await page.locator(".mp-giorno.on").waitFor();
  await page.evaluate("mpAltezza(2,{anima:false})");
  expect(await corpo.evaluate(el => { el.scrollTop = 300; return el.scrollTop; })).toBeGreaterThan(0);
  await page.locator('.mp-giorno[data-do="mpgiorno:2027-07-18"]').tap();
  await expect(page.locator(".mp-giorno.on")).toHaveAttribute("data-do", "mpgiorno:2027-07-18");
  await expect.poll(() => corpo.evaluate(el => el.scrollTop)).toBe(0);
});

test("L’ultima visita di una giornata molto fitta è accessibile anche da tastiera", async ({ page }) => {
  (await serverFinto(page)).viaggio = viaggioPieno(6, 5, 1200) as never;
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/trips/7/programma");
  const visite = page.locator('.dayAgenda [data-do^="expand:"]');
  await expect(visite).toHaveCount(200);
  const ultima = visite.last();
  await ultima.press("Enter");
  await expect(ultima).toBeFocused();
  await expect(ultima).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".eventtools .ev-modifiche .btn")).toBeInViewport();
  await expect(page.locator(".eventtools .icon.danger")).toBeInViewport();
  await ultima.press("Enter");
  await expect(page.locator(".eventtools")).toHaveCount(0);
});
