// La Mappa 2.0: fotografie, galleria, pannello del computer, tutto schermo, giornata di prova. I gesti del telefono sono in mappa.spec.ts
import { fromGeojsonVt } from "@maplibre/vt-pbf";
import { expect, test, type Page } from "@playwright/test";
import { cartinaFinta, serverFinto, viaggioPieno } from "./finto.ts";

const errori: string[] = [];
test.beforeEach(({ page }) => { errori.length = 0; page.on("pageerror", (e) => errori.push(e.message)); });
test.afterEach(() => expect(errori).toEqual([]));

const js = <T = unknown>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<T>;
type Finto = Awaited<ReturnType<typeof serverFinto>>;
async function apri(page: Page, { cambia, ora = "2027-06-01T09:00:00+02:00", vista = "viaggio", foto = true }: { cambia?: (f: Finto) => void; ora?: string; vista?: string; foto?: boolean } = {}) {
  const f = await serverFinto(page);
  f.foto = foto;
  cambia?.(f);
  await page.clock.setFixedTime(new Date(ora));
  await page.goto("/trips/7/mappa");
  await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
  await js(page, `mpVista('${vista}')`);
  await page.waitForTimeout(700);
  return f;
}
const idAttivita = (n: string) => `[...mpLuoghi().values()].find(l=>l.nome==='${n}').id`;
const TELEFONO = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, MAC = { viewport: { width: 1440, height: 900 } };

