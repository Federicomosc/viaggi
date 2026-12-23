// La versione finale senza rete: copie, modifiche in attesa, connessioni bloccate, sessione. Un server solo: una prova alla volta
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 390, height: 844 } });
type Stato = { modo: string; arrivate: { metodo: string; url: string; corpo: Record<string, unknown> }[]; chieste: string[] };
const server = async (page: Page, corpo: object = {}) => (await (await page.request.post("/prova", { data: corpo })).json()) as Stato;
const copie = (page: Page) => page.evaluate(async () => ((await caches.has("kippu-dati")) ? (await (await caches.open("kippu-dati")).keys()).map((r) => new URL(r.url).pathname) : []));
const cambia = (page: Page, nome: string) => page.evaluate((n) => {
  const w = window as unknown as { upsert(dove: string, x: object, m: string): void; KIPPU: { stato: { trips: { activities: { id: string }[] }[] } } };
  w.upsert("activities", { ...w.KIPPU.stato.trips[0].activities.find((a) => a.id === "30"), name: n }, "Programma aggiornato");
}, nome);

test.beforeEach(async ({ page }) => { await server(page, { daCapo: true }); });

async function primaVisita(page: Page) {
  await page.goto("/trips/7/panoramica");
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(() => copie(page), { timeout: 15_000 }).toContain("/api/allegati/80");
}

test("dopo una sola visita si apre senza rete, coi biglietti mai aperti", async ({ page }) => {
  await primaVisita(page);
  await server(page, { modo: "giu" });
  await page.goto("/trips/7/prenotazioni");
  await expect(page.locator("#offline")).toContainText("Offline · dati");
  await page.locator('[data-do="ticket:20"]').first().click();
  await expect(page.locator('[data-offline="80"]')).toHaveText("Disponibile offline");
  const [scheda] = await Promise.all([page.waitForEvent("popup"), page.locator('dialog [data-do^="getfile"]').click()]);
  await expect.poll(() => scheda.url()).toMatch(/^blob:/);
});

test("il logo della compagnia, visto una volta, c'è anche senza rete", async ({ page, context }) => {
  let rete = true;
  const punto = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await context.route("https://www.gstatic.com/flights/airline_logos/**", (r) => (rete ? r.fulfill({ contentType: "image/png", body: punto }) : r.abort()));
  await primaVisita(page);
  const logo = () => page.evaluate(() => new Promise<boolean>((ok) => {
    const i = new Image();
    i.onload = () => ok(true);
    i.onerror = () => ok(false);
    i.src = "https://www.gstatic.com/flights/airline_logos/70px/BR.png";
  }));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  expect(await logo()).toBe(true);
  rete = false;
  await server(page, { modo: "giu" });
  await page.goto("/trips/7/programma");
  await expect(page.locator(".stage")).toBeVisible();
  expect(await logo()).toBe(true);
});

test("senza rete la striscia conta le modifiche, e sparisce quando partono", async ({ page }) => {
  await primaVisita(page);
  await server(page, { modo: "giu" });
  await cambia(page, "Castello di sera");
  await expect(page.locator("#offline")).toContainText("1 modifica da mandare");
  await cambia(page, "Castello di notte");
  await expect(page.locator("#status")).toContainText("solo su questo telefono");
  await server(page, { modo: "su" });
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect(page.locator("#offline")).toBeHidden();
  expect((await server(page)).arrivate.at(-1)!.corpo.title).toBe("Castello di notte");
});

test("una richiesta bloccata si interrompe e la modifica riparte", async ({ page }) => {
  test.setTimeout(60_000);
  await primaVisita(page);
  await server(page, { modo: "muto" });
  await cambia(page, "Castello bloccato");
  await page.waitForTimeout(1000);
  await server(page, { modo: "su" });   // la rete torna, ma quella richiesta resta appesa: la chiude il tempo massimo
  await expect.poll(async () => (await server(page)).arrivate.length, { timeout: 40_000 }).toBe(1);
});

test("un pass rifiutato si rinnova da solo; se non basta si esce, ma le copie restano", async ({ page }) => {
  await primaVisita(page);
  await server(page, { modo: "scaduto" });
  await cambia(page, "Castello col pass nuovo");
  await expect.poll(async () => (await server(page)).arrivate.length).toBe(1);
  await server(page, { modo: "rifiuta" });
  await cambia(page, "Castello rifiutato");
  await expect(page.locator(".accesso")).toBeVisible();
  expect(await copie(page)).toContain("/api/trips/7/tutto");
});

test("sessione chiusa da un altro telefono: si esce e le copie spariscono", async ({ page }) => {
  await primaVisita(page);
  await page.evaluate(() => localStorage.setItem("prova-revocato", "1"));
  await server(page, { modo: "rifiuta" });
  await cambia(page, "Castello del ladro");
  await expect(page.locator(".accesso")).toBeVisible();
  expect(await copie(page)).toEqual([]);
});

test("le intestazioni di sicurezza non bloccano niente: mappa, foto e PDF", async ({ page }) => {
  const bloccati: string[] = [];
  page.on("console", (m) => { if (/Content Security Policy/.test(m.text())) bloccati.push(m.text()); });
  const risposta = await page.goto("/trips/7/panoramica");
  expect(risposta!.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await page.locator('.tabs [data-do="go:map"]').click();
  await expect(page.locator("#geo canvas")).toBeVisible();
  await page.locator('.tabs [data-do="more"]').click();
  const [foglio] = await Promise.all([page.waitForEvent("popup"), page.locator('dialog [data-do="planpdf"]').click().then(() => page.locator('dialog [data-do="planpdf:senza"]').click())]);
  await expect(foglio.locator("body")).toContainText("Giappone di prova");
  await expect(foglio.locator(".pd")).toHaveCSS("font-family", /DM|Arial/);
  expect(bloccati).toEqual([]);
});
