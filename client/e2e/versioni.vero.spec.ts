// Q13: un aggiornamento a metà non deve togliere la versione che si apriva senza rete. Col postino e il server veri.
// La versione B è la stessa app con altri nomi di file (VERSIONE=b in finale.config.ts); i guasti colpiscono solo i suoi pezzi
import { readdirSync, readFileSync, statSync } from "node:fs";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { arrivaLaB, banco, cambia, code, copie, d, daCapo, daInviare, entra, js, riapri, sql } from "./banco.ts";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

const pezziDi = (v: "" | "-b") => readdirSync(new URL(`../test-results/finale${v}/assets/`, import.meta.url));
const soloB = (nome: string) => { const a = pezziDi(""), f = pezziDi("-b").find((x) => x.startsWith(`${nome}-`) && !a.includes(x)); if (!f) throw new Error(`${nome} è uguale nelle due versioni`); return `^/assets/${f.replaceAll(".", "\\.")}$`; };
const inCopia = (page: Page) => page.evaluate(async () => (await (await caches.match("/", { cacheName: "kippu-app", ignoreVary: true }))!.text()).match(/\/assets\/index-[\w-]+\.js/)![0].slice(8));
const versione = (nome: string) => (pezziDi("-b").includes(nome) ? "B" : "A");
// Chiude tutto, toglie la rete e riapre: si deve vedere il viaggio, aprire un titolo e avere tutti i pezzi della stessa versione
async function siApreSenzaRete(context: BrowserContext, quale: "A" | "B") {
  for (const p of context.pages()) await p.close({ runBeforeUnload: false });
  await banco({ giu: true, guasto: null });
  const page = await riapri(context, "panoramica");
  expect(await js(page, "T.name")).toBe("Giappone vero");
  expect(await js(page, `KIPPU.file({id:'${d.file[0]}'}).then(b=>b.text())`)).toBe("%PDF-1.4 titolo 1");
  const usati = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => new URL(r.name).pathname).filter((u) => /^\/assets\/.*\.js$/.test(u)).map((u) => u.slice(8)));
  expect([...new Set(usati.map(versione))]).toEqual([quale]);
  return page;
}

test("Q13: l'inventario scritto nella pagina dice i byte veri di ogni pezzo", () => {
  for (const v of ["", "-b"] as const) {
    const cartella = new URL(`../test-results/finale${v}/`, import.meta.url), pagina = readFileSync(new URL("index.html", cartella), "utf8");
    const { avvio, mappa, altri } = JSON.parse(pagina.match(/id="pezzi">([^<]+)</)![1]) as Record<string, Record<string, number>>;
    const veri = Object.fromEntries(pezziDi(v).map((f) => [`/assets/${f}`, statSync(new URL(`assets/${f}`, cartella)).size]));
    expect({ ...avvio, ...mappa, ...altri }).toEqual(veri);
    for (const f of ["index", "kippu", "icons", "citta", "valigia", "quest", "guida", "salvataggi"]) expect(Object.keys(avvio).some((u) => u.startsWith(`/assets/${f}-`)), f).toBe(true);
  }
});

for (const [cosa, nome, guasto] of [
  ["il codice dà 503", "index", { stato: 503 }],
  ["un modulo caricato dal codice dà 503", "kippu", { stato: 503 }],
  ["al posto di un modulo arriva una pagina con 200", "salvataggi", { stato: 200, tipo: "text/html", corpo: "<h1>Kippu</h1>" }],
  ["un modulo arriva vuoto", "icons", { stato: 200, tipo: "text/javascript", corpo: "" }],
  ["un modulo arriva tagliato", "valigia", { stato: 200, tipo: "text/javascript", corpo: "/*! b */" }],
] as const) test(`Q13: esce la B ma ${cosa}: aprendola con la rete non si perde la A, e quando il guasto finisce passa alla B`, async ({ context }) => {
  await (await entra(context)).close();
  await banco({ versione: "b", guasto: { indirizzo: soloB(nome), ...guasto } });
  const page = await context.newPage();
  await page.goto(`/trips/${d.viaggio}/programma`);   // con quella rotta la B può non accendersi: qui conta che cosa resta sul telefono
  await page.waitForTimeout(1500);
  expect(versione(await inCopia(page))).toBe("A");
  await siApreSenzaRete(context, "A");
  await banco({ giu: false });
  for (let i = 0; i < 2; i++) { const p = await riapri(context); await expect.poll(async () => versione(await inCopia(p)), { timeout: 15_000 }).toBe("B"); await p.close(); }
  await siApreSenzaRete(context, "B");
});