test.describe("telefono", () => {
  test.use(TELEFONO);

  test("le città e le attività si riconoscono dalla foto, e quando arriva non si sposta niente", async ({ page }) => {
    const f = await serverFinto(page);
    f.foto = true;
    let lascia = () => {};
    const aspetta = new Promise<void>((r) => (lascia = r));
    await page.route((u) => u.pathname === "/api/foto", async (r) => { await aspetta; await r.fallback(); });
    await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
    await page.goto("/trips/7/mappa");
    await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
    await js(page, "mpVista('giorno')"); await page.waitForTimeout(500);
    const misure = () => js<number[]>(page, "[...document.querySelectorAll('.mp-corpo .mp-riga')].map(r=>Math.round(r.getBoundingClientRect().top))");
    const prima = await misure();
    expect(await page.locator(".mp-corpo .mp-f img").count()).toBe(0);
    await expect(page.locator(".mp-corpo .mp-nodo").first()).toBeVisible();   // intanto la riga c'è già
    lascia();
    await expect(page.locator(".mp-corpo .mp-f img").first()).toBeVisible();
    expect(await misure()).toEqual(prima);
  });

  test("senza una foto sicura resta l'icona", async ({ page }) => {
    await apri(page, { foto: false });
    await expect(page.locator(".mp-corpo .mp-f .photo").first()).toBeVisible();   // Osaka è già nell'app
    expect(await page.locator(".mp-f img").count()).toBe(0);
    await js(page, "document.querySelector('.mp-f .photo').closest('.mp-f').outerHTML=mpPosto({id:'x',tipo:'citta',nome:'Sapporo'})");
    await expect(page.locator(".mp-corpo .mp-f svg").first()).toBeVisible();   // le altre hanno l'icona
  });

  test("una foto rotta torna icona; con «Mai» non se ne chiede nessuna", async ({ page: g }) => {
    const chieste: string[] = [];
    g.on("request", (r) => { if (r.url().includes("/api/foto")) chieste.push(r.url()); });
    await g.route(/icona-512/, (r) => r.abort());
    await apri(g);
    await g.waitForTimeout(500);
    expect(await g.locator(".mp-corpo .mp-f img").count()).toBe(0);
    await expect(g.locator(".mp-corpo .mp-f .photo").first()).toBeVisible();
    expect(chieste.length).toBeGreaterThan(0);
    await js(g, "mpPreferisci({foto:'mai'})"); await g.reload();
    await expect.poll(() => js(g, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
    chieste.length = 0;
    await js(g, "mpVista('giorno')"); await g.waitForTimeout(500);
    expect(chieste).toEqual([]);
  });

  test("la scheda di un luogo: foto con autore e licenza, galleria che si sfoglia e si chiude con Esc", async ({ page }) => {
    await apri(page, { vista: "giorno", ora: "2027-07-17T09:00:00+09:00" });
    await js(page, `mpScegli(${idAttivita("Castello di Osaka")})`);
    await expect(page.locator(".mp-cima img")).toBeVisible();
    await expect(page.locator(".mp-credito")).toContainText(/Ada Prova.*CC BY-SA 4\.0/);
    await page.locator(".mp-apri-foto[data-do^=mpgalleria]").click();
    const galleria = page.locator(".mp-galleria");
    await expect(galleria).toBeVisible();
    await expect(galleria).toContainText(/1 di \d/);
    await expect(page.locator(".mp-galleria [data-do=mpgalchiudi]")).toBeFocused();
    await page.locator(".mp-gal-fila").focus(); await page.keyboard.press("End");
    await expect(galleria).toContainText(/(\d) di \1/);
    await expect(page.locator("[data-do=mpgalusa]")).toBeVisible();   // la prima è già quella scelta, le altre si possono scegliere
    await page.keyboard.press("Escape");
    await expect(galleria).toHaveCount(0);
    await expect(page.locator(".mp-testa h2, .mp-corpo h2").first()).toHaveText("Castello di Osaka");   // la scheda è ancora lì
    await expect(page.locator(".mp-apri-foto")).toBeFocused();
  });

  test("una foto si toglie, si rimette e si cambia: lo sanno tutti quelli del viaggio", async ({ page }) => {
    const f = await apri(page, { vista: "giorno", ora: "2027-07-17T09:00:00+09:00" });
    await js(page, `mpScegli(${idAttivita("Castello di Osaka")})`);
    await expect(page.locator(".mp-cima img")).toBeVisible();
    await page.locator(".mp-tondi [data-do^='mpaltro']").click();
    await page.locator("dialog").getByText("Togli la foto").click();
    await expect(page.locator(".mp-cima img")).toHaveCount(0);
    await expect(page.locator(".mp-metti")).toBeVisible();
    await expect.poll(() => f.arrivate.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Annulla" }).click();
    await expect(page.locator(".mp-cima img")).toBeVisible();
  });

  test("Esplora: ogni proposta dice perché, una sezione si apre da sola, e se il servizio tace si può riprovare", async ({ page }) => {
    let risponde = false;
    await serverFinto(page);
    await page.route((u) => u.hostname === "localhost" && u.pathname === "/api/mappa/posti", (r) => {
      if (!risponde) return r.fulfill({ status: 503, headers: { "x-kippu": "1" }, json: { error: "Prova" } });
      const u = new URL(r.request().url()), la = Number(u.searchParams.get("lat")), lo = Number(u.searchParams.get("lng"));
      return r.fulfill({ headers: { "x-kippu": "1" }, json: { fonte: "overpass", campi: {}, posti: Array.from({ length: 16 }, (_, i) => ({ id: `N${i + 1}`, nome: `Tempio prova ${i + 1}`, xy: [la + i / 900, lo + i / 900], tipo: "Tempio" })) } });
    });
    await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
    await page.goto("/trips/7/mappa");
    await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
    await js(page, "mpVista('esplora')");
    const ancora = page.locator("[data-do=mpsuggerisci]");
    await expect(ancora).toBeVisible();
    risponde = true;
    await ancora.click();
    await expect(page.locator(".mp-schedina[data-do]").first()).toBeVisible();
    for (const t of await page.locator(".mp-schedina[data-do] small").allInnerTexts()) expect(t.trim()).not.toBe("");
    const altra = page.locator("[data-do^='mpsezione:']").first();
    await altra.click();
    await expect(page.locator(".mp-capo.scelta")).toBeVisible();
    expect(await page.locator(".mp-corpo .mp-riga").count()).toBeGreaterThanOrEqual(3);
  });

  test("due orari che si accavallano: dalla scheda si arriva a sistemarli", async ({ page }) => {
    await apri(page, { vista: "giorno", ora: "2027-07-17T09:00:00+09:00", cambia: (f) => { Object.assign(f.viaggio.activities[0], { end_time: "12:00", booked: true }); f.viaggio.activities.push({ ...f.viaggio.activities[0], id: 32, title: "Mercato di prova", time: "11:00", end_time: "12:30", lat: 34.665, lng: 135.506 }); } });
    await js(page, "mpScegli(mpGiornata(mp.giorno).voci.find(v=>mpStati(mp.giorno).conflitto.has(v.id)).luogo.id)");
    await page.locator("[data-do=mpsegnali]").click();
    await expect(page.locator(".mp-segnale").first()).toBeVisible();
  });

});

test.describe("computer", () => {
  test.use(MAC);
  const largo = (page: Page, sel: string) => page.locator(sel).evaluate((e) => Math.round(e.getBoundingClientRect().width));

  test("il pannello si allarga, si nasconde e torna; la misura resta anche riaprendo", async ({ page }) => {
    await apri(page);
    const prima = await largo(page, ".mp-pannello"), mappa = await largo(page, "#geo");
    const b = (await page.locator(".mp-bordo").boundingBox())!;
    await page.mouse.move(b.x + 6, b.y + 300); await page.mouse.down(); await page.mouse.move(b.x + 96, b.y + 300, { steps: 5 }); await page.mouse.up();
    await page.waitForTimeout(400);
    expect(Math.abs((await largo(page, ".mp-pannello")) - prima - 90)).toBeLessThan(4);
    await page.locator(".mp-bordo").focus(); await page.keyboard.press("ArrowLeft"); await page.waitForTimeout(300);
    const scelta = await largo(page, ".mp-pannello");
    expect(scelta).toBeLessThan(prima + 90);
    await page.reload(); await expect(page.locator(".mp-corpo .mp-riga").first()).toBeVisible();
    expect(await largo(page, ".mp-pannello")).toBe(scelta);
    await page.locator(".mp-linguetta").click(); await page.waitForTimeout(500);
    expect(await largo(page, "#geo")).toBeGreaterThan(mappa + 250);
    await expect(page.locator(".mp-pannello")).toBeHidden();
    await page.locator(".mp-linguetta").click(); await page.waitForTimeout(500);
    await expect(page.locator(".mp-pannello")).toBeVisible();
  });

  test("«Espandi la mappa» prende tutta la finestra, Esc torna com'era", async ({ page }) => {
    await apri(page);
    const prima = await largo(page, "#geo");
    await page.locator(".mp-espandi").click(); await page.waitForTimeout(500);
    expect(await largo(page, "#geo")).toBeGreaterThan(1430);
    // Un luogo scelto si legge lo stesso: la scheda si appoggia sopra la cartina
    await js(page, "mpScegli('s10')"); await page.waitForTimeout(500);
    await expect(page.locator(".mp-testa h2, .mp-pannello h2").first()).toHaveAccessibleName("Il percorso: Osaka");
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    expect(await largo(page, "#geo")).toBe(prima);
  });

  test("il menu a sinistra si stringe, resta stretto, e i pulsanti hanno ancora un nome", async ({ page }) => {
    await apri(page);
    await page.locator(".stringi").click();
    expect(await largo(page, ".sidebar")).toBeLessThan(90);
    await page.reload();
    await expect(page.locator(".sidebar")).toBeVisible();
    expect(await largo(page, ".sidebar")).toBeLessThan(90);
    for (const b of await page.locator(".sidebar button:visible").all()) expect((await b.getAttribute("aria-label")) || (await b.innerText()), await b.innerHTML()).toBeTruthy();
    await page.getByRole("button", { name: "Allarga il menu" }).click();
    expect(await largo(page, ".sidebar")).toBeGreaterThan(200);
  });

  test("Esplora mostra subito almeno tre posti, senza scorrere", async ({ page }) => {
    await apri(page, { vista: "esplora" });
    await page.locator(".mp-giorni").getByRole("button", { name: "Mangiare" }).click();
    await page.waitForTimeout(1200);
    const fondo = (await page.locator(".mp-pannello").boundingBox())!, righe = await page.locator(".mp-corpo [data-do^='mpscegli']").evaluateAll((l) => l.map((e) => e.getBoundingClientRect().bottom));
    expect(righe.filter((y) => y <= fondo.y + fondo.height).length).toBeGreaterThanOrEqual(3);
  });

  test("le idee: da organizzare e nel programma, a griglia, in elenco e sulla cartina", async ({ page }) => {
    await apri(page, { vista: "idee" });
    await expect(page.locator(".mp-schedina.griglia")).toHaveCount(2);
    await page.getByRole("button", { name: "Elenco" }).click();
    await expect(page.locator(".mp-corpo .mp-riga")).toHaveCount(2);
    await page.locator("[data-do='mpideequali:dentro']").click();
    await expect(page.locator(".mp-corpo .mp-riga")).toHaveCount(0);
    await page.reload(); await expect(page.locator(".mp-corpo")).toBeAttached({ timeout: 15_000 });
    await js(page, "mpVista('idee')");
    await expect(page.getByRole("button", { name: "Elenco" })).toHaveAttribute("aria-pressed", "true");
  });

  test("con più di mille luoghi le foto sulla cartina restano poche", async ({ page }) => {
    await apri(page, { cambia: (f) => { Object.assign(f.viaggio, viaggioPieno(45, 60, 1200)); }, vista: "giorno" });
    await page.waitForTimeout(1500);
    const n = await page.locator(".mp-segno .mp-f img").count(), segni = await page.locator(".mp-segno").count();
    expect(n).toBeLessThanOrEqual(12);
    expect(segni).toBeGreaterThan(0);
  });
});

test("i suggerimenti in ritardo non fermano la ricerca di una categoria", async ({ page }) => {
  const f = await serverFinto(page);
  let quante = 0;
  await page.route((u) => u.hostname === "localhost" && u.pathname === "/api/mappa/posti", async (r) => { if (!quante++) await new Promise((ok) => setTimeout(ok, 1500)); else await new Promise((ok) => setTimeout(ok, 2500)); await r.fallback(); });
  expect(f.rete).toBe(true);
  await page.clock.setFixedTime(new Date("2027-07-17T09:00:00+09:00"));
  await page.goto("/trips/7/mappa");
  await expect.poll(() => js(page, "typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()"), { timeout: 15_000 }).toBe(true);
  await js(page, "mpVista('esplora');mpEsplora('natura')");
  await expect(page.locator(".mp-corpo")).toContainText("Posto natura", { timeout: 10_000 });
  await expect(page.locator(".mp-testa")).not.toContainText("Cerco");
});

test("toccare il pannello durante il volo non ferma la cartina a metà", async ({ page }) => {
  await apri(page, { vista: "idee" });
  await js(page, "mpMappa.jumpTo({zoom:5});mpScegli('i71');mpAltezza(2)");
  await expect.poll(() => js(page, "mpMappa.getZoom()"), { timeout: 4000 }).toBeGreaterThan(13);
});

test("scegliere un posto che si vede, mentre la cartina va altrove, porta a quel posto", async ({ page }) => {
  await apri(page, { vista: "idee" });
  await js(page, "mpMappa.jumpTo({center:lngLat(mpLuogo('i71').xy),zoom:13});mpInquadra([[33.6,135.1],[35.7,139.8]],{ms:600});mpScegli('i71')");
  await page.waitForTimeout(900);
  expect(await js(page, "mpMappa.getZoom()")).toBeGreaterThan(12.9);
});

test("foto: si richiede solo chi non si sa ancora, chi non ce l'ha non si richiede più", async ({ page }) => {
  const giri: string[][] = [];
  const risponde = () => page.route((u) => u.pathname === "/api/foto", async (r) => {
    const nomi = (r.request().postDataJSON() as { luoghi: { nome: string }[] }).luoghi.map((l) => l.nome);
    giri.push(nomi);
    await r.fulfill({ headers: { "x-kippu": "1" }, json: { luoghi: nomi.map(() => null), ...(giri.length === 1 && nomi.length > 1 && { dopo: [1] }) } });
  });
  await apri(page, { cambia: () => void risponde() });
  await page.waitForTimeout(1200);
  const conta = new Map<string, number>();
  for (const n of giri.flat()) conta.set(n, (conta.get(n) ?? 0) + 1);
  expect(conta.get(giri[0][1])).toBe(2);
  expect(conta.get(giri[0][0])).toBe(1);
});

test("mille posti nell'elenco: si chiedono solo le foto di quelli che si vedono", async ({ page }) => {
  let chieste = 0;
  page.on("request", (r) => { if (new URL(r.url()).pathname === "/api/foto") chieste += (r.postDataJSON() as { luoghi: unknown[] }).luoghi.length; });
  await apri(page, { vista: "idee", cambia: (f) => { f.viaggio.idee = Array.from({ length: 1000 }, (_, i) => ({ ...f.viaggio.idee[0], id: 5000 + i, nome: `Idea ${i}`, lat: 34.6 + (i % 40) / 400, lng: 135.4 + (i % 25) / 200, foto: null, wiki: null })) as never; } });
  await page.waitForTimeout(1500);
  expect(chieste).toBeGreaterThan(0);
  expect(chieste).toBeLessThan(80);
});

test("una foto non arrivata si riprova quando torna la rete", async ({ page }) => {
  let rotta = true;
  await page.route(/icona-512/, (r) => (rotta ? r.abort() : r.fallback()));
  await apri(page);
  expect(await page.locator(".mp-corpo .mp-f img").count()).toBe(0);
  rotta = false;
  await page.evaluate(() => dispatchEvent(new Event("online")));
  await expect(page.locator(".mp-corpo .mp-f img").first()).toBeVisible();
});

test("Esplora con la cartina di riserva: spostando la cartina i suggerimenti restano, e si cercano altrove solo toccando il pulsante", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const risponde = () => page.route((u) => u.pathname === "/api/mappa/posti", (r) => {
    const p = new URL(r.request().url()).searchParams, lat = Number(p.get("lat")), lng = Number(p.get("lng"));
    return r.fulfill({ headers: { "x-kippu": "1" }, json: { fonte: "overpass", campi: {}, posti: Array.from({ length: 8 }, (_, i) => ({ id: `n${i}${lat}`, nome: `Tempio ${i}`, xy: [lat + i / 900, lng + i / 900], tipo: "Tempio" })) } });
  });
  await apri(page, { vista: "esplora", cambia: () => void risponde() });
  await expect(page.locator(".mp-corpo .mp-schedina").first()).toBeVisible();
  await page.waitForTimeout(900);
  const prima = await js<string>(page, "mp.sugg.xy.join()");
  await js(page, "mpMappa.panBy([1500,0],{duration:0});mpAggiorna()");
  const dove = () => js<string>(page, "mpMappa.getCenter().toArray().map(n=>n.toFixed(4)).join()");
  const qui = await dove();
  await page.waitForTimeout(1500);
  expect([await js(page, "mp.sugg.xy.join()"), await dove()]).toEqual([prima, qui]);
  await page.locator('[data-do="mpzonaqui"]').click();
  await expect.poll(() => js(page, "mp.sugg&&mp.sugg.xy.join()")).not.toBe(prima);
});

// Piastrelle con dentro venticinque caffè e un museo ciascuna, col nome che dice di quale pezzo sono
function pezzoFinto(url: string) {
  const [z, x, y] = url.match(/(\d+)\/(\d+)\/(\d+)\.pbf/)!.slice(1).map(Number);
  const punti = Array.from({ length: 26 }, (_, i) => (i < 25 ? ["cafe", 400 + (i % 5) * 800, 400 + Math.floor(i / 5) * 800] : ["museum", 1500, 3000]) as [string, number, number]);
  const features = z < 14 ? [] : punti.map(([subclass, a, b], i) => ({ id: ((x % 1000) * 10000 + (y % 100) * 100 + i) * 10 + 1, type: 1, geometry: [[a, b]], tags: { class: subclass, subclass, name: `${subclass} ${x}-${y}-${i}`, rank: i + 1 } }));
  return Buffer.from(fromGeojsonVt({ poi: { features } } as never, { version: 2, extent: 4096 }));
}
for (const [nome, viewport] of [["telefono", { width: 390, height: 844 }], ["computer", { width: 1440, height: 900 }]] as const)
  test(`${nome}: Esplora prende i posti dalla cartina, anche col servizio guasto, e li cambia mentre la sposti`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const prepara = async () => {
      await cartinaFinta(page);
      await page.route((u) => u.pathname === "/api/mappa/posti", (r) => r.fulfill({ status: 503, headers: { "x-kippu": "1" }, json: { error: "Prova" } }));
      await page.route(/openfreemap\.org\/planet\/.*\.pbf$/, (r) => r.fulfill({ body: pezzoFinto(r.request().url()), contentType: "application/x-protobuf" }));
    };
    await apri(page, { vista: "esplora", cambia: () => void prepara() });
    await page.locator('.mp-giorni [data-do="mpesplora:caffe"]').click();
    const righe = page.locator(".mp-corpo .mp-riga b"), nomi = () => righe.allTextContents();
    await expect(righe.first()).toContainText("cafe ");
    await expect(page.locator('.mp-giorni [data-do="mpesplora:caffe"]')).toHaveAttribute("aria-pressed", "true");
    const prima = await nomi();
    expect(prima.every((n) => n.startsWith("cafe "))).toBe(true);
    // Spostando la cartina l'elenco cambia da solo, senza pulsanti
    await js(page, "mpMappa.panBy([1500,0],{duration:0})");
    await expect.poll(async () => (await nomi()).some((n) => prima.includes(n)) || !(await nomi()).length).toBe(false);
    await expect(page.locator('[data-do="mpzonaqui"]')).toHaveCount(0);
    // Un posto disegnato sulla cartina si tocca e apre la sua scheda
    await expect.poll(() => js(page, "mpMappa.queryRenderedFeatures({layers:['mp-posti-punti']}).length")).toBeGreaterThan(0);
    const [x, y, chi] = await js<[number, number, string]>(page, "(()=>{const r=mpMappa.getCanvas().getBoundingClientRect(),l=mpTrovatiVisti().map(p=>({p,q:mpMappa.project(lngLat(p.xy))})).find(({q})=>document.elementFromPoint(r.x+q.x,r.y+q.y)===mpMappa.getCanvas());return [r.x+l.q.x,r.y+l.q.y,l.p.nome]})()");
    await page.mouse.click(x, y);
    await expect(page.locator(".mp-testa h2")).toHaveText(chi);
    await js(page, "mpDeseleziona();mpMappa.jumpTo({zoom:12})");
    await page.locator('[data-do="mpavvicina"]').click();
    await expect.poll(() => js(page, "mpMappa.getZoom()")).toBeGreaterThan(14.9);
    await expect(righe.first()).toContainText("cafe ");
    // Una ricerca partita prima che la cartina fosse pronta passa da sola alla cartina
    await js(page, "mp.cerca.segue=false;mpMappa.panBy([40,0],{duration:0})");
    await expect.poll(() => js(page, "mp.cerca.segue")).toBe(true);
    await expect(righe.first()).toContainText("cafe ");
  });

test("Esplora: i ristoranti con la foto vengono per primi, col tipo di cucina se l'insegna è in giapponese", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const prepara = async () => {
    await cartinaFinta(page);
    await page.route(/imgfp\.hotp\.jp/, (r) => r.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }));
    await page.route((u) => u.pathname === "/api/mappa/posti", (r) => r.fulfill({ status: 503, headers: { "x-kippu": "1" }, json: { error: "Prova" } }));
    await page.route(/openfreemap\.org\/planet\/.*\.pbf$/, (r) => r.fulfill({ body: pezzoFinto(r.request().url()), contentType: "application/x-protobuf" }));
    await page.route((u) => u.pathname === "/api/ristoranti", (r) => {
      const p = new URL(r.request().url()).searchParams;
      return r.fulfill({ headers: { "x-kippu": "1" }, json: { shop: ["だるま商店", "政宗", "力丸"].map((name, i) => ({ name, lat: Number(p.get("lat")) + i / 5000, lng: Number(p.get("lng")), genre: "G001", budget: "2001～3000円", foto: "https://imgfp.hotp.jp/a.jpg", url: "https://www.hotpepper.jp/a" })) } });
    });
  };
  await apri(page, { vista: "esplora", cambia: () => void prepara() });
  await page.locator('.mp-giorni [data-do="mpesplora:caffe"]').click();
  const prima = page.locator(".mp-corpo .mp-riga").first();
  await expect(prima).toContainText("Izakaya");
  await expect(prima).toContainText("だるま商店");
  await expect(prima.locator('.mp-f img[src^="https://imgfp.hotp.jp/"]')).toBeAttached();
  // I posti senza foto stanno sotto un pulsante
  const righe = page.locator(".mp-corpo .mp-riga"), altri = page.locator('[data-do="mpsenzafoto"]');
  await expect(righe).toHaveCount(3);
  await expect(altri).toHaveText(/^Altri \d+ posti senza foto$/);
  await altri.click();
  await expect(altri).toHaveAttribute("aria-expanded", "true");
  expect(await righe.count()).toBeGreaterThan(3);
  await prima.click();
  await expect(page.locator(".mp-pannello")).toContainText("Foto: Hot Pepper");
});

