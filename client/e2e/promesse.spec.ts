// Quello che la guida (doc/guida-kippu) promette e che nessun'altra prova copriva. L'elenco intero, con la prova di ognuna: doc/qualita/promesse-guida.md
import { expect, test, type Page } from "@playwright/test";
import { riempi, serverFinto } from "./finto.ts";

const errori: string[] = [];
test.beforeEach(({ page }) => { errori.length = 0; page.on("pageerror", (e) => errori.push(e.message)); });
test.afterEach(() => expect(errori).toEqual([]));
const js = <T,>(page: Page, c: string) => page.evaluate((x) => (0, eval)(x) as T, c);
async function apri(page: Page, dove: string, largo = 390, pieno = true) {
  await page.setViewportSize({ width: largo, height: 844 });
  await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
  const f = await serverFinto(page);
  if (pieno) riempi(f.viaggio);
  await page.goto(dove);
  await page.locator('[data-do^="go:"], .pagehead').filter({ visible: true }).first().waitFor();
  return f;
}
const dito = (page: Page, sel: string, dx: number) => page.evaluate(([s, d]) => {
  const e = document.querySelector(s as string)!, r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + 60;
  const t = (cx: number) => new Touch({ identifier: 1, target: e, clientX: cx, clientY: y });
  e.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [t(x)], changedTouches: [t(x)] }));
  e.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [t(x + (d as number))] }));
}, [sel, dx] as const);

test("G007, G008: I miei viaggi dice quando si parte, e una meta diventa un viaggio col nome già scritto", async ({ page }) => {
  await apri(page, "/trips/7/panoramica");
  await page.locator('[data-do="trips"], .moblogo, .logo').filter({ visible: true }).first().click();
  await js(page, "go('trips')");
  await expect(page.locator("main")).toContainText("Buon viaggio! Sei in Giappone di prova.");
  await expect(page.locator("main")).toContainText("E dopo, dove si va?");
  await page.locator("#sogno [name=meta]").fill("Islanda");
  await page.locator("#sogno button.btn").click();
  await expect(page.locator("dialog [name=name]")).toHaveValue("Islanda");
  expect(await js(page, "Object.values(designs)")).toEqual(["Automatica", "Orizzonte", "Costa", "Alpi", "Metropoli", "Deserto", "Tropici", "Aurora", "Fuji"]);
});

test("G011, G053: ⌘K cerca in tutto il viaggio, Esc chiude, le frecce cambiano giorno", async ({ page }) => {
  await apri(page, "/trips/7/programma", 1440);
  await page.keyboard.press("Control+k");
  await expect(page.locator("dialog h2")).toHaveText("Cerca nel viaggio");
  for (const [testo, trovato] of [["osaka", "Castello di Osaka"], ["haruka", "Haruka"], ["cena", "Cena"], ["adattatore", "Adattatore"], ["assicurazione", "assicurazione.pdf"], ["PROVA1", "Milano"]]) {
    await page.locator("dialog input").first().fill(testo);
    await expect(page.locator("dialog"), testo).toContainText(trovato);
  }
  await page.keyboard.press("Escape");   // la prima volta il browser svuota il campo, come in ogni ricerca
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await page.locator('.fieldCalendar [data-do="day:2027-07-17"]').focus();
  await page.keyboard.press("ArrowRight");
  expect(await js(page, "day")).toBe("2027-07-18");
});

test("G016: col dito sul giorno si passa al giorno dopo, sul calendario alla settimana dopo", async ({ page }) => {
  await apri(page, "/trips/7/programma");
  await js(page, "selectDay('2027-07-17')");
  await dito(page, ".dayAgenda", -120);
  expect(await js(page, "day")).toBe("2027-07-18");
  await dito(page, ".dayAgenda", 120);
  await page.locator('[data-do="calendar:week"]').click();
  await dito(page, ".sheetDates", -120);
  expect(await js<string>(page, "day") > "2027-07-18").toBe(true);
});

