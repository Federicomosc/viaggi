// Quello che serve quando qualcosa va storto: spostare una giornata, il tassista, le emergenze, il PDF coi codici
import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 } });
const apri = async (page: import("@playwright/test").Page, dove = "panoramica") => {
  const finto = await serverFinto(page);
  await page.goto("/trips/7/" + dove);
  await page.locator(".tabs").waitFor();
  return finto;
};
// La stessa strada di un tocco: un pulsante con data-do
const biglietto = (page: import("@playwright/test").Page) => page.evaluate(() => {
  const b = Object.assign(document.createElement("button"), { hidden: true });
  b.dataset.do = "ticket:21";
  document.body.append(b);
  b.click();
  b.remove();
});
const date = (f: Awaited<ReturnType<typeof apri>>) => f.arrivate.filter((a) => a.metodo === "PUT" && a.url.startsWith("/api/activities/")).map((a) => [a.url.split("/").pop(), a.corpo.date, a.corpo.prima]);

test("una giornata si scambia con un'altra, e si torna indietro", async ({ page }) => {
  const finto = await apri(page);
  await page.locator('.tabs [data-do="go:plan"]').click();
  await page.locator('[data-do="day:2027-07-17"]').first().click();
  await page.locator('[data-do="giornata"]').click();
  await page.locator('[data-do="spostagiorno"]').click();
  await page.locator('dialog select[name="a"]').selectOption("2027-07-19");
  await page.waitForTimeout(400).then(() => page.screenshot({ path: "test-results/sposta.png" }));
  await page.locator('dialog .redbtn').click();
  await expect.poll(() => date(finto).length).toBe(2);
  expect(date(finto).sort()).toMatchObject([["30", "2027-07-19", { date: "2027-07-17" }], ["31", "2027-07-19", { date: "2027-07-17" }]]);   // con il giorno viaggia anche l'ora di prima: insieme fanno un orario solo
  await page.locator("#annulla").getByRole("button", { name: "Annulla" }).click();
  await expect.poll(() => date(finto).length).toBe(4);
  expect(date(finto).slice(2).every(([, d]) => d === "2027-07-17")).toBe(true);
});

test("l'indirizzo in giapponese si scrive nell'hotel e si mostra al tassista", async ({ page }) => {
  const finto = await apri(page);
  await biglietto(page);
  await page.getByRole("button", { name: "Aggiungi l’indirizzo in giapponese" }).click();
  await expect(page.locator('dialog input[name="locale"]')).toBeFocused();
  await page.locator('dialog input[name="locale"]').fill("大阪府大阪市中央区難波1-1");
  await page.locator('dialog .redbtn').click();
  await expect.poll(() => finto.arrivate.at(-1)?.corpo.locale).toBe("大阪府大阪市中央区難波1-1");
  await biglietto(page);
  await page.getByRole("button", { name: "Mostra al tassista" }).click();
  await expect(page.locator(".taxi b")).toHaveText("大阪府大阪市中央区難波1-1");
  await expect(page.locator(".taxi b")).toHaveAttribute("lang", "ja");
  await page.waitForTimeout(400).then(() => page.screenshot({ path: "test-results/taxi.png" }));
});

test("i numeri d'emergenza si chiamano con un tocco", async ({ page }) => {
  await apri(page);
  await page.locator('.tabs [data-do="more"]').click();
  await page.locator('dialog [data-do="emergenze"]').click();
  await expect(page.locator('dialog a[href="tel:119"]')).toBeVisible();
  await expect(page.locator('dialog a[href="tel:110"]')).toBeVisible();
  await expect(page.locator('dialog a[href="tel:+815038162787"]')).toBeVisible();
  await expect(page.locator('dialog a[href="tel:+819039081006"]')).toBeVisible();
  await page.waitForTimeout(400).then(() => page.screenshot({ path: "test-results/emergenze.png" }));
});

test("nel PDF i codici ci sono solo se li chiedi", async ({ page }) => {
  await apri(page);
  const [senza, con] = await page.evaluate(() => (0, eval)("KIPPU.atlante().then(() => [documento(), documento(new Map(), true)])") as Promise<string[]>);
  expect(senza).not.toContain("PROVA1");
  expect(con).toContain("PROVA1");
  expect(senza).toContain("Stampato il");
});

