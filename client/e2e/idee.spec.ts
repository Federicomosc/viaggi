// «Le tue città»: la foto scelta apre le sue idee, e ogni idea dice in che giorno del viaggio sta meglio
import { expect, test, type Page } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 } });
const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
const box = (page: Page) => page.locator(".cittaIdee"), foto = (page: Page, id: number) => page.locator(`.cityShelf [data-do="ideatappa:${id}"]`);

async function apri(page: Page, prepara: (v: Awaited<ReturnType<typeof serverFinto>>["viaggio"]) => void = () => {}, oggi = "2027-07-01") {
  const finto = await serverFinto(page);
  prepara(finto.viaggio);
  await page.route(/wikipedia|wikivoyage|wikidata|wikimedia/, (r) => r.fulfill({ json: { query: { pages: [] } } }));
  await page.addInitScript(() => {
    const posto = (nome: string, xy: number[] | undefined, tipo = "vedere") => ({ tipo, nome, xy, foto: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", desc: "Inventata", dove: "", prezzo: "" });
    const voci = (k: string, v: object[]) => localStorage.setItem("kippu-guida7:" + k, JSON.stringify({ quando: Date.parse("2027-07-01"), voci: v }));
    voci("Osaka", [posto("Museo finto", [34.6875, 135.5315]), posto("Castello di Osaka", [34.687, 135.526]), posto("Parco lontano", [34.8, 135.6]), posto("Torre finta", [34.669, 135.5012]), posto("Tempio finto", undefined)]);
    voci("Kyoto", [posto("Padiglione finto", [35.04, 135.73]), posto("Bosco finto", [35.017, 135.67]), posto("Via finta", [35, 135.78]), posto("Ponte finto", [35.01, 135.67])]);
    voci("Giappone", [{ ...posto("Osaka", [34.69, 135.5]), tipo: "citta" }, { ...posto("Kyoto", [35.01, 135.77]), tipo: "citta" }]);
  });
  await page.clock.setFixedTime(new Date(`${oggi}T09:00:00+09:00`));
  await page.goto("/trips/7/panoramica");
  return finto;
}

for (const [largo, alto] of [[320, 640], [390, 844], [1440, 900]]) test(`${largo}×${alto}: si sceglie la città dalla foto, e il riquadro sotto è il suo`, async ({ page }) => {
  await page.setViewportSize({ width: largo, height: alto });
  await apri(page);
  await expect(box(page).locator("h3")).toHaveText("Osaka");
  await expect(foto(page, 10)).toHaveAttribute("aria-pressed", "true");
  await foto(page, 11).click();
  await expect(box(page).locator("h3")).toHaveText("Kyoto");
  await expect(foto(page, 11)).toHaveAttribute("aria-pressed", "true");
  await expect(foto(page, 10)).toHaveAttribute("aria-pressed", "false");
  await expect(box(page)).toContainText("Padiglione finto");
  // La punta sta sotto la foto scelta, anche dopo che le foto si sono spostate
  await expect.poll(async () => {
    const f = (await foto(page, 11).boundingBox())!, b = (await box(page).boundingBox())!, x = b.x + parseFloat(await box(page).evaluate((e) => e.style.getPropertyValue("--punta")));
    return x > f.x && x < f.x + f.width;
  }).toBe(true);
  for (const t of await box(page).locator(".ci-tipi button").all()) { const r = (await t.boundingBox())!, b = (await box(page).boundingBox())!; expect(r.x + r.width).toBeLessThanOrEqual(b.x + b.width); expect(await t.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await box(page).getByRole("button", { name: "Apri la guida di Kyoto" }).click();
  await expect(page.locator("dialog[open]")).toContainText("Kyoto");
});

test("l'idea dice vicino a che cosa sta e propone quel giorno; aggiunta, arriva al server e non si ripropone", async ({ page }) => {
  const finto = await apri(page), idea = (nome: string) => box(page).locator(".ci-idea").filter({ hasText: nome });
  await expect(idea("Museo finto")).toContainText("500 m da Castello di Osaka");
  await expect(idea("Torre finta")).toContainText("Accanto a Dotonbori");
  await expect(idea("Parco lontano").getByRole("button")).toHaveText("Aggiungi a ven 16 lug");   // il 17 ci sono già due cose
  await expect(box(page).locator(".ci-idea > b", { hasText: "Castello di Osaka" })).toHaveCount(0);   // è già in programma
  await idea("Museo finto").getByRole("button", { name: "Aggiungi a sab 17 lug: Museo finto" }).click();
  await expect(page.locator('dialog[open] [name="date"]')).toHaveValue("2027-07-17");
  await page.locator("dialog[open] .redbtn").last().click();
  await expect.poll(() => finto.arrivate.find((a) => a.metodo === "POST" && a.url.endsWith("/activities"))?.corpo).toMatchObject({ title: "Museo finto", date: "2027-07-17" });
  await js(page, "nav='home';render()");
  await expect(idea("Torre finta")).toBeVisible();
  await expect(box(page).locator(".ci-idea > b", { hasText: "Museo finto" })).toHaveCount(0);
});

test("mentre Wikipedia tarda si vede che altre idee stanno arrivando; dove la guida non ha niente si aggiunge un posto tuo", async ({ page }) => {
  let parla = () => {};
  const aspetta = new Promise<void>((ok) => { parla = ok; });
  await apri(page);
  await page.addInitScript(() => localStorage.setItem("kippu-guida7:Osaka", JSON.stringify({ quando: Date.parse("2027-07-01"), voci: [{ tipo: "fare", nome: "Giro finto", dove: "", prezzo: "", desc: "" }] })));
  await page.route(/wikipedia/, async (r) => { await aspetta; await r.fulfill({ json: { query: { pages: [] } } }); });
  await page.reload();
  await expect(box(page)).toContainText("Giro finto");
  await expect(box(page).locator(".vuota")).toHaveCount(3);
  parla();
  await expect(box(page).locator(".vuota")).toHaveCount(0);
  await box(page).getByRole("button", { name: "Mangiare" }).click();
  await expect(box(page)).toContainText("La guida non ha ristoranti per Osaka");
  await box(page).getByRole("button", { name: "Aggiungi un posto" }).click();
  await expect(page.locator('dialog[open] [name="place"]')).toHaveValue("Osaka");
});

test("con la tastiera: scelta una categoria, il bottone resta quello scelto", async ({ page }) => {
  await apri(page);
  const mangiare = box(page).getByRole("button", { name: "Mangiare" });
  await mangiare.focus();
  await page.keyboard.press("Enter");
  await expect(mangiare).toHaveAttribute("aria-pressed", "true");
  await expect(mangiare).toBeFocused();
});

test("senza tappe le idee sono delle città consigliate, senza un giorno; a viaggio finito la foto apre la guida", async ({ page }) => {
  await apri(page, (v) => { v.stops = []; v.segni.push({ tipo: "risolto", chiave: "val-meta", valore: "Giappone", uid: null }); });
  await expect(box(page)).toContainText("Quando sarà una tappa, ogni idea avrà il suo giorno.");
  await page.locator('#idee .id-schede [data-do^="ideatappa:"]', { hasText: "Kyoto" }).click();
  await expect(box(page).locator("h3")).toHaveText("Kyoto");
  await expect(box(page).locator(".ci-idea").first().getByRole("button")).toHaveText("Aggiungi");
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await apri(page, () => {}, "2027-08-01");
  await expect(page.locator(".cityShelf h2")).toHaveText("Guide delle città");
  await expect(box(page)).toHaveCount(0);
  await page.locator('.cityShelf [data-do="city:1"]').click();
  await expect(page.locator("dialog[open]")).toContainText("Kyoto");
});

for (const [largo, vista] of [[320, "griglia"], [390, "elenco"], [1440, "griglia"]] as const) test(`${largo}, ${vista}: il cuore porta un'idea nella sezione Preferiti, in cima, e arriva a tutti`, async ({ page }) => {
  await page.setViewportSize({ width: largo, height: 844 });
  const finto = await apri(page);
  await expect(box(page)).toBeVisible();
  const sezioni = page.locator(".mp-corpo .mp-sezione"), preferiti = sezioni.filter({ has: page.getByRole("heading", { name: "Preferiti" }) });
  await js(page, "apriMappa('idee')");
  await js(page, `(mpPreferisci({idee:'${vista}'}),mpAggiorna())`);
  await expect(page.getByRole("button", { name: "Metti tra i preferiti: Fushimi Inari" })).toBeVisible();
  await expect(preferiti).toHaveCount(0);
  await page.getByRole("button", { name: "Metti tra i preferiti: Fushimi Inari" }).click();
  await expect.poll(() => finto.arrivate.find((a) => a.url.endsWith("/segni"))?.corpo).toMatchObject({ chiave: "val-mp-c-i71", valore: "1" });
  await expect(sezioni.first()).toContainText("Preferiti");
  await expect(preferiti).toContainText("Fushimi Inari");
  await expect(page.locator(".mp-corpo").getByText("Fushimi Inari")).toHaveCount(1);   // non anche sotto Kyoto
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const [cuore, foto] = [await preferiti.locator(".mp-tondo").boundingBox(), await preferiti.locator(".mp-carta, .mp-conCuore").boundingBox()];
  expect(cuore!.x + cuore!.width).toBeLessThanOrEqual(foto!.x + foto!.width);
  if (process.env.FOTO) { await page.screenshot({ path: `${process.env.FOTO}/pref-${largo}.png` }); await js(page, "mpFai('mpscegli','i71')"); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.FOTO}/scheda-${largo}.png` }); await js(page, "mpFai('mpindietro')"); }
  await page.getByRole("button", { name: "Togli dai preferiti: Fushimi Inari" }).click();
  await expect(preferiti).toHaveCount(0);
});

test("un'idea preferita messa nel programma resta preferita", async ({ page }) => {
  await apri(page);
  await expect(box(page)).toBeVisible();
  await js(page, "apriMappa('idee')");
  await js(page, "(mpSegna('c-i70','1'),mpMetti('i70','2027-07-17'))");
  expect(await js(page, "(()=>{const a=T.activities.find(a=>a.name==='Acquario Kaiyukan');return !T.ideas.some(i=>i.id==='70')&&mpPreferito(mpLuogo('a'+a.id))})()")).toBe(true);
});

// Un video vero, fatto dal browser: due secondi di colore con un suono sotto
const registra = (page: Page) => page.evaluate(async () => {
  const c = document.createElement("canvas"), g = c.getContext("2d")!, a = new AudioContext(), o = a.createOscillator(), d = a.createMediaStreamDestination();
  c.width = c.height = 64; o.connect(d); o.start(); await a.resume();
  const r = new MediaRecorder(new MediaStream([...c.captureStream(20).getTracks(), ...d.stream.getTracks()]), { mimeType: "video/mp4" }), pezzi: Blob[] = [];
  r.ondataavailable = (e) => pezzi.push(e.data);
  const giro = setInterval(() => { g.fillStyle = `hsl(${performance.now() % 360} 80% 50%)`; g.fillRect(0, 0, 64, 64); }, 40);
  r.start(); await new Promise((ok) => setTimeout(ok, 2000));
  const finito = new Promise((ok) => { r.onstop = ok; }); r.stop(); await finito; clearInterval(giro); await a.close();
  const t = new DataTransfer(), i = document.querySelector<HTMLInputElement>('dialog[open] [name="file"]')!;
  t.items.add(new File(pezzi, "reel.mp4", { type: "video/mp4" })); i.files = t.files; i.dispatchEvent(new Event("change", { bubbles: true }));
});

test("posti da un video: partono le immagini e la voce, o il link; se il server non lo può aprire si legge perché", async ({ page }) => {
  await apri(page);
  await expect(box(page)).toBeVisible();
  const corpi: { link: string; foto: string[]; voce?: string }[] = [], finestra = page.locator("dialog[open]");
  let risposta: { status: number; json: object } = { status: 400, json: { error: "TikTok e Instagram non fanno leggere i video dal link." } };
  await page.route("**/idee/video", (r) => { corpi.push(JSON.parse(r.request().postDataBuffer()!.toString())); return r.fulfill({ ...risposta, headers: { "x-kippu": "1" } }); });
  await js(page, "videoBox()");
  if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/video.png` });
  await finestra.getByLabel("Link di YouTube").fill("https://vm.tiktok.com/ZMabc/");
  await finestra.getByRole("button", { name: "Trova i posti" }).click();
  await expect(finestra).toContainText("TikTok e Instagram non fanno leggere i video dal link.");
  expect(corpi[0]).toEqual({ link: "https://vm.tiktok.com/ZMabc/", descrizione: "", foto: [] });
  risposta = { status: 200, json: { posti: [{ nome: "Osaka", zona: "", citta: "Osaka" }] } };
  await registra(page);
  await finestra.getByRole("button", { name: "Trova i posti" }).click();
  await expect(finestra).toContainText("Ho trovato 1 posto");
  await expect(finestra).not.toContainText("solo le immagini");
  expect(corpi[1].foto.length).toBeGreaterThan(0);
  const voce = Buffer.from(corpi[1].voce!, "base64");
  expect(voce.subarray(0, 4).toString()).toBe("RIFF");
  expect(voce.length).toBeGreaterThan(8000);   // almeno mezzo secondo
  expect(voce.subarray(44).some((b) => b !== 0)).toBe(true);
});

test("la scheda di un'idea: pochi blocchi, un cuore solo, e il resto dietro i tre puntini", async ({ page }) => {
  await apri(page);
  await expect(box(page)).toBeVisible();
  await js(page, "apriMappa('idee')");
  await page.locator('.mp-corpo [data-do="mpscegli:i70"]').click();
  await expect(page.getByRole("heading", { name: "Acquario Kaiyukan" })).toBeVisible();
  await expect(page.locator('[data-do="mptogli:i70"]')).toHaveCount(0);
  await expect(page.locator('[data-do="mpcuore:i70"]:visible')).toHaveCount(1);
  expect(await page.locator(".mp-corpo .mp-sezione h3").allTextContents()).toEqual(["Quando andarci", "Note, spese e foto"]);
  await page.locator('[data-do="mpaltro:i70"]:visible').first().click();
  for (const voce of ["Metti tra i preferiti", "Priorità, durata e costo", "Segna visitato", "Togli dalle idee"]) await expect(page.locator("dialog[open]")).toContainText(voce);
});
