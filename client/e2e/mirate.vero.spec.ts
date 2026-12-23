// Le correzioni della revisione indipendente del 23/12/2026 (doc/qualita/correzioni-mirate.md), una per una, col server e il postino veri.
// Ogni prova qui dentro falliva sul codice di prima: niente attese a tempo, si trattengono le risposte e si guarda che cosa resta scritto
import { expect, test, type Page } from "@playwright/test";
import { banco, cambia, d, daCapo, entra, js, sql, tuttoInviato } from "./banco";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

// ---- Q01
test("Q01: Ada toglie l'ora, Bea la cambia: si chiede, si rimanda, resta dopo la riapertura, e alla fine vedono tutti lo stesso", async ({ browser }) => {
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const ada = await entra(ca, "ada"), bea = await entra(cb, "bea");
  const ora = (p: Page) => js(p, `T.activities.find(a=>a.id==='${d.visita}').time`), nelDb = async () => (await sql("SELECT time FROM activities WHERE id = ?", d.visita))[0].time;
  await cb.setOffline(true);
  await cambia(bea, { time: "11:00" });
  await cambia(ada, { time: "" });
  await tuttoInviato(ada);
  expect(await nelDb()).toBeNull();
  await cb.setOffline(false);
  await expect(bea.locator("dialog")).toContainText("Ci sono due versioni di questa modifica");
  await expect(bea.locator("dialog table")).toContainText("Orario rimosso");
  await expect(bea.locator("dialog table")).toContainText("11:00");
  const scritte = (await banco({})).arrivate.length;
  await bea.locator('dialog [data-do^="dopo:"]').click();
  await bea.goto(`/trips/${d.viaggio}/programma`);
  await expect(bea.locator("#offline")).toContainText("Ci sono due versioni");
  expect([await nelDb(), (await banco({})).arrivate.length]).toEqual([null, scritte]);   // finché non sceglie non parte più niente
  if (!(await bea.locator("dialog[open]").count())) await bea.locator('[data-do="conflitti"]').click();
  await bea.locator('dialog [data-do^="scelgo:mia:"]').click();
  await expect.poll(nelDb).toBe("11:00");
  for (const p of [ada, bea]) await expect.poll(async () => { await p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); return ora(p); }, { timeout: 15_000 }).toBe("11:00");
  await ca.close();
  await cb.close();
});
