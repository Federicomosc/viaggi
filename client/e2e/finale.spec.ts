// La versione finale senza rete: copie, modifiche in attesa, connessioni bloccate, sessione. Un server solo: una prova alla volta
import { expect, test, type Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 390, height: 844 } });
type Stato = { modo: string; arrivate: { metodo: string; url: string; corpo: Record<string, unknown> }[]; chieste: string[] };
const server = async (page: Page, corpo: object = {}) => (await (await page.request.post("/prova", { data: corpo })).json()) as Stato;
const copie = (page: Page) => page.evaluate(async () => ((await caches.has("kippu-dati-io")) ? (await (await caches.open("kippu-dati-io")).keys()).map((r) => new URL(r.url).pathname) : []));
const cambia = (page: Page, nome: string) => page.evaluate((n) => {
  const w = window as unknown as { upsert(dove: string, x: object, m: string): void; KIPPU: { stato: { trips: { activities: { id: string }[] }[] } } };
  w.upsert("activities", { ...w.KIPPU.stato.trips[0].activities.find((a) => a.id === "30"), name: n }, "Salvato");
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
  await expect(page.locator('dialog [data-copia="80"]')).toContainText("Disponibile senza rete");
  await page.waitForTimeout(450);   // «Apri biglietto» cade dove si è appena toccato: prima di 400 ms varrebbe come doppio tocco (kippu.js)
  const [scheda] = await Promise.all([page.waitForEvent("popup"), page.locator('dialog [data-do^="getfile"]').first().click()]);
  await expect.poll(() => scheda.url()).toMatch(/^blob:/);
  // D: anche riaprendo da capo sulla Home, il titolo è a un tocco
  await page.goto("/trips/7/panoramica");
  const [titolo] = await Promise.all([page.waitForEvent("popup"), page.locator('.deck [data-do="getfile:20:80"]').click()]);
  await expect.poll(() => titolo.url()).toMatch(/^blob:/);
});

test("A: dal link d'invito al viaggio, con un account nuovo, in sei azioni", async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem("prova")) { sessionStorage.setItem("prova", "1"); localStorage.setItem("prova-uscito", "1"); } });
  await page.goto("/invito/buono");
  await page.getByRole("button", { name: /Creane uno/ }).click();
  await expect(page.locator(".accesso")).toContainText("torni all'invito");
  await page.locator("[name=nome]").fill("Bea Rossi");
  await page.locator("[name=email]").fill("bea@example.org");
  await page.locator("[name=password]").fill("una-prova-finta");
  await page.locator(".accesso .redbtn").click();
  await expect(page.locator(".accesso")).toContainText("Giappone di prova");
  await page.getByRole("button", { name: "Unisciti" }).click();
  await expect(page.locator(".stage")).toContainText("Giappone di prova");
});

test("dal link dell'app alla Home vuota: si può subito creare un viaggio", async ({ page }) => {
  await server(page, { modo: "nuova" });
  await page.goto("/invito/app");
  await expect(page.locator(".accesso")).toContainText("Sei invitato a usare");
  await page.getByRole("button", { name: "Inizia" }).click();
  await expect(page.locator("body")).toContainText("Crea il tuo primo viaggio");
  expect(new URL(page.url()).pathname).toBe("/");
  await page.locator("[name=meta]").fill("Lisbona");
  await page.locator("#sogno button").click();
  await expect(page.locator("dialog")).toContainText("Nuovo viaggio");
  // Riaperto quando sei già dentro: nessuna domanda, si va alla Home
  await page.goto("/invito/app");
  await expect(page.locator("body")).toContainText("Crea il tuo primo viaggio");
});