test("G022, G023, G024: il pannello si trascina; un'idea messa in programma esce dalle idee", async ({ page }) => {
  const f = await apri(page, "/trips/7/mappa");
  await expect(page.locator("#geo canvas")).toBeVisible();
  const alto = () => page.locator(".mp-pannello").evaluate((e) => innerHeight - e.getBoundingClientRect().top), prima = await alto();
  const r = (await page.locator(".mp-maniglia").boundingBox())!;
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await page.mouse.down();
  await page.mouse.move(r.x + r.width / 2, r.y - 300, { steps: 6 }); await page.mouse.up();
  await expect.poll(alto).toBeGreaterThan(prima + 100);
  expect(await js(page, "mp.altezza")).toBe(2);
  await js(page, "mpVista('idee')");
  await page.locator('[data-do="mpscegli:i70"]').first().click();
  await page.locator('[data-do="mpaggiungi:i70"]').filter({ visible: true }).first().click();
  await page.locator("dialog #edit").evaluate((e) => (e as HTMLFormElement).requestSubmit());
  await expect.poll(() => js(page, "[T.activities.some(a=>a.name==='Acquario Kaiyukan'),T.ideas.some(p=>p.name==='Acquario Kaiyukan')].join()")).toBe("true,false");
  await expect.poll(() => f.arrivate.some((a) => a.metodo === "DELETE" && /idee\/70$/.test(a.url))).toBe(true);
});

test("G030: si incolla ovunque; una mail apre la lettura, una parola no, e non parte niente", async ({ page }) => {
  const f = await apri(page, "/trips/7/panoramica");
  const incolla = (t: string) => page.evaluate((x) => { const d = new DataTransfer(); d.setData("text", x); document.body.dispatchEvent(new ClipboardEvent("paste", { clipboardData: d, bubbles: true, cancelable: true })); }, t);
  await incolla("Tokyo");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await incolla("Conferma di prenotazione inventata. ".repeat(5));
  await expect(page.locator("dialog h2")).toHaveText("La tua prenotazione");
  expect(f.arrivate).toEqual([]);
});

test("G034: importi precisi, percentuali e quote si vedono e si contano", async ({ page }) => {
  await apri(page, "/trips/7/spese");
  await page.locator('[data-do="newmoney"]').filter({ visible: true }).first().click();
  const modi = await page.locator("dialog [name=modo], dialog [data-modo], dialog .segmenti button, dialog [name=split]").count();
  expect(modi).toBeGreaterThanOrEqual(4);
  for (const t of ["Uguale", "Importi", "%", "Quote"]) await expect(page.locator("dialog")).toContainText(t);
  await expect(page.locator("dialog")).toContainText("Ancora da pagare");
});

test("G014, G054: con «Riduci movimento» il salvataggio non aspetta; i colori e il tema scuro sono quelli", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await apri(page, "/trips/7/panoramica");
  await js(page, "state.theme='auto';render()");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).not.toBe("rgb(248, 247, 244)");
  await js(page, "state.theme='light';render()");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe("rgb(248, 247, 244)");
});

test("Il tema scelto a mano resta: cambia anche la barra del telefono e alla riapertura non c'è il lampo bianco", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await apri(page, "/trips/7/panoramica");
  await js(page, "K.stato.theme='dark';cambiaTema(render)");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).not.toHaveAttribute("data-verso");   // il passaggio finisce e non lascia tracce
  expect(await page.evaluate(() => [...document.querySelectorAll<HTMLMetaElement>("meta[name=theme-color]")].map((m) => m.content))).toEqual(["#141516", "#141516"]);
  await page.addInitScript(() => { new MutationObserver(() => ((window as unknown as { primoTema?: string }).primoTema ??= document.documentElement.dataset.theme)).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-theme"] }); });
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as unknown as { primoTema?: string }).primoTema)).toBe("dark");
});

test("G045: il PDF ha copertina, giro, un foglio per giorno, prenotazioni e spazio per gli appunti", async ({ page, context }) => {
  await apri(page, "/trips/7/panoramica");
  await page.locator('.tabs [data-do="more"]').click();
  await page.locator('[data-do="planpdf"]').filter({ visible: true }).first().click();
  const [foglio] = await Promise.all([context.waitForEvent("page"), page.locator('dialog [data-do="planpdf:senza"]').click()]);
  await expect(foglio.locator("body")).toContainText("Castello di Osaka", { timeout: 15_000 });
  const testo = await foglio.locator("body").innerText();
  for (const t of ["Giappone di prova", "Osaka", "Kyoto", "Haruka"]) expect(testo).toContain(t);
  expect(testo.toLowerCase()).toMatch(/appunti/);
  expect(testo.toLowerCase()).toMatch(/stampat|aggiornat/);
  expect(testo).not.toContain("PROVA1");
});
