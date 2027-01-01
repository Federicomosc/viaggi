import { expect, test } from "@playwright/test";
import { riempi, serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  const f = await serverFinto(page);
  riempi(f.viaggio);
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
});

test("Biglietti, testo e interruttore sono coerenti anche nel dettaglio", async ({ page }) => {
  await page.goto("/trips/7/prenotazioni");
  const elenco = page.locator('#bookresults [data-coupon="20"] .bookstate');   // nell'elenco si legge e basta
  expect(await elenco.evaluate((e) => e.tagName)).toBe("SPAN");
  await page.locator('#bookresults [data-do="ticket:20"]').click();
  const dettaglio = page.locator("dialog .bookstate");
  await dettaglio.press("Space");
  await expect(dettaglio).toHaveAttribute("aria-checked","false");
  await expect(dettaglio).toHaveText("Da prenotare");
  await expect(dettaglio).toBeFocused();
  await expect(elenco).toHaveText("Da prenotare");
  await dettaglio.click();
  await expect(dettaglio).toHaveText("Prenotato");
  await expect(elenco).toHaveText("Prenotato");
  await expect(page.locator("#reservedCount")).toContainText("2 su 3");
});

test("Documenti, si può tornare alla lista senza perdere il campo di ricerca", async ({ page }) => {
  await page.goto("/trips/7/documenti");
  const cerca = page.locator("#docfind");
  const nodo = await cerca.elementHandle();
  await cerca.fill("xyz");
  await page.locator('[data-do="docreset"]').click();
  await expect(cerca).toBeFocused();
  await expect(cerca).toHaveValue("");
  await expect(page.locator(".docitem")).toHaveCount(2);
  await page.locator("#docscope").selectOption("shared");
  await expect.poll(() => page.evaluate("docScope")).toBe("shared");
  expect(await nodo.evaluate(e => e.isConnected)).toBe(true);
});

test("Spese, filtrare per giorno mantiene la posizione del grafico lungo", async ({ page }) => {
  await page.goto("/trips/7/spese");
  await page.locator(".sp-colonne").waitFor();
  await page.evaluate("T.end='2027-12-30';render()");
  const barra = page.locator(".sp-colonne");
  const ultimo = barra.locator("button").last();
  await ultimo.scrollIntoViewIfNeeded();
  const prima = await barra.evaluate(e => e.scrollLeft);
  expect(prima).toBeGreaterThan(0);
  await ultimo.click();
  await expect(ultimo).toHaveAttribute("aria-pressed","true");
  await expect(ultimo).toBeInViewport();
  expect(await barra.evaluate(e => e.scrollLeft)).toBeCloseTo(prima,0);
});

test("Spese, Pagate e Da pagare cambiano solo i movimenti", async ({ page }) => {
  await page.goto("/trips/7/spese");
  const grafico = await page.locator(".sp-colonne").elementHandle();
  const daPagare = page.locator('[data-do="expfilter:planned"]');
  await daPagare.press("Enter");
  await expect(daPagare).toHaveAttribute("aria-pressed", "true");
  await expect(daPagare).toBeFocused();
  await expect(page.locator("#movimenti .sp-mov")).toHaveCount(0);
  await page.locator('[data-do="expfilter:paid"]').click();
  await expect(page.locator("#movimenti .sp-mov")).toHaveCount(1);
  expect(await grafico.evaluate(e => e.isConnected)).toBe(true);
});
