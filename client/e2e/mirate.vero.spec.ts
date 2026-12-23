// Le correzioni della revisione indipendente del 23/12/2026 (doc/qualita/correzioni-mirate.md), una per una, col server e il postino veri.
// Ogni prova qui dentro falliva sul codice di prima: niente attese a tempo, si trattengono le risposte e si guarda che cosa resta scritto
import { expect, test, type Page } from "@playwright/test";
import { banco, cambia, d, daCapo, entra, js, sql, tuttoInviato } from "./banco.ts";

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

// ---- Q02
const compila = async (page: Page, nome: string) => { await js(page, "tripForm(true)"); await page.locator("dialog [name=name]").fill(nome); };
const bottone = (page: Page) => page.locator("dialog .redbtn").last();
const nuovi = async () => ({
  viaggi: (await sql("SELECT name FROM trips WHERE name <> 'Giappone vero' ORDER BY id")).map((r) => r.name),
  persone: (await sql("SELECT count(*)::int AS n FROM members m JOIN trips t ON t.id = m.trip_id WHERE t.name <> 'Giappone vero'"))[0].n,
  richieste: (await sql("SELECT count(*)::int AS n FROM richieste WHERE chiave LIKE '%:trips:%'"))[0].n,
});
const post = async () => (await banco({})).codici;

for (const guasto of ["la rete cade", "il server risponde 503"] as const) test(`Q02: creato ma non aperto (${guasto}): si ritenta solo l'apertura`, async ({ context }) => {
  const page = await entra(context);
  await banco({ guasto: { indirizzo: "/tutto$", stato: guasto === "la rete cade" ? 0 : 503, corpo: '{"error":"Riprova"}' } });
  await compila(page, "Lisbna");
  await bottone(page).dblclick();
  await expect(page.locator("dialog [role=alert]").first()).toContainText("Viaggio creato. Non riesco ad aprirlo");
  await expect(bottone(page)).toHaveText("Riprova ad aprire");
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Lisbna"], persone: 1, richieste: 1 }, 1]);
  await page.locator("dialog [name=name]").fill("Lisbona");   // intanto si accorge dell'errore di battitura
  await banco({ guasto: null });
  await bottone(page).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".stage")).toContainText("Lisbona");
  await tuttoInviato(page);
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Lisbona"], persone: 1, richieste: 1 }, 1]);
});

test("Q02: chiusa l'app prima di aprirlo, il viaggio è nell'elenco e non se ne crea un altro; quello che ha cambiato un altro resta", async ({ context }) => {
  const page = await entra(context);
  await banco({ guasto: { indirizzo: "/tutto$", stato: 503 } });
  await compila(page, "Porto");
  await bottone(page).click();
  await expect(page.locator("dialog [role=alert]").first()).toContainText("Viaggio creato");
  await page.close();
  await sql("UPDATE trips SET name = 'Porto e Lisbona' WHERE name = 'Porto'");   // dall'altro telefono
  await banco({ guasto: null });
  const di = await context.newPage();
  await di.goto("/trips");
  await expect(di.locator(".stage")).toBeVisible();
  const id = Number((await sql("SELECT id FROM trips WHERE name = 'Porto e Lisbona'"))[0].id);
  await js(di, `goTrip('${id}')`);
  await expect(di.locator(".stage")).toContainText("Porto e Lisbona");
  await tuttoInviato(di);
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Porto e Lisbona"], persone: 1, richieste: 1 }, 1]);
  expect(await di.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kippu-creazioni")).map((k) => localStorage[k]))).toEqual([]);   // finita l'operazione non resta niente
});

test("Q02: risposta persa e app chiusa: alla riapertura si riprende la stessa operazione, o se ne vuole un'altra uguale", async ({ context }) => {
  let page = await entra(context);
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Berlino");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await page.close();
  await banco({ perdi: true });
  page = await context.newPage();
  await page.goto("/trips");
  await expect(page.locator("dialog")).toContainText("Berlino");
  await page.locator('dialog [data-do^="riprendicrea:"]').click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".stage")).toContainText("Berlino");
  let codici = await post();
  expect([await nuovi(), codici.length, new Set(codici).size]).toEqual([{ viaggi: ["Berlino"], persone: 1, richieste: 1 }, 2, 1]);
  // Persa di nuovo, ma stavolta ne vuole davvero un altro con lo stesso nome e le stesse date
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Berlino");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await banco({ perdi: true });
  await expect(page.locator("dialog [role=alert]").first()).toContainText(/rete|offline/i);
  await js(page, "close()");
  await js(page, "tripForm(true)");
  await page.locator('dialog [data-do^="creaaltro"]').click();
  await page.locator("dialog [name=name]").fill("Berlino");
  await bottone(page).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  codici = await post();
  expect([await nuovi(), new Set(codici).size]).toEqual([{ viaggi: ["Berlino", "Berlino", "Berlino"], persone: 3, richieste: 3 }, 3]);
});