test("le foto di una zona arrivano insieme: per scheda, o per nome solo se la foto è di lì", async ({ page }) => {
  const foto = (n: string) => `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${n}.jpg/330px-${n}.jpg`;
  await apri(page);
  await page.route(/wikidata\.org/, (r) => r.fulfill({ json: { entities: { Q7: { claims: { P18: [{ mainsnak: { datavalue: { value: "Ponte.jpg" } } }] } }, Q8: { claims: {} } } } }));
  await page.route(/commons\.wikimedia\.org/, (r) => {
    if (!r.request().url().includes("generator=search")) return r.fulfill({ json: { query: { pages: [{ title: "File:Ponte.jpg", imageinfo: [{ thumburl: foto("Ponte") }] }] } } });
    return r.fulfill({ json: { query: { pages: [["Sushi vicino al Torrazzo.jpg", 34.67], ["Lontanone.jpg", 34.7], ["Osaka Museum.jpg", 34.67], ["法善寺 di sera.jpg", 34.67]].map(([t, lat], index) => ({ title: `File:${t}`, index, coordinates: [{ lat, lon: 135.5 }], imageinfo: [{ thumburl: foto(`F${index}`) }] })) } } });
  });
  // Trovata per scheda; per nome; troppo lontana; un nome che vale per tutti; un nome giapponese
  const l = [["Ponte", "Q7"], ["Torrazzo", "Q8"], ["Lontanone"], ["Osaka Museum"], ["Tempio", "", "法善寺"]].map(([nome, q, nomeLocale], i) => ({ id: `x${i}`, nome, q, nomeLocale, xy: [34.67, 135.5] }));
  expect(await js(page, `(async()=>{const l=${JSON.stringify(l)};await mpFotoInsieme(l,[34.67,135.5]);return l.map(x=>x.thumb||null)})()`)).toEqual([foto("Ponte"), foto("F0"), null, null, foto("F3")]);
});