const file = (id: number, nome: string, booking_id: number | null = 20) => ({ id, booking_id, nome, tipo: "application/pdf", dimensione: 18, creato_da: "io", categoria: null, titolare: booking_id ? null : "gruppo", privato: false });
test("due file su tre: si vede quale manca, e poi si completa", async ({ page }) => {
  await server(page, { modo: "un file no", allegati: [file(81, "ritorno.pdf"), file(82, "pass.pdf")] });
  await primaVisita(page);
  await page.evaluate(() => (0, eval)("prontoUI()"));
  await expect(page.locator('dialog [data-copia="80"]')).toContainText("Disponibile senza rete");
  await expect(page.locator('dialog [data-copia="81"]')).toContainText("Disponibile senza rete");
  await expect(page.locator('dialog [data-copia="82"]')).not.toContainText("Disponibile senza rete");
  await expect(page.locator("dialog")).toContainText("2 su 3");
  await server(page, { modo: "su" });
  await page.locator('dialog [data-do="preparatutto"]').click();
  await expect(page.locator("dialog")).toContainText("3 su 3");
  // Una copia si aggiorna, si toglie, e il conto lo dice
  await page.locator('dialog [data-do="rifaicopia:80"]').click();
  await expect(page.locator("dialog")).toContainText("3 su 3");
  await page.locator('dialog [data-do="toglicopia:80"]').click();
  await expect(page.locator('dialog [data-copia="80"]')).toContainText("Solo con la rete");
  await expect(page.locator("dialog")).toContainText("2 su 3");
  await page.locator('dialog [data-do="salvacopia:80"]').click();
  await expect(page.locator('dialog [data-copia="80"]')).toContainText("Disponibile senza rete");
  await expect(page.locator("dialog")).toContainText("3 su 3");
});

