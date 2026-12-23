// Gli scenari B, C ed E della revisione di qualità, contando le azioni: un tocco, un campo compilato o una scelta = 1.
// A e D stanno in finale.spec.ts, F e G in server/src/dispositivi.dbtest.ts
import { expect, test, type Page } from "@playwright/test";
import { serverFinto } from "./finto.ts";

const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
function conta(page: Page) {
  let n = 0;
  return {
    tocca: async (sel: string) => { n++; await page.locator(sel).filter({ visible: true }).first().click(); },
    scrivi: async (sel: string, v: string) => { n++; const c = page.locator(sel); if ((await c.evaluate((e) => e.tagName)) === "SELECT") await c.selectOption(v); else await c.fill(v); },
    get azioni() { return n; },
    basta(id: string, massimo: number) { test.info().annotations.push({ type: "azioni", description: `${id}: ${n} (obiettivo ${massimo})` }); console.log(`AZIONI ${id}: ${n} (obiettivo ${massimo})`); expect(n).toBeLessThanOrEqual(massimo); },
  };
}
async function apri(page: Page, ora: string, cambia: (f: Awaited<ReturnType<typeof serverFinto>>) => void = () => {}) {
  const f = await serverFinto(page);
  cambia(f);
  await page.clock.install({ time: new Date(ora) });
  await page.goto("/trips/7/panoramica");
  await page.locator(".stage").waitFor();
  return f;
}
const treno = { id: 22, type: "treno", title: "Haruka 12", date: "2027-07-18", end_date: "2027-07-18", depart_time: "08:05", arrive_time: "08:39", code: "T1", origin: null, origin_city: "Shin-Osaka", destination: null, destination_city: "Kyoto", prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" };
const titolo = { booking_id: 22, tipo: "application/pdf", dimensione: 18, creato_da: "io", categoria: null, titolare: null, privato: false, id: 90, nome: "treno.pdf" };
test.use({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome" });

test("B: Nara in giornata, poi un giorno dopo", async ({ page }) => {
  const f = await apri(page, "2027-07-10T09:00:00+02:00"), io = conta(page);
  await io.tocca('[data-do="newstop"]');
  await io.scrivi("dialog [name=city]", "Nara");
  await io.scrivi("dialog [name=start]", "2027-07-18");
  await io.tocca("dialog .ingiornata");
  await io.tocca("dialog .redbtn");
  await expect(page.locator("dialog")).toBeHidden();
  await js(page, "go('home')");
  await io.tocca('[data-do^="city:"]:has-text("Nara")');
  await io.tocca('dialog [data-do^="stop:"], dialog [data-do^="editstop"]');
  await io.scrivi("dialog [name=start]", "2027-07-19");
  await io.tocca("dialog .redbtn");
  await expect(page.locator("dialog")).toBeHidden();
  expect(await js(page, "(s=>[s.start,s.end].join())(T.stops.find(s=>s.city==='Nara'))")).toBe("2027-07-19,2027-07-19");
  expect(f.arrivate.some((a) => a.corpo.city === "Nara")).toBe(true);
  io.basta("B città", 9);
});

test("B, E: una visita passa a un altro giorno, dalla Home", async ({ page }) => {
  await apri(page, "2027-07-17T09:00:00+09:00");
  const io = conta(page);
  await io.tocca(".og-cosa");
  if (!(await page.locator('[data-do="spostavisita:30"]').isVisible())) await io.tocca('[data-do="apri:30"], [data-do^="event"][data-do*="30"]');
  await io.tocca('[data-do="spostavisita:30"]');
  await io.tocca('[data-do="spostain:30:2027-07-19"]');
  expect(await js(page, "get('activities','30').date+get('activities','30').time")).toBe("2027-07-1910:00");
  io.basta("E visita", 5);
});

for (const larga of [390, 360])
  test(`C: in stazione alle 07:50, a ${larga} px`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: 800 });
    await apri(page, "2027-07-18T07:50:00+09:00", (f) => { f.viaggio.bookings.push(treno as never); f.viaggio.allegati.push(titolo as never); });
    // senza toccare niente: che treno, da dove, fra quanto. Tutto nella prima schermata
    const oggi = page.locator(".og-cosa");
    await expect(oggi).toContainText("Tra 15 min");
    await expect(oggi).toContainText("08:05");
    expect((await oggi.boundingBox())!.y + (await oggi.boundingBox())!.height).toBeLessThan(800);
    // un tocco: il titolo, e il percorso
    const file = page.locator('[data-do^="getfile:22"]').filter({ visible: true }).first(), box = (await file.boundingBox())!;
    expect(box.y + box.height).toBeLessThan(800);
    await expect(page.locator(".og-fai a").first()).toHaveAttribute("href", /maps\/dir\/.*Shin-Osaka/);
    console.log("AZIONI C: 0 per il treno, 1 per il titolo, 1 per il percorso");
    // dopo l'arrivo non c'è più
    await page.clock.runFor(50 * 60_000);
    await expect(page.locator(".og-cosa")).not.toContainText("Haruka");
  });

test("E: treno saltato, due visite insieme a un altro giorno; gli acquisti restano fermi", async ({ page }) => {
  await apri(page, "2027-07-17T08:00:00+09:00", (f) => { f.viaggio.bookings.push({ ...treno, date: "2027-07-17", end_date: "2027-07-17" } as never); });
  const io = conta(page), prima = await js(page, "JSON.stringify(T.books.map(b=>[b.id,b.date]))");
  await io.tocca(".og-giorno");
  await io.tocca('[data-do="spostagiorno"]');
  await io.scrivi("dialog [name=a]", "2027-07-19");
  await io.tocca('dialog label:has-text("Sposto queste attività")');
  await expect(page.locator("#anteprima")).toContainText("avrà 2 attività");
  await io.tocca("dialog .redbtn");
  expect(await js(page, "T.activities.map(a=>a.date).join()")).toBe("2027-07-19,2027-07-19");
  expect(await js(page, "JSON.stringify(T.books.map(b=>[b.id,b.date]))")).toBe(prima);
  await page.locator("#annulla .recover").click();
  expect(await js(page, "T.activities.map(a=>a.date).join()")).toBe("2027-07-17,2027-07-17");
  io.basta("E treno e due visite", 14);
});

test("quanti giorni mancano è lo stesso numero in Home, in Valigia e nell'elenco, anche la sera tardi e senza un volo d'andata", async ({ page }) => {
  const f = await serverFinto(page), b = f.viaggio.bookings;
  f.viaggio.bookings = [{ ...b.find((x) => x.type === "hotel")!, id: 30, type: "treno", title: "Shinkansen", date: "2027-07-18", end_date: "2027-07-18", depart_time: "10:00", arrive_time: "10:30", origin_city: "Osaka", destination_city: "Kyoto", zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" }] as never;
  await page.clock.install({ time: new Date("2027-07-05T23:30:00+02:00") });   // in Giappone è già il 6
  await page.goto("/trips/7/panoramica");
  await expect(page.locator(".bagtag").first()).toHaveText(/Tra 10 giorni/i);
  await page.goto("/trips/7/valigia");
  await expect(page.locator(".vl-testo p")).toHaveText("Si parte tra 10 giorni");
  await page.evaluate(() => (0, eval)("go('trips')"));
  await expect(page.locator(".pr-conto > b")).toHaveText("10");
  await expect(page.locator(".prossimo .bagtag")).toHaveText(/Tra 10 giorni/i);
});