for (const [nome, viewport] of [["telefono", { width: 375, height: 812 }], ["computer", { width: 1440, height: 900 }]] as const)
  test(`${nome}: nelle schede si leggono titolo e azioni, e la X resta dentro`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await apri(page, { ora: "2027-07-17T09:00:00+09:00", vista: "viaggio" });
    const tagliati = () => js<string[]>(page, "[...document.querySelectorAll('.mp-pannello :is(h2,.mp-azioni3 .mp-tasto span,.icon,.mp-tondo)')].filter(e=>e.checkVisibility()&&(()=>{const r=e.getBoundingClientRect(),p=document.querySelector('.mp-pannello').getBoundingClientRect();return r.width<20||r.right>p.right+1||!e.matches('.icon,.mp-tondo')&&e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).display!=='inline'})()).map(e=>e.textContent||e.title)");
    await js(page, "void mpFai('mptratta',mpCollegamenti()[0].k)"); await page.waitForTimeout(500);
    await expect(page.locator(".mp-testa h2")).toBeVisible();
    expect(await tagliati()).toEqual([]);
    await js(page, `mpScegli(${idAttivita("Castello di Osaka")})`); await page.waitForTimeout(500);
    expect(await tagliati()).toEqual([]);
  });

test("tornando su Viaggio da un quartiere si rivedono le città numerate", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await apri(page, { vista: "giorno" });
  await js(page, "mpMappa.jumpTo({zoom:14});mpVista('viaggio')");
  await page.waitForTimeout(1300);
  expect(await page.locator(".mp-segno.t-citta").count()).toBeGreaterThan(1);
});