test("Q13: «Prepara» mentre la B è incompleta: resta la A e lo dice; riprovando si passa alla B", async ({ context }) => {
  const page = await entra(context);
  await banco({ versione: "b", guasto: { indirizzo: soloB("kippu"), stato: 503 } });
  await js(page, "prontoUI()");
  const prepara = async () => { await page.locator('dialog [data-do="preparatutto"]').click(); await expect(page.locator('dialog [data-do="preparatutto"]')).toBeEnabled({ timeout: 30_000 }); };
  await prepara();
  expect(versione(await inCopia(page))).toBe("A");
  await expect(page.locator('[data-voce="app"]')).toContainText("Aggiornamento incompleto. La versione precedente è ancora disponibile senza rete");
  await siApreSenzaRete(context, "A").then((p) => p.close());
  await banco({ giu: false });
  const di = await riapri(context);
  await js(di, "prontoUI()");
  await di.locator('dialog [data-do="preparatutto"]').click();
  await expect(di.locator('[data-voce="app"]')).toHaveAttribute("data-stato", "disponibile", { timeout: 30_000 });
  await siApreSenzaRete(context, "B");
});

test("Q13: il postino nuovo non si installa con una B incompleta, e la A resta", async ({ context }) => {
  const page = await entra(context);
  await banco({ versione: "b", guasto: { indirizzo: soloB("guida"), stato: 200, tipo: "text/html", corpo: "<h1>Kippu</h1>" } });
  await arrivaLaB(page).catch(() => {});
  await page.waitForTimeout(1500);
  expect(versione(await inCopia(page))).toBe("A");
  await siApreSenzaRete(context, "A");
});

// Una scrittura per volta: la enne-sima del postino non riesce (telefono pieno) o non finisce mai (il telefono lo spegne lì)
const sullaScrittura = (context: BrowserContext, n: number, come: "piena" | "ferma") => context.serviceWorkers()[0].evaluate(([k, c]) => {
  const g = globalThis as unknown as { vera?: Cache["put"]; fatte: string[] }, vera = (g.vera ??= Cache.prototype.put);
  g.fatte = [];
  Cache.prototype.put = function (this: Cache, u, r) {
    g.fatte.push(String(u));
    if (g.fatte.length - 1 !== k) return vera.call(this, u, r);
    return c === "piena" ? Promise.reject(new DOMException("pieno", "QuotaExceededError")) : new Promise(() => {});
  };
}, [n, come] as const);
const scritture = (context: BrowserContext) => context.serviceWorkers()[0].evaluate(() => (globalThis as unknown as { fatte: string[] }).fatte);
const chiediApp = (page: Page, app: string) => page.evaluate(async (a) => {
  const { port1, port2 } = new MessageChannel(), p = (await navigator.serviceWorker.getRegistration())!.active!;
  return new Promise<{ esito?: string; avvio: boolean; mappa: boolean }>((ok) => { port1.onmessage = (e) => ok(e.data); p.postMessage({ app: a }, [port2]); });
}, app);

