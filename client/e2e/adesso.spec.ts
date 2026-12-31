// Che cosa si vede per primo: le prime cose da sistemare in fondo alla Home, i giorni in Programma, un bottone solo per aggiungere
import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
const altro = (id: number, title: string, ora: string, prenotato: boolean) => ({ id, type: "altro", title, date: "2027-07-17", end_date: "2027-07-17", depart_time: ora, prenotato, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" }) as never;

test("In Home le cose da sistemare chiudono la pagina, tre alla volta", async ({ page }) => {
  const f = await serverFinto(page);
  for (const i of [1, 2, 3, 4]) f.viaggio.bookings.push(altro(40 + i, "Ingresso " + i, "", false));
  await page.goto("/trips/7/panoramica");
  await expect(page.locator(".travelstuff + .homeTasks:last-child .task")).toHaveCount(3);
  await expect(page.locator(".homeTasks .task").first()).toContainText("Ingresso 1");
  await page.locator('.homeTasks [data-do="tasks"]').click();
  await expect(page.locator("dialog[open] .task").nth(3)).toBeVisible();
});

test("Programma parte dai sette giorni e ricorda il mese se lo scegli", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/programma");
  const settimane = page.locator(".fieldCalendar .railweek:not(.letterdays)");
  await expect(settimane).toHaveCount(1);
  expect((await page.locator(".datehead").boundingBox())!.y).toBeLessThan(330);
  await page.locator('[data-do="calendar:month"]').click();
  await page.reload();
  await expect.poll(() => settimane.count()).toBeGreaterThan(3);
});

test("Un'attività e il suo biglietto alla stessa ora sono una riga sola; gli altri restano a parte", async ({ page }) => {
  const f = await serverFinto(page);
  f.viaggio.bookings.push(altro(41, "Castello di Osaka (torre)", "10:00", false), altro(42, "Dotonbori in barca", "10:00", false));
  await page.goto("/trips/7/programma");
  await page.locator(".stage").waitFor();
  await page.evaluate(() => (0, eval)("selectDay('2027-07-17')"));
  const riga = page.locator(".event", { hasText: "Castello di Osaka" });
  await expect(riga).toHaveCount(1);
  await expect(riga.locator(".needs")).toHaveText("Da prenotare");
  await expect(page.locator(".ev-foglio")).toContainText("Dotonbori in barca");   // Dotonbori in programma è alle 18:30: non è la stessa cosa
  await riga.locator(".eventrow").click();
  await page.locator('.eventtools [data-do="ticket:41"]').click();
  await expect(page.locator("dialog[open]")).toContainText("Castello di Osaka (torre)");
});

test("Due numeri di volo sono uno scalo, uno solo è diretto", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/prenotazioni");
  await page.locator(".stage").waitFor();
  const dice = (name: string, number = "", via = "") => page.evaluate((b) => (0, eval)(`soste(${JSON.stringify(b)})`), { name, number, via });
  expect(await dice("BR96 + BR132")).toBe("1 scalo");
  expect(await dice("EVA Air", "BR 96 / BR 132 / BR 7")).toBe("2 scali");
  expect(await dice("EVA Air", "BR96")).toBe("Diretto");
  expect(await dice("BR96", "BR96")).toBe("Diretto");
  expect(await dice("BR96 + BR132", "", "Taipei")).toBe("Via Taipei");
});

test("Biglietti ha una lente e un bottone per aggiungere", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/prenotazioni");
  await expect(page.locator(".walletTitle")).toBeVisible();
  await expect(page.locator('.stage :is([data-do="add"],[data-do="newbook"])').filter({ visible: true })).toHaveCount(1);
  await page.locator('.tabs [data-do="go:home"]').click();
  await expect(page.locator('.utility [data-do="add"]')).toBeVisible();
});
