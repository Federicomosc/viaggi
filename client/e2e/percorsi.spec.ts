// Ritorno tra finestre, bozze e risposte tardive. Solo dati sintetici e server finto.
import { test, expect, type Page } from "@playwright/test";
import { serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 } });

async function apri(page: Page, lungo = false) {
  const mock = await serverFinto(page);
  if (lungo) mock.viaggio = viaggioPieno(12, 36, 20) as never;
  page.on("dialog", d => void d.accept());
  await page.goto("/trips/7/prenotazioni");
  await page.locator(".stage").waitFor();
}
const js = (page: Page, testo: string) => page.evaluate(t => (0, eval)(t), testo);

test("Il cambio di tipo protegge il codice e ripristina la bozza anche dopo due ricariche", async ({ page }) => {
  await apri(page);
  await page.locator('[data-do="newbook"]:visible').first().press("Enter");
  await page.locator('dialog [name="code"]').fill("AK201");
  await page.locator('dialog .tipi [data-k="train"]').press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toContainText("modifiche non salvate");
  await page.locator("[data-do=continua]").press("Enter");
  for (let n = 0; n < 2; n++) {
    await page.reload();
    await expect(page.locator("dialog [name=code]")).toHaveValue("AK201");
    await expect(page.locator("dialog .tipi [aria-pressed=true]")).toHaveAttribute("data-k", "train");
  }
  await page.keyboard.press("Escape");
  await page.locator("[data-do=scartamodifiche]").press("Enter");
  expect(await page.evaluate(() => sessionStorage.getItem("kippu-bozza"))).toBeNull();
});

for (const [azione, valore] of [["newact", "food"], ["newpack", "mano"]]) {
  test("Anche la sola scelta della categoria è una modifica · " + azione, async ({ page }) => {
    await apri(page);
    await page.locator('.tabs [data-do="go:home"]').press("Enter");   // in Biglietti il «+» apre subito il biglietto
    await page.locator(".tabs [data-do=add]").press("Enter");
    await page.locator('dialog [data-do="' + azione + '"]').press("Enter");
    await page.locator('dialog .tipi [data-k="' + valore + '"]').press("Enter");
    await page.reload();
    await expect(page.locator("dialog .tipi [aria-pressed=true]")).toHaveAttribute("data-k", valore);
    await expect(page.locator("dialog .coupon")).toHaveAttribute("data-tipo", valore);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("alertdialog")).toBeVisible();
  });
}

test("Cerca, apri, modifica e torna alla stessa riga senza perdere la posizione", async ({ page }) => {
  await apri(page, true);
  await page.keyboard.press("Control+k");
  const campo = page.locator("#query");
  await campo.fill("treno");
  await expect(page.locator("#esitoRicerca")).toContainText("risultati");
  await campo.press("ArrowDown");
  await expect(page.locator("#results button").first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(campo).toBeFocused();
  const riga = page.locator("#results button").last();
  await riga.focus();
  const y = await page.locator("dialog").evaluate(d => d.scrollTop);
  expect(y).toBeGreaterThan(0);
  await page.keyboard.press("Enter");
  const modifica = page.locator('dialog [data-do^="editbook:"]');
  await modifica.press("Enter");
  await expect(page.locator("#modalName")).toHaveText("Modifica biglietto");
  await page.keyboard.press("Escape");
  await expect(modifica).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(campo).toHaveValue("treno");
  await expect(riga).toBeFocused();
  await expect.poll(() => page.locator("dialog").evaluate(d => d.scrollTop)).toBe(y);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("ArrowUp");
    const margine = await page.evaluate(() => document.activeElement!.getBoundingClientRect().top - document.querySelector(".dhead")!.getBoundingClientRect().bottom);
    expect(margine).toBeGreaterThan(0);
  }
});

test("Invio apre il primo risultato e con zero risultati lascia attiva la ricerca", async ({ page }) => {
  await apri(page);
  await page.keyboard.press("Control+k");
  const campo = page.locator("#query");
  await campo.fill("nessun-risultato");
  await campo.press("Enter");
  await expect(page.locator("#esitoRicerca")).toHaveText("Nessun risultato.");
  await campo.fill("PROVA1");
  await campo.press("Enter");
  await expect(page.locator('dialog [data-do="editbook:20"]')).toBeVisible();
});

test("Una foto arrivata in ritardo non sostituisce quella di un altro documento", async ({ page }) => {
  await apri(page);
  await js(page, `T.docs=['prima','seconda'].map(id=>({id,name:id,filename:id+'.png',tipo:'image/png',cat:'id',holder:0,priv:true}));
    K.file=f=>new Promise(r=>{window[f.id]=r});documentDetail(T.docs[0]);documentDetail(T.docs[1]);
    window.prima(new Blob(['non è una foto']))`);
  await expect(page.locator("#docpreview")).toContainText("Caricamento anteprima");
  await expect(page.locator("#docpreview img")).toHaveCount(0);
  await js(page, `window.seconda(new Blob(['file danneggiato']))`);
  await expect(page.locator("#docpreview")).toHaveText("Anteprima non disponibile.");
});

test("Invii concorrenti del modulo producono una sola richiesta", async ({ page }) => {
  await apri(page);
  await js(page, `window.inviate=0;K.leggi=()=>{window.inviate++;return new Promise(r=>{window.fine=r})};importBox('Prova')`);
  await page.locator("#edit").evaluate(f => { (f as HTMLFormElement).requestSubmit(); (f as HTMLFormElement).requestSubmit(); });
  expect(await js(page, "window.inviate")).toBe(1);
  await expect(page.locator("#edit")).toHaveAttribute("aria-busy", "true");
  await js(page, "window.fine([])");
  await expect(page.locator(".formerr")).toContainText("Non ho trovato la prenotazione");
  await expect(page.locator("#edit .redbtn")).toBeEnabled();
});

test("Chiudere un caricamento non chiude il modulo aperto nel frattempo", async ({ page }) => {
  await apri(page);
  await js(page, `K.documento=()=>new Promise(r=>{window.fine=r});showDocForm()`);
  await page.locator("dialog input[type=file]").setInputFiles({ name: "test.pdf", mimeType: "application/pdf", buffer: Buffer.from("prova") });
  await page.locator("#edit .redbtn").press("Enter");
  await expect(page.locator("#edit")).toHaveAttribute("aria-busy", "true");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("alertdialog")).toContainText("il caricamento continua");
  await page.locator("[data-do=scartamodifiche]").press("Enter");
  await page.keyboard.press("Control+k");
  await page.locator("#query").fill("Osaka");
  await js(page, "window.fine()");
  await expect(page.locator("#status")).toContainText("Salvato, lo vedi solo tu");
  await expect(page.locator("#query")).toHaveValue("Osaka");
});