test("se la foto della scheda non arriva non si legge di chi è, ma che manca", async ({ page }) => {
  await page.route(/icona-512/, (r) => r.abort());
  await apri(page, { vista: "giorno" });
  await js(page, `mpScegli(${idAttivita("Castello di Osaka")})`);
  await expect(page.locator(".mp-credito")).toContainText("non è arrivata");
});

test("i posti difficili non fanno aspettare le foto di quelli già noti", async ({ page }) => {
  const risponde = () => page.route((u) => u.pathname === "/api/foto", async (r) => {
    const luoghi = (r.request().postDataJSON() as { luoghi: { nome: string }[] }).luoghi, citta = luoghi.some((l) => l.nome === "Osaka");
    if (citta) return r.fulfill({ headers: { "x-kippu": "1" }, json: { luoghi: luoghi.map(() => null), dopo: luoghi.map((_, i) => i) } });
    return r.fallback();
  });
  await apri(page, { cambia: () => void risponde() });
  await js(page, "mpVista('idee')");
  await expect(page.locator(".mp-corpo .mp-f img").first()).toBeVisible({ timeout: 3000 });
});

test("un treno prenotato sopra a tutta la giornata si vede, una volta sola, e i mezzi non rubano il numero alle tappe", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await apri(page, { vista: "giorno", cambia: (f) => {
    f.viaggio.bookings.push({ id: 23, type: "treno", title: "Osaka – Himeji", date: "2027-07-17", end_date: "2027-07-18", depart_time: "09:11", arrive_time: "09:11", code: "T2", origin_city: "Osaka", destination_city: "Himeji", prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" } as never);
    f.viaggio.activities = [["Castello di Osaka", "10:00", "11:00"], ["Dotonbori", "12:00", "13:00"], ["Umeda", "15:00", "16:00"]].map(([title, time, end_time], i) => ({ ...f.viaggio.activities[0], id: 30 + i, title, time, end_time }));
  } });
  await js(page, "void mpGiornoVai('2027-07-17')"); await page.waitForTimeout(400);
  const pillola = page.locator('.mp-corpo [data-do="mpsegnali"].mp-pillola');
  await expect(pillola).toContainText("1 orario da sistemare");
  expect(await js(page, "mpSegniGiorno('2027-07-17').map(s=>s.testo).filter(Boolean)")).toEqual([1, 2, 3]);
  await pillola.click();
  await expect(page.locator(".mp-segnale").first()).toContainText(/si accavalla con altre 3 cose/);
});

test("un posto con un nome che si legge lo mostra anche se ne ha pure uno giapponese; chi non ce l'ha va in fondo", async ({ page }) => {
  const posto = (id: string, nome: string, n: number, nomeLocale?: string) => ({ id, nome, nomeLocale, tipo: "Tempio", xy: [34.6871 + n / 5000, 135.5261] });
  const risponde = () => page.route((u) => u.pathname === "/api/mappa/posti", (r) => r.fulfill({ headers: { "x-kippu": "1" }, json: { campi: {}, posti: [posto("N1", "友好記念碑", 0), posto("N2", "Friendship Hall", 5, "友好会館"), posto("N3", "Sala Verde", 9)] } }));
  await apri(page, { vista: "esplora", cambia: () => void risponde() });
  await js(page, "void mpFai('mpesplora','natura')");
  await expect(page.locator(".mp-corpo .mp-riga")).toHaveCount(3);
  expect(await page.locator(".mp-corpo .mp-riga b").allTextContents()).toEqual(["Friendship Hall", "Sala Verde", "Tempio"]);
  expect(await js(page, "mpSegni('vicino').filter(s=>s.tipo==='trovato').map(s=>s.nome).sort().join()")).toBe(",Friendship Hall,Sala Verde");
});

test("cambiando vista tante volte gli elementi tolti dalla cartina non restano in memoria", async ({ page }) => {
  await apri(page);
  const c = await page.context().newCDPSession(page);
  const giri = async (n: number) => {
    await js(page, `(async()=>{for(let i=0;i<${n};i++)for(const v of Object.keys(MP_VISTE)){mpVista(v);await new Promise(r=>setTimeout(r,16))}})()`);
    await page.waitForTimeout(400);
    let nodi = Infinity;   // col computer carico la pulizia arriva più tardi: vale il conto più basso
    for (let i = 0; i < 6; i++) { await c.send("HeapProfiler.collectGarbage"); nodi = Math.min(nodi, (await c.send("Memory.getDOMCounters")).nodes); await page.waitForTimeout(200); }
    return nodi;
  };
  const prima = await giri(20);
  expect(await giri(40) - prima).toBeLessThan(60);   // prima ne restavano tre per giro
});

test.describe("Mappa compatta", () => {
  test.use({ ...TELEFONO, viewport: { width: 320, height: 568 } });
  test("le sezioni lasciano libera la ricerca e l’aspetto della mappa si apre anche con una scheda", async ({ page }) => {
    await apri(page);
    expect(await js(page, "$('.mp-viste').getBoundingClientRect().top >= $('.mp-cerca').getBoundingClientRect().bottom")).toBe(true);
    await js(page, "mpScegli('s10')");
    await page.waitForTimeout(1000);
    await page.locator(".mp-aspetto").tap({ trial: true });
    const pin = page.locator(".mp-segno.scelto .mp-bollo").first();
    await expect(pin).toBeVisible();
    expect(await pin.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    })).toBe(true);
  });
  test("anche sul telefono piccolo, toccando una città, i giorni si vedono e si toccano senza scorrere", async ({ page }) => {
    await apri(page);
    await js(page, "mpScegli('s10')"); await page.waitForTimeout(600);
    await page.locator(".mp-gg").first().tap();
    expect(await js(page, "mp.vista==='giorno'&&mp.giorno===T.stops[0].start")).toBe(true);
  });
  test("un orario futuro specifica il giorno e l'ora di riferimento", async ({ page }) => {
    await apri(page);
    expect(await js(page, "mpOrari({orari:'Mo-Su 11:00-14:00'})")).toContain("alle 12");
  });
  test("un percorso cambia quando ci si sposta, si cambia meta o scade il tempo", async ({ page }) => {
    await apri(page);
    expect(await js(page, `(()=>{
      const r={id:'a',da:[35,135],meta:'35,136',mezzo:'Bici',quando:Date.now(),vivo:true};
      const valida=(lat=35,lon=136)=>mpRottaValida(r,{xy:[lat,135],vivo:true},{id:'a',xy:[35,lon]},'Bici');
      const prove=[valida(),valida(35.002),valida(35,137)];
      r.quando-=121000;return [...prove,valida()]
    })()`)).toEqual([true,false,false,false]);
  });
  test("un segnale perso o disattivato non vale come posizione attuale", async ({ page }) => {
    await apri(page);
    expect(await js(page, `(()=>{
      Object.assign(mpIo,{stato:'attiva',xy:[35,135],quando:Date.now()});
      const ok=mpFresca();mpStatoIo('persa');const perso=mpFresca();
      mpSpegniPosizione();return [ok,perso,mpIo.xy,mpIo.rotta]
    })()`)).toEqual([true,false,null,null]);
  });
  test("la miniatura Commons usa la misura richiesta senza parametri di tracciamento", async ({ page }) => {
    await apri(page);
    expect(await js(page, "mpTaglia({url:'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/960px-X.jpg?utm_source=prova'},112)")).toBe("https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/X.jpg/120px-X.jpg");
  });
});

