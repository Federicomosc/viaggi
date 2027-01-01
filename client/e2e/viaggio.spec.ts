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
  await page.locator('.og-cosa[data-do="ticket:22"]').click();   // il treno è in «Oggi», sotto resta l'hotel
  expect(decodeURIComponent((await page.locator("dialog .vie a").first().getAttribute("href"))!)).toContain("Stazione Osaka");
  await expect(page.locator("dialog .vie a")).toHaveCount(2);   // prima la partenza, poi l'arrivo da guardare
});

test("il treno partito resta in cima fino all'arrivo, poi se ne va", async ({ page }) => {
  await alle(page, "11:00");
  await expect(page.locator(".og-cosa")).toContainText("In viaggio");
  await expect(page.locator(".og-codice")).toContainText("TRENO9");   // il codice serve a bordo
  await page.locator('.og-cosa').click();
  expect(decodeURIComponent((await page.locator("dialog .vie a").getAttribute("href"))!)).toContain("Stazione Kyoto");
  await page.clock.setFixedTime(new Date("2027-07-18T12:31:00+09:00"));
  await page.reload();
  await expect(page.locator(".stage")).not.toContainText("TRENO9");
});

test("la riga Oggi conta anche le prenotazioni e comincia nella parte alta dello schermo", async ({ page }) => {
  await alle(page, "09:00");
  await expect(page.locator(".today")).toContainText("10:00");
  const su = async (s: string) => (await page.locator(s).first().boundingBox())!.y;
  expect(await su(".today")).toBeLessThan(await su(".nextdeck"));
  expect(await su(".today")).toBeLessThan(240);
});

test("nel Programma la prima cosa di oggi si vede senza scorrere", async ({ page }) => {
  await alle(page, "09:00");
  await page.locator('.tabs [data-do="go:plan"]').click();
  const riga = (await page.locator(".dayAgenda .event").first().boundingBox())!, barra = (await page.locator(".tabs").boundingBox())!;
  expect(riga.y + 40).toBeLessThan(barra.y);
});

test("Salva, nella guida di una città, salva il posto", async ({ page }) => {
  const finto = await alle(page, "09:00");
  await page.locator('[data-do^="ideatappa:"]').first().click();
  await page.locator('[data-do^="city:"]').first().click();
  await page.locator('dialog [data-do^="salvatappa"]').click();
  await expect(page.locator('dialog [data-do^="salvatappa"]')).toContainText("Salvato");
  await expect.poll(() => finto.arrivate.some((a) => a.corpo.tipo === "preferito")).toBe(true);
});
