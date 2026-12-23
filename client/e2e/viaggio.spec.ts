// Kippu mentre sei in viaggio: l'orologio è finto, il telefono sta in Giappone
import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

const treno = {
  id: 22, type: "treno", title: "Shinkansen", date: "2027-07-18", end_date: "2027-07-18", depart_time: "10:00", arrive_time: "12:30", code: "TRENO9", origin_city: "Osaka", destination_city: "Kyoto",
  posto: "Carrozza 7", prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo",
};
test.use({ viewport: { width: 390, height: 844 }, timezoneId: "Asia/Tokyo" });

const alle = async (page: import("@playwright/test").Page, ora: string) => {
  const finto = await serverFinto(page);
  (finto.viaggio.bookings as object[]).push(treno);
  await page.clock.setFixedTime(new Date(`2027-07-18T${ora}:00+09:00`));
  await page.goto("/trips/7/panoramica");
  return finto;
};

test("prima di partire le indicazioni portano alla stazione di partenza", async ({ page }) => {
  await alle(page, "09:00");
  await expect(page.locator(".nextdeck")).toContainText("In arrivo");
  await page.locator('[data-do="deck:1"]').click();   // prima c'è il check-out dell'hotel
  await page.locator('.nextdeck [data-do="ticket:22"]').first().click();
  expect(decodeURIComponent((await page.locator("dialog .actions a").first().getAttribute("href"))!)).toContain("Stazione Osaka");
  await expect(page.locator("dialog .actions a")).toHaveCount(2);   // prima la partenza, poi l'arrivo da guardare
});

test("il treno partito resta in cima fino all'arrivo, poi se ne va", async ({ page }) => {
  await alle(page, "11:00");
  await expect(page.locator(".nextdeck")).toContainText("In corso");
  await expect(page.locator(".nextdeck")).toContainText("TRENO9");
  await page.locator('.nextdeck [data-do="ticket:22"]').first().click();
  expect(decodeURIComponent((await page.locator("dialog .actions a").getAttribute("href"))!)).toContain("Stazione Kyoto");
  await page.clock.setFixedTime(new Date("2027-07-18T12:31:00+09:00"));
  await page.reload();
  await expect(page.locator(".nextdeck")).not.toContainText("TRENO9");
});

test("la riga Oggi conta anche le prenotazioni e sta sopra la copertina", async ({ page }) => {
  await alle(page, "09:00");
  await expect(page.locator(".today")).toContainText("10:00");
  const su = async (s: string) => (await page.locator(s).first().boundingBox())!.y;
  expect(await su(".today")).toBeLessThan(await su(".nextdeck"));
  expect(await su(".nextdeck")).toBeLessThan(await su(".poster"));
});

test("nel Programma la prima cosa di oggi si vede senza scorrere", async ({ page }) => {
  await alle(page, "09:00");
  await page.locator('.tabs [data-do="go:plan"]').click();
  const riga = (await page.locator(".dayAgenda .event").first().boundingBox())!, barra = (await page.locator(".tabs").boundingBox())!;
  expect(riga.y + 40).toBeLessThan(barra.y);
});

test("Salva, nella guida di una città, salva il posto", async ({ page }) => {
  const finto = await alle(page, "09:00");
  await page.locator('[data-do="city:0"]').first().click();
  await page.locator('dialog [data-do^="salvatappa"]').click();
  await expect(page.locator('dialog [data-do^="salvatappa"]')).toContainText("Salvato");
  await expect.poll(() => finto.arrivate.some((a) => a.corpo.tipo === "preferito")).toBe(true);
});