test("toccando una città: la scheda piccola coi suoi giorni, si passa alla città dopo, un giorno si apre, la guida sta in «Tappa»", async ({ page }) => {
  await apri(page);
  await js(page, "mpScegli('s10')");
  await expect(page.locator(".mp-fermata")).toContainText("Osaka");
  await expect(page.locator(".mp-pannello .mp-cima, .mp-corpo .mp-testo")).toHaveCount(0);
  const giorni = page.locator(".mp-gg");
  expect(await giorni.evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.do!.slice(9)))).toEqual(await js(page, "days().filter(d=>d>=T.stops[0].start&&d<=T.stops[0].end)"));
  const barra = await page.locator(".tabs").boundingBox(), primo = (await giorni.first().boundingBox())!;
  if (barra) expect(primo.y + primo.height).toBeLessThanOrEqual(barra.y);
  await page.getByRole("button", { name: "Città successiva" }).click();
  await expect(page.locator(".mp-fermata")).toContainText(await js<string>(page, "T.stops[1].city"));
  await page.getByRole("button", { name: "Città precedente" }).click();
  await page.locator(".mp-vie").getByRole("button", { name: "Tappa" }).click();
  await expect(page.locator("dialog [data-do^='city:']")).toContainText("Guida di");
  await page.locator("dialog [data-do^='editstop:']").click();
  await expect(page.locator("dialog #edit")).toBeVisible();
  await js(page, "close()");
  await giorni.nth(1).click();
  expect(await js(page, "mp.vista==='giorno'&&mp.giorno===plus(T.stops[0].start,1)")).toBe(true);
});