test("due persone, lo stesso campo: si sceglie quale tenere", async ({ page }) => {
  const finto = await apri(page);
  const corpi: Record<string, unknown>[] = [];
  await page.route("**/api/activities/30", (r) => {
    corpi.push(r.request().postDataJSON());
    return corpi.length === 1 ? r.fulfill({ status: 409, headers: { "x-kippu": "1" }, json: { error: "x", conflitti: { time: "15:00" } } }) : r.fulfill({ headers: { "x-kippu": "1" }, json: { ok: true } });
  });
  await page.evaluate(() => (0, eval)("upsert('activities',{...get('activities','30'),time:'09:00'},'Fatto')"));
  await expect(page.locator("dialog .scelta")).toContainText("15:00");
  await page.waitForTimeout(400).then(() => page.screenshot({ path: "test-results/scelta.png" }));
  await page.getByRole("button", { name: "Mantieni il mio" }).click();
  await expect.poll(() => corpi.length).toBe(2);
  expect([corpi[1].time, corpi[1].prima]).toMatchObject(["09:00", { time: "15:00" }]);
  expect(finto.rete).toBe(true);
});

test("anche sul computer, dove non c'è Altro, si arriva a emergenze, senza rete, calendario e ricordi", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await serverFinto(page);
  await page.goto("/trips/7/panoramica");
  await expect(page.locator('.sidebar [data-do="emergenze"]')).toHaveCount(0);
  await page.locator('.utility [data-do="emergenze"]').click();
  await expect(page.locator('dialog a[href="tel:119"]')).toBeVisible();
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 960, height: 720 });
  await expect(page.getByRole("button", { name: "Emergenze" })).toBeVisible();
  await page.evaluate("settings('viaggio')");
  for (const c of ["pronto", "calendario", "mpstrumento:ricordi"]) await expect(page.locator(`dialog [data-do="${c}"]`)).toBeVisible();
  await page.keyboard.press("Escape");
  // sul telefono sta in Altro: qui sopra non c'è posto
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.utility [data-do="emergenze"]')).toBeHidden();
  await page.evaluate("settings('viaggio')");
  await expect(page.locator('dialog [data-do="calendario"]')).toBeHidden();   // qui è già in Altro: niente doppioni
});

test("le note su più righe restano su più righe", async ({ page }) => {
  const nota = "Arrivo 16:00–22:00\nTel. +81 6 0000 0000\nCancellazione gratuita";
  const finto = await serverFinto(page);
  Object.assign(finto.viaggio.bookings[1], { note: nota });
  await page.goto("/trips/7/prenotazioni");
  await page.locator(".tabs").waitFor();
  await page.evaluate(() => (0, eval)("details(T.books.find((b) => b.type === 'hotel'))"));
  expect(await page.locator("dialog .righe").innerText()).toBe(nota);
  await page.locator('dialog [data-do^="editbook:"]').last().click();
  const campo = page.locator('dialog textarea[name="note"]');
  expect(await campo.inputValue()).toBe(nota);
  // si cambia un'altra cosa: la nota non si tocca
  await page.locator('dialog input[name="code"]').fill("NUOVO1");
  await page.locator("#edit .redbtn").click();
  await expect.poll(() => finto.arrivate.find((a) => a.url.endsWith("/bookings/21"))?.corpo.note).toBe(nota);
});

test("il volo ha il logo della compagnia e il suo numero; se il logo non arriva, il nome", async ({ page }) => {
  const finto = await serverFinto(page);
  let arriva = true;
  const punto = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
  await page.route("https://www.gstatic.com/flights/airline_logos/**", (r) => (arriva ? r.fulfill({ contentType: "image/png", body: punto }) : r.abort()));
  Object.assign(finto.viaggio.bookings[0], { title: "EVA Air", numero: "BR96 + BR132" });
  const apriGiorno = async () => {
    await page.goto("/trips/7/programma");
    await page.locator(".tabs").waitFor();
    await page.evaluate(() => (0, eval)("selectDay('2027-07-15')"));
  };
  await apriGiorno();
  await expect(page.locator(".ev-tagliando img")).toHaveAttribute("src", /\/BR\.png$/);   // due voli della stessa compagnia: un logo
  await expect(page.locator(".ev-volo small", { hasText: "BR96 + BR132" })).toBeVisible();
  arriva = false;
  await apriGiorno();
  await expect(page.locator(".ev-tagliando")).toHaveText("EVA Air");
});