test("Q13: telefono pieno a ognuna delle scritture della B: si apre sempre una versione intera, e titoli e modifiche in attesa restano", async ({ context }) => {
  test.setTimeout(90_000);
  const page = await entra(context);
  await banco({ guasto: { metodo: "PUT", indirizzo: "^/api/", stato: 503 } });
  await cambia(page, { place: "Nara" });
  await daInviare(page, 1);
  const [code0, copie0] = [await code(page), await copie(page)];
  await banco({ versione: "b" });
  let n = 0;
  for (; ; n++) {
    await sullaScrittura(context, n, "piena");
    const r = await chiediApp(page, "prepara"), quale = versione(await inCopia(page));
    const cosa = `scrittura ${n}: ${(await scritture(context))[n]}`;
    expect(r.avvio, cosa).toBe(true);
    expect(quale, cosa).toBe(r.esito === "pronta" ? "B" : "A");
    if (quale === "A") expect(r.esito).toBe("spazio");
    else break;   // la prima che riesce: era fallito solo un di più
  }
  expect(n).toBeGreaterThanOrEqual(8);   // gli otto pezzi dell'avvio, uno per uno
  expect([await code(page), await copie(page)]).toEqual([code0, copie0]);
  await sullaScrittura(context, -1, "piena");
  await siApreSenzaRete(context, "B").then(async (p) => expect(await js(p, "T.activities[0].place")).toBe("Nara"));
});

for (const dove of ["al primo pezzo", "all'ultimo pezzo", "mettendo da parte la A", "cambiando pagina", "prima della pulizia"] as const)
  test(`Q13: il telefono spegne il postino ${dove}: si riapre una versione intera`, async ({ context }) => {
    const page = await entra(context);
    await chiediApp(page, "prepara");   // con la mappa: così la B porta con sé anche quella
    await banco({ versione: "b" });
    // Una prova a vuoto dice in che ordine scrive; poi si torna alla A e si ferma al punto giusto
    await sullaScrittura(context, -1, "ferma");
    await chiediApp(page, "prepara");
    const ordine = await scritture(context), pezziB = ordine.filter((u) => u.startsWith("/assets/"));
    expect(ordine.slice(-2)).toEqual(["/prima", "/"]);
    if (dove !== "prima della pulizia") {
      await page.evaluate(async (via) => { const c = await caches.open("kippu-app"); await c.put("/", (await c.match("/prima"))!); await c.delete("/prima"); for (const u of via) await c.delete(u); }, pezziB);
      expect([versione(await inCopia(page)), (await chiediApp(page, "controlla")).avvio]).toEqual(["A", true]);
      const n = { "al primo pezzo": 0, "all'ultimo pezzo": pezziB.length - 1, "mettendo da parte la A": ordine.length - 2, "cambiando pagina": ordine.length - 1 }[dove];
      await sullaScrittura(context, n, "ferma");
      void chiediApp(page, "prepara").catch(() => {});
      await expect.poll(async () => (await scritture(context)).length, { timeout: 15_000 }).toBeGreaterThan(n);
    }
    const cdp = await context.newCDPSession(page);
    await cdp.send("ServiceWorker.enable");
    await cdp.send("ServiceWorker.stopAllWorkers");
    await siApreSenzaRete(context, dove === "prima della pulizia" ? "B" : "A");
  });

test("Q13: due schede, una con una bozza e i moduli della A: la B arriva, la pulizia non le toglie niente, e dopo restano solo due versioni", async ({ context }) => {
  const una = await entra(context);
  await chiediApp(una, "prepara");
  await js(una, `activityForm(T.activities.find(a=>a.id==='${d.visita}'))`);
  await una.locator("dialog [name=name]").fill("Museo, bozza a metà");
  // Il sito ha solo la B: a chi chiede un pezzo della A dà la pagina iniziale
  await banco({ versione: "b", guasto: { indirizzo: `^/assets/(${pezziDi("").filter((f) => !pezziDi("-b").includes(f)).map((f) => f.replaceAll(".", "\\.")).join("|")})$`, stato: 200, tipo: "text/html", corpo: "<h1>Kippu</h1>" } });
  const due = await riapri(context);
  const daDue = chiediApp(due, "prepara").catch(() => {});   // manuale da due schede, e quello automatico dell'apertura: si mettono in fila
  await Promise.all([daDue, chiediApp(una, "prepara"), due.reload()]);
  await expect.poll(async () => versione(await inCopia(due))).toBe("B");
  await chiediApp(due, "riordina");
  await expect(una.locator("dialog [name=name]")).toHaveValue("Museo, bozza a metà");
  expect(await js(una, "KIPPU.mappa().then(m=>typeof m.Map)")).toBe("function");   // un modulo della A mai aperto prima, che il sito non ha più
  await una.locator("dialog .redbtn").last().click();
  await expect.poll(async () => (await sql("SELECT title FROM activities WHERE id = ?", d.visita))[0].title).toBe("Museo, bozza a metà");
  await una.close();
  await due.reload();
  await expect.poll(async () => (await chiediApp(due, "riordina"), await due.evaluate(async () => (await (await caches.open("kippu-app")).keys()).filter((r) => /index-.*js$/.test(r.url)).length))).toBe(2);
  await siApreSenzaRete(context, "B");
});

