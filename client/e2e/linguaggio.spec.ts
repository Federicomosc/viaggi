import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 320, height: 640 }, reducedMotion: "reduce" });
test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
});

test("Il biglietto apre il file. Se manca si apre la prenotazione", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/panoramica");
  const box = page.locator(".nextdeck");
  await expect(box.getByRole("button", { name: "Apri biglietto" })).toHaveAttribute("data-do", "getfile:20:80");
  await box.locator('[data-do="deck:1"]').click();
  await box.getByRole("button", { name: "Vedi prenotazione" }).click();
  await expect(page.locator("dialog h2")).toContainText("Hotel");
});

test("La conferma dell’hotel si distingue dal biglietto del volo", async ({ page }) => {
  const f = await serverFinto(page);
  f.viaggio.allegati.push({ ...f.viaggio.allegati[0], id: 82, booking_id: 21, nome: "hotel.pdf" });
  await page.goto("/trips/7/panoramica");
  await page.locator('.nextdeck [data-do="deck:1"]').click();
  await expect(page.getByRole("button", { name: "Apri conferma" })).toHaveAttribute("data-do", "getfile:21:82");
});

test("Con più file si può scegliere quale aprire", async ({ page }) => {
  const f = await serverFinto(page);
  f.viaggio.allegati.push({ ...f.viaggio.allegati[0], id: 83, nome: "bagaglio.pdf" });
  await page.goto("/trips/7/panoramica");
  await page.locator(".nextdeck").getByRole("button", { name: "Scegli file" }).click();
  await expect(page.locator("dialog h2")).toHaveText("Quale file vuoi aprire?");
  await expect(page.locator('dialog [data-do^="getfile:20:"]')).toHaveCount(2);
});

test("Avanti porta alla conferma senza mandare la mail a Gemini", async ({ page }) => {
  const f = await serverFinto(page);
  Object.assign(f.viaggio, { stops: [], bookings: [], activities: [] });   // il riquadro grande sta nel viaggio appena creato
  await page.goto("/trips/7/panoramica");
  await expect(page.locator("#titolo-importa")).toHaveText("Hai già prenotato?");
  await page.locator("#incolla").fill("Conferma del volo");
  await page.locator(".lg-campo").getByRole("button", { name: "Avanti" }).click();
  await expect(page.locator('dialog [name="mail"]')).toHaveValue("Conferma del volo");
  await expect(page.locator("dialog")).toContainText("Gemini (Google)");
  await expect(page.locator("dialog").getByRole("button", { name: "Leggi", exact: true })).toBeVisible();
  expect(f.arrivate).toEqual([]);
});
