// La build ordinaria (`npm run build`) con la libreria vera di Firebase: la sessione è inventata e scritta dove Firebase la tiene, la rete non c'è.
// Si lancia nella copia di collaudo, coi valori finti nell'ambiente: npx playwright test --config e2e/ordinaria.config.ts
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

let viaggio = 0, file: number[] = [];
test.beforeEach(async ({ request }) => { ({ viaggio, file } = await (await request.post("/prova", { data: { daCapo: true } })).json()); });
const chi = async (page: Page, uid: string) => page.evaluate(async (u) => {
  const db = await new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("firebaseLocalStorageDb", 1); r.onupgradeneeded = () => r.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const chiave = "firebase:authUser:finta:[DEFAULT]", t = db.transaction("firebaseLocalStorage", "readwrite"), s = t.objectStore("firebaseLocalStorage");
  s.put({ fbase_key: chiave, value: { uid: u, email: `${u}@test.it`, emailVerified: true, isAnonymous: false, providerData: [], apiKey: "finta", appName: "[DEFAULT]", createdAt: "1", lastLoginAt: "1", stsTokenManager: { refreshToken: "finto", accessToken: `${u}|ordinaria`, expirationTime: Date.now() + 86_400_000 } } });
  await new Promise((ok) => { t.oncomplete = ok; });
  db.close();
}, uid);
const copie = (page: Page) => page.evaluate(async () => (await Promise.all((await caches.keys()).filter((k) => k.startsWith("kippu-dati")).map(async (k) => (await (await caches.open(k)).keys()).map((r) => k + new URL(r.url).pathname)))).flat());
async function entra(context: BrowserContext, uid: string) {
  const page = await context.newPage();
  await page.goto(`/trips/${viaggio}/programma`);
  await expect(page.locator(".accesso")).toBeVisible();   // senza sessione, l'indirizzo interno porta all'accesso
  await chi(page, uid);
  await page.goto(`/trips/${viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(() => copie(page), { timeout: 15_000 }).toEqual(expect.arrayContaining(file.map((f) => `kippu-dati-${uid}/api/allegati/${f}`)));
  return page;
}

test("si apre da un indirizzo interno, installa il postino e riparte senza rete", async ({ context, request }) => {
  const page = await entra(context, "ada");
  expect(await page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toContain("/sw.js");
  await request.post("/prova", { data: { giu: true } });
  await page.goto(`/trips/${viaggio}/prenotazioni`);
  await expect(page.locator(".stage")).toContainText("Osaka");
  await expect(page.locator("#offline")).toContainText("Offline");
});

test("due schede: esci da una e l'altra si chiude; poi entra un'altra persona", async ({ context }) => {
  const una = await entra(context, "ada"), due = await context.newPage();
  await due.goto(`/trips/${viaggio}/programma`);
  await expect(due.locator(".stage")).toBeVisible();
  await una.evaluate(() => void (window as unknown as { KIPPU: { esci(): void } }).KIPPU.esci());
  for (const p of [una, due]) await expect(p.locator(".accesso")).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => copie(una)).toEqual([]);
  await due.close();
  await chi(una, "bea");
  await una.goto(`/trips/${viaggio}/programma`);
  await expect(una.locator(".stage")).toBeVisible();
  await expect.poll(async () => (await copie(una)).length).toBeGreaterThan(2);
  expect((await copie(una)).filter((k) => !k.startsWith("kippu-dati-bea/"))).toEqual([]);
});

test("Firebase tarda: intanto si apre la copia; se poi dice che la sessione è finita si torna all'accesso, e riaprendo non si vede più niente", async ({ context }) => {
  await (await entra(context, "ada")).close();
  let parla = () => {};
  const aspetta = new Promise<void>((ok) => { parla = ok; });
  await context.route(/googleapis\.com/, async (r) => { await aspetta; await r.fulfill({ status: 400, json: { error: { code: 400, message: "TOKEN_EXPIRED" } } }); });
  const page = await context.newPage();
  await page.goto(`/trips/${viaggio}/programma`);
  await expect(page.locator(".stage")).toContainText("Osaka");
  parla();
  await expect(page.locator(".accesso")).toBeVisible();
  await page.goto(`/trips/${viaggio}/programma`);
  await expect(page.locator(".accesso")).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.locator(".stage")).toHaveCount(0);
});