test("nel giorno ogni tappa ha il suo numero sulla cartina, nell'ordine dell'elenco, anche se i posti si toccano", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await apri(page, { vista: "giorno", cambia: (f) => {
    f.viaggio.bookings = [];
    // Quattro posti in 200 metri e uno lontano: la cartina resta larga e i primi quattro si coprirebbero
    f.viaggio.activities = [[34.6687, 135.5013], [34.6692, 135.5018], [34.6697, 135.5009], [34.6683, 135.5022], [34.8394, 134.6939]].map(([lat, lng], i) => ({ ...f.viaggio.activities[0], id: 30 + i, title: `Posto ${i + 1}`, place: "", time: `${10 + i * 2}:00`, end_time: `${11 + i * 2}:00`, lat, lng }));
  } });
  await js(page, "void mpGiornoVai('2027-07-17')");
  const numeri = ["1", "2", "3", "4", "5"];
  await expect.poll(async () => (await page.locator(".mp-segno:not(.via) .mp-bollo>b").allTextContents()).sort()).toEqual(numeri);
  expect(await page.locator(".mp-corpo .g-visita .rowtext>b").allTextContents()).toEqual(numeri.map((n) => "Posto " + n));
  await expect(page.locator(".mp-segno.gruppo")).toHaveCount(0);
  await page.waitForTimeout(700);
  // Nessun numero sotto un altro
  const coperti = await page.evaluate(() => { const c = [...document.querySelectorAll(".mp-segno:not(.via) .mp-bollo")].map((e) => e.getBoundingClientRect()).map((r) => [r.x + r.width / 2, r.y + r.height / 2]); return c.flatMap((a, i) => c.slice(i + 1).filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 28)).length; });
  expect(coperti).toBe(0);
  // I minuti si leggono nell'elenco; sulla cartina solo per la tappa che tocchi
  expect(await js(page, "mpLinee().filter(l=>l.dice).length")).toBe(0);
  await page.locator(".mp-corpo .mp-voce").nth(4).click();
  await expect.poll(() => js(page, "mpLinee().filter(l=>l.dice).length")).toBe(1);
});