test("il file arriva ma il telefono non ha spazio: niente segno verde", async ({ page }) => {
  await page.addInitScript(() => { Cache.prototype.put = () => Promise.reject(new DOMException("pieno", "QuotaExceededError")); });
  await page.goto("/trips/7/panoramica");
  await expect(page.locator(".stage")).toBeVisible();
  await page.evaluate(() => (0, eval)("prontoUI()"));
  await page.locator('dialog [data-do="preparatutto"]').click();
  await expect(page.locator('dialog [data-copia="80"]')).toContainText("Spazio finito");
  await expect(page.locator("dialog")).toContainText("0 su 1");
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
  await expect(page.locator("#offline")).toContainText("1 modifica da inviare");
  await cambia(page, "Castello di notte");
  await expect(page.locator("#status")).toContainText("da inviare");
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

test("una pagina d'errore al posto del server non cancella le copie né ti butta fuori", async ({ page }) => {
  await primaVisita(page);
  await server(page, { modo: "pagina" });
  await page.goto("/trips/7/programma");
  await expect(page.locator(".stage")).toContainText("Osaka");
  await cambia(page, "Castello durante il guasto");
  await expect(page.locator("#offline")).toContainText("1 modifica da inviare");
  expect(await copie(page)).toEqual(expect.arrayContaining(["/api/trips/7/tutto", "/api/allegati/80"]));
  await server(page, { modo: "su" });
  await page.locator('[data-do="riprova"]').click();
  await expect.poll(async () => (await server(page)).arrivate.at(-1)?.corpo.title).toBe("Castello durante il guasto");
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

test("esce una versione nuova mentre scrivi: aspetta, e la prende solo alla riapertura", async ({ page }) => {
  await primaVisita(page);
  const inAttesa = () => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);
  await page.evaluate(() => (0, eval)("activityForm(T.activities.find(a=>a.id==='30'))"));
  const titolo = page.locator("dialog [name=name]");
  await titolo.fill("Castello, bozza a metà");
  await server(page, { postino: "versione due" });
  await page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
  await expect.poll(inAttesa).toBe(true);
  await page.waitForTimeout(500);
  await expect(titolo).toHaveValue("Castello, bozza a metà");   // niente ricarica, niente cambio sotto le mani
  expect(await inAttesa()).toBe(true);
  await page.locator("dialog .redbtn").last().click();
  await expect.poll(async () => (await server(page)).arrivate.at(-1)?.corpo.title).toBe("Castello, bozza a metà");
  await expect.poll(() => page.evaluate(() => (0, eval)("KIPPU.statoDi(T).quante"))).toBe(0);   // il caso ordinario: salvataggio finito. Quelli in volo sono in vero.spec.ts
  await page.goto("/trips/7/panoramica");
  await expect.poll(inAttesa, { timeout: 10_000 }).toBe(false);
  // e con la versione nuova il viaggio si apre ancora senza rete
  await server(page, { modo: "giu" });
  await page.goto("/trips/7/programma");
  await expect(page.locator(".stage")).toContainText("Osaka");
});

test("stesso telefono, un'altra persona: niente copie né modifiche in attesa di chi c'era prima", async ({ page }) => {
  await primaVisita(page);
  await server(page, { modo: "giu" });
  await cambia(page, "Segreto di Ada");
  await expect(page.locator("#offline")).toContainText("1 modifica");
  await page.evaluate(() => localStorage.setItem("prova-chi", "bea"));
  await server(page, { modo: "su" });
  page.on("dialog", (d) => void d.accept());
  await page.goto("/trips/7/programma");
  await expect(page.locator(".stage")).toContainText("Osaka");
  await expect.poll(() => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("kippu-dati")).sort())).toEqual(["kippu-dati-bea"]);
  await page.waitForTimeout(500);
  await expect(page.locator("body")).not.toContainText("Segreto di Ada");
  expect((await server(page)).arrivate).toEqual([]);   // la modifica di Ada non parte col nome di Bea
  // Torna Ada: la sua modifica era rimasta da parte, e parte adesso
  await page.evaluate(() => localStorage.setItem("prova-chi", "io"));
  await page.goto("/trips/7/programma");
  await expect.poll(async () => (await server(page)).arrivate.at(-1)?.corpo.title).toBe("Segreto di Ada");
});

test("le foto dei luoghi già viste restano senza rete, e uscendo spariscono", async ({ page }) => {
  await primaVisita(page);
  const vede = (u: string) => page.evaluate((s) => new Promise<number>((ok) => { const i = new Image(); i.onload = () => ok(i.naturalWidth); i.onerror = () => ok(0); i.src = s; }), u);
  const tenute = () => page.evaluate(async () => ((await caches.has("kippu-foto")) ? (await (await caches.open("kippu-foto")).keys()).map((r) => r.url) : []));
  expect(await vede("/mappa/standard.webp")).toBeGreaterThan(0);
  await expect.poll(async () => (await tenute()).join()).toContain("/mappa/standard.webp");
  // Wikimedia da qui non si raggiunge: se la foto si vede, viene dalla copia. Quella mai vista non c'è
  const una = "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Prova.jpg/250px-Prova.jpg";
  await page.evaluate(async (u) => (await caches.open("kippu-foto")).put(u, await fetch("/mappa/standard.webp")), una);
  await server(page, { modo: "giu" });
  expect(await vede(una)).toBeGreaterThan(0);
  expect(await vede(una.replaceAll("Prova", "Altra"))).toBe(0);
  await server(page, { modo: "su" });
  await page.evaluate(() => void (window as unknown as { KIPPU: { esci(): void } }).KIPPU.esci()).catch(() => {});
  await expect.poll(() => tenute().catch(() => ["?"]), { timeout: 15_000 }).toEqual([]);
});

test("Senza lettore PDF si può scaricare la copia offline con il nome e i byte originali", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "pdfViewerEnabled", { value: false }));
  await primaVisita(page);
  await server(page, { modo: "giu" });
  const [scheda] = await Promise.all([page.waitForEvent("popup"), page.locator('.deck [data-do="getfile:20:80"]').click()]);
  const [file] = await Promise.all([scheda.waitForEvent("download"), scheda.getByRole("link", { name: "Scarica PDF" }).click()]);
  expect(file.suggestedFilename()).toBe("carta-imbarco.pdf");
  const dati = await file.createReadStream();
  let testo = "";
  for await (const parte of dati) testo += parte.toString();
  expect(testo).toBe("%PDF-1.4 biglietto");
});

test("Il cambio tra accesso, recupero e registrazione conserva solo l’email", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("prova-uscito", "1"));
  await page.goto("/");
  const email = page.locator(".accesso [name=email]");
  await email.fill("test@example.org");
  await page.locator(".accesso [name=password]").fill("prova-finta");
  await page.getByText("Password dimenticata?").click();
  await expect(email).toHaveValue("test@example.org");
  await page.getByText("Torna all’accesso").click();
  await expect(page.locator(".accesso [name=password]")).toHaveValue("");
  await page.getByText(/Creane uno/).click();
  await expect(page.locator(".accesso [name=nome]")).toBeFocused();
  await expect(email).toHaveValue("test@example.org");
});