test("Q13: la prima installazione si interrompe: lo dice, e con la rete «Prepara» la completa davvero", async ({ context }) => {
  await banco({ guasto: { indirizzo: "^/$", stato: 503 } });   // il postino chiede la pagina e non arriva
  const page = await context.newPage();
  await page.addInitScript(() => { if (!localStorage.getItem("prova-chi")) localStorage.setItem("prova-chi", "ada"); });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  const prepara = async () => { await page.locator('dialog [data-do="preparatutto"]').click(); await expect(page.locator('dialog [data-do="preparatutto"]')).toBeEnabled({ timeout: 30_000 }); };
  await js(page, "prontoUI()");
  await expect(page.locator('[data-voce="app"]')).toHaveAttribute("data-stato", "manca");
  await prepara();
  await expect(page.locator('[data-voce="app"]')).toContainText("Preparazione incompleta. Riprova con la rete prima di partire");
  await expect(page.locator("#prontoDati")).toContainText("Non è pronto");
  await banco({ guasto: null });
  await prepara();
  await expect(page.locator("#prontoDati")).toContainText("Viaggio e 3 biglietti disponibili");
  await siApreSenzaRete(context, "A");
});

test("Q13: la B arriva senza la mappa: Home e titolo si aprono, la mappa dice che manca", async ({ context }) => {
  const page = await entra(context);
  await chiediApp(page, "prepara");
  await banco({ versione: "b", guasto: { indirizzo: soloB("maplibre-gl"), stato: 503 } });
  await js(page, "prontoUI()");
  await page.locator('dialog [data-do="preparatutto"]').click();
  await expect(page.locator('[data-voce="app"]')).toHaveAttribute("data-stato", "disponibile", { timeout: 30_000 });
  await expect(page.locator('[data-voce="mappa"]')).toHaveAttribute("data-stato", "manca");
  await expect(page.locator("#prontoDati")).toContainText("Mappa non scaricata");
  await siApreSenzaRete(context, "B");
});

test("Q13: il telefono butta un pezzo della B: si apre la A. Se manca anche quello, una pagina lo spiega invece di restare bianca", async ({ context }) => {
  let page = await entra(context);
  await banco({ versione: "b" });
  await chiediApp(page, "prepara");
  const toglie = (v: "" | "-b", nome: string) => page.evaluate(async (u) => (await caches.open("kippu-app")).delete(u), `/assets/${pezziDi(v).find((f) => f.startsWith(`${nome}-`))!}`);
  expect(await toglie("-b", "valigia")).toBe(true);
  page = await siApreSenzaRete(context, "A");
  expect(await toglie("", "guida")).toBe(true);
  const risposta = await page.goto(`/trips/${d.viaggio}/panoramica`);
  expect(risposta!.status()).toBe(503);
  await expect(page.locator("h1")).toHaveText("Kippu non è pronto senza rete");
  expect((await copie(page)).filter((u) => u.startsWith("/api/allegati/")).length).toBe(3);   // i titoli non si toccano
  await banco({ giu: false });
  await page.getByRole("link", { name: "Riprova" }).click();
  await expect(page.locator(".stage")).toBeVisible();
});