test("i pezzi della mappa si chiedono tutti insieme, non uno dopo l'altro", async ({ page }) => {
  const chiesti = new Set<string>(); let quandoArriva = -1;
  await page.route(/\/mappa-[a-z]+-[\w-]+\.js/, async (r) => {
    chiesti.add(r.request().url().match(/mappa-[a-z]+/)![0]);
    if (r.request().url().includes("mappa-base")) { await new Promise((ok) => setTimeout(ok, 900)); if (quandoArriva < 0) quandoArriva = chiesti.size; }
    await r.continue();
  });
  await apri(page);
  expect(quandoArriva).toBe(13);
});

test("la giornata dice ogni cosa una volta sola: la strada è una riga tra due posti, il check-out sta al risveglio e la notte è un riquadro", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await apri(page, { vista: "giorno", cambia: (f) => {
    const [hotel] = f.viaggio.bookings.filter((b) => b.type === "hotel"), a = f.viaggio.activities[0];
    f.viaggio.bookings = [
      { ...hotel, id: 40, title: "Tempio", date: "2027-07-17", end_date: "2027-07-18", depart_time: "15:00", arrive_time: "09:30", prenotato: false, lat: 34.9671, lng: 135.7727 },
      { ...hotel, id: 41, title: "Locanda", date: "2027-07-18", end_date: "2027-07-19", depart_time: "17:00", arrive_time: "10:00", prenotato: false, lat: 34.4550, lng: 136.7252 },
    ] as never;
    f.viaggio.activities = ([["Visita del mattino", "06:30", "08:15", 34.9671, 135.7727], ["In auto a Nara: quasi un’ora", "08:15", "12:30", 34.6851, 135.8048], ["Nara: il parco", "12:30", "15:00", 34.6851, 135.8048], ["In auto a Ise", "15:00", "17:00", 34.4550, 136.7252], ["Cena", "19:00", "21:00", 34.46, 136.73]] as const)
      .map(([title, time, end_time, lat, lng], i) => ({ ...a, id: 30 + i, title, place: "", transfer: null, date: "2027-07-18", time, end_time, lat, lng }));
  } });
  await js(page, "void mpGiornoVai('2027-07-18')");
  const elenco = page.locator(".mp-elenco.giorno");
  await expect(elenco.locator(".mp-strada")).toHaveCount(2);
  await expect(elenco.locator(".mp-strada").first()).toContainText(/In auto a Nara · .*km/);
  await expect(elenco.locator(".mp-voce").first()).toContainText("Tempio · check-out entro le 09:30");
  await expect(elenco.locator(".mp-notte")).toHaveCount(1);
  await expect(elenco.locator(".mp-notte")).toContainText("Locanda");
  await expect(elenco.locator(".mp-notte")).toContainText("Da prenotare");
  expect((await elenco.innerText()).match(/check-out/gi)).toHaveLength(1);
  // Visita, strada, Nara, strada, notte, cena
  await expect(elenco.locator(".mp-voce")).toHaveCount(6);
  await expect(page.locator(".mp-testa")).toContainText(/in auto/);
  // La strada non è un posto: sulla cartina i numeri vanno alla visita, a Nara e alla cena
  expect(await js(page, "mpSegniGiorno('2027-07-18').map(s=>s.testo).filter(Boolean)")).toEqual([1, 2, 3]);
  await elenco.locator(".mp-strada").first().click();
  expect(await js(page, "mp.foglio.tipo")).toBe("percorso");
});
