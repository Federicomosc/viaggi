// Percorsi touch per la lista della giornata. Gli eventi passano dal browser, compreso lo scroll nativo.
import { test, expect, type Page } from "@playwright/test";
import { cartinaFinta, serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const leggi = (page: Page, codice: string) => page.evaluate(s => (0, eval)(s), codice);
async function apri(page: Page) {
  const f = await serverFinto(page);
  await cartinaFinta(page);
  f.viaggio.activities = Array.from({ length: 10 }, (_, i) => ({
    ...f.viaggio.activities[0], id: i + 30, title: i === 1 ? "Ramen" : "Luogo " + (i + 1),
    category: i === 1 ? "cibo" : "visita", lat: 34.68 + i * .002, lng: 135.51 + i * .002,
    time: (i + 11) + ":00", end_time: (i + 11) + ":40"
  }));
  await page.clock.setFixedTime(new Date("2027-07-12T08:00:00+09:00"));
  await page.goto("/trips/7/mappa");
  await page.locator(".mp-testa h2").waitFor();
  await leggi(page, "mpGiornoVai('2027-07-17',{ms:0})");
  await page.locator(".mp-elenco.giorno .g-pasto").waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}
async function gesto(page: Page, x: number, y: number, dx: number, dy: number) {
  const c = await page.context().newCDPSession(page);
  for (let i = 0; i <= 9; i++) {
    await c.send("Input.dispatchTouchEvent", { type: i ? "touchMove" : "touchStart", touchPoints: [{ x: x + dx * i / 9, y: y + dy * i / 9, id: 1 }] });
    await page.waitForTimeout(20);
  }
  await page.waitForTimeout(110);
  await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await c.detach();
  await page.waitForTimeout(300);
}
const stato = (page: Page) => leggi(page, "[mp.altezza,mp.giorno,!!mp.scelto,!!mp.foglio]");
const posizione = (page: Page) => page.locator(".mp-corpo").evaluate(e => e.scrollTop);

test("A metà si scorre fra le tappe senza spostare il pannello o selezionare un posto", async ({ page }) => {
  await apri(page);
  const y = (await page.locator(".mp-corpo").boundingBox())!.y;
  await gesto(page, 209, y + 145, -24, -120);
  expect(await posizione(page)).toBeGreaterThan(45);
  expect(await stato(page)).toEqual([1, "2027-07-17", false, false]);
  const top = await posizione(page);
  await page.locator(".mp-maniglia").tap();
  expect(await stato(page)).toEqual([2, "2027-07-17", false, false]);
  expect(Math.abs(top - await posizione(page))).toBeLessThan(3);
  await page.locator(".mp-maniglia").tap();
  expect(Math.abs(top - await posizione(page))).toBeLessThan(3);
});

test("Una diagonale sulla riga non cambia la data. Il tocco subito dopo apre il posto giusto", async ({ page }) => {
  await apri(page);
  await page.locator(".mp-maniglia").tap();
  const r = page.locator('.mp-voce[data-do="mpscegli:a30"]');
  const y = await r.evaluate(el => el.getBoundingClientRect().y);
  await gesto(page, 305, y + 32, -142, -25);
  expect(await stato(page)).toEqual([2, "2027-07-17", false, false]);
  await r.locator(".mp-nodo").tap();
  expect(await leggi(page, "mp.scelto")).toBe("a30");
});

test("La data apre l’elenco anche dal pannello abbassato. Gli orari e i numeri seguono la cartina", async ({ page }) => {
  await apri(page);
  await leggi(page, "mpAltezza(0)");
  await page.locator('.mp-giorni [data-do="mpgiorno:2027-07-17"]').tap();
  expect(await stato(page)).toEqual([1, "2027-07-17", false, false]);
  const r = page.locator(".mp-elenco.giorno .g-pasto");
  await expect(r.locator(".mp-specie")).toHaveText("Pranzo");
  // Dopo mezzanotte non è colazione, e senza ora non si indovina
  expect(await leggi(page, "['00:30','08:00','20:00','',null].map(time=>mpTipoRiga({r:{time}},'pasto')[1])")).toEqual(["Pasto", "Colazione", "Cena", "Pasto", "Pasto"]);
  await expect(r.locator(".mp-quando b")).toHaveText("12:00");
  await expect(r.locator(".mp-quando small")).toHaveText("12:40");
  expect(await page.locator(".mp-elenco.giorno .mp-nodo>span").allTextContents()).toEqual(await leggi(page, "mpSegniGiorno(day).filter(x=>x.testo!=null).map(x=>String(x.testo))"));
  await page.locator(".mp-corpo").evaluate(e => e.scrollTop = e.scrollHeight);
  await expect.poll(() => page.locator(".mp-corpo").evaluate(e => e.lastElementChild!.getBoundingClientRect().bottom)).toBeLessThanOrEqual((await page.locator(".tabs").boundingBox())!.y + 1);
});

for (const w of [320, 430]) test("Tocchi separati e righe leggibili con testo grande a " + w, async ({ page }) => {
  await page.setViewportSize({ width: w, height: w === 320 ? 640 : 932 });
  await apri(page);
  await page.addStyleTag({ content: "html{font-size:135%!important}" });
  await leggi(page, "mpAltezza(2)");
  const difetti = await page.locator(".mp-maniglia, .mp-giorno, .mp-elenco.giorno>button").evaluateAll(els =>
    els.filter(el => el.clientHeight < 44 || el.clientWidth < 44 || el.scrollWidth > el.clientWidth + 1).map(el => [el.className, el.scrollWidth, el.clientWidth]));
  expect(difetti).toEqual([]);
  // «00:00» è l'ora più larga: resta su una riga e dentro la sua colonna
  expect(await page.locator(".mp-elenco.giorno .mp-quando b").evaluateAll(els => els.filter(b => {
    b.textContent = "00:00";
    const r = document.createRange(); r.selectNodeContents(b);
    return r.getClientRects().length > 1 || r.getBoundingClientRect().right > b.parentElement!.getBoundingClientRect().right + .5;
  }).length)).toBe(0);
  expect(await page.locator(".mp-corpo").evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
});
