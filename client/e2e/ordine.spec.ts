import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => { await serverFinto(page); });

test.describe("Telefono", () => {
  test.use({ hasTouch: true });
test("La ricerca nei documenti conserva filtri, posizione e focus", async ({ page }) => {
  await page.goto("/trips/7/documenti");
  await page.locator("#docfind").waitFor();
  await page.evaluate(`T.docs=Object.keys(families).map((cat,id)=>({cat,id,name:'Test '+cat}));render()`);
  const barra = page.locator(".docTabs");
  const nodo = await barra.elementHandle();
  const filtro = barra.locator('[data-do="doccat:medical"]');
  await filtro.click();
  await expect(filtro).toBeFocused();
  await expect(filtro).toHaveAttribute("aria-pressed","true");
  const x = await barra.evaluate(e => { e.scrollLeft = e.scrollWidth; return e.scrollLeft; });
  expect(x).toBeGreaterThan(0);
  await page.locator("#docfind").fill("Test medical");
  await expect(page.locator(".docitem")).toHaveCount(1);
  await expect(page.locator("#docfind")).toBeFocused();
  expect(await nodo.evaluate(e => e.isConnected)).toBe(true);
  expect(await barra.evaluate(e => e.scrollLeft)).toBe(x);
});

});

test("Il dettaglio del grafico resta sulla colonna e sparisce uscendo", async ({ page }) => {
  await page.goto("/trips/7/spese");
  await page.locator('[data-do="newmoney"]').first().waitFor({ state: "attached" });
  await page.evaluate(`T.money=[{id:'1',name:'Ramen',cat:'Cibo',data:'2027-07-16',paid:true,value:1600,cur:'JPY',rate:160,who:0,parts:[0]}];render()`);
  const colonna=page.locator('[data-fumetto*="Ramen"]').first();
  await colonna.hover();
  await expect(page.locator(".sp-fumetto")).toContainText("Ramen");
  await page.mouse.move(1,1);
  await expect(page.locator(".sp-fumetto")).toHaveCount(0);
});

for (const width of [320,390,768]) test("Date intere ai bordi della Mappa a "+width+" px", async ({ page }) => {
  await page.setViewportSize({width,height:844});
  await page.goto("/trips/7/mappa");
  await page.locator("#geo canvas").waitFor();
  await page.evaluate("mpGiornoVai('2027-07-17')");
  await expect(page.locator(".mp-giorno.on")).toBeVisible();
  await expect.poll(() => page.locator(".mp-giorni").evaluate(barra => {
    const b=barra.getBoundingClientRect();
    const celle=Array.from(barra.children,e=>e.getBoundingClientRect()).filter(r=>r.right>b.left+1 && r.left<b.right-1);
    return celle.length>=5 && celle.every(r=>r.width>=44 && r.left>=b.left-1 && r.right<=b.right+1);
  })).toBe(true);
});
