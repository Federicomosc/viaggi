// SideQuest nel browser, con le regole vere del server (finto.ts): si pesca, si compie, si passa il turno, e le missioni coperte restano coperte
import { expect, test, type Page } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" } as object);
type Finto = Awaited<ReturnType<typeof serverFinto>>;
const fai = (page: Page, d: string) => page.locator(`[data-do="${d}"]`).filter({ visible: true }).first();
const compagni = (f: Finto) => { f.viaggio.members.push({ id: 2, uid: "bea", name: "Bea", creatore: false }); f.viaggio.spese.persone.push({ uid: "bea", name: "Bea" }); };
async function apri(page: Page, cambia: (f: Finto) => void = () => {}, tema?: string) {
  const f = await serverFinto(page, { tema });
  cambia(f);
  await page.clock.install({ time: new Date("2027-07-17T09:00:00+09:00") });
  await page.goto("/trips/7/sidequest");
  await expect(page.locator(".qs-tavolo")).toBeVisible();
  return f;
}
const carta = (page: Page) => page.locator(".qs-carta h2"), punti = (f: Finto, u: string) => f.quest!.punti[u];

test("si apre da «Altro», ben visibile, e non sta nella Home", async ({ page }) => {
  await serverFinto(page);
  await page.goto("/trips/7/panoramica");
  await page.locator(".stage").waitFor();
  await expect(page.locator("main")).not.toContainText("SideQuest");
  await page.locator('.tabs [data-do="more"]').click();
  await page.locator("dialog[open] .qs-banner").click();
  await expect(page.locator("h1")).toHaveText("SideQuest");
  await page.reload();
  await expect(page.locator("h1")).toHaveText("SideQuest");
});

test("le missioni coperte non arrivano al telefono: solo quante sono", async ({ page }) => {
  const risposte: string[] = [];
  page.on("response", async (r) => { if (r.url().endsWith("/quest")) risposte.push(await r.text()); });
  await apri(page, compagni);
  await expect(page.locator(".qs-testo")).toContainText("82 missioni coperte");   // 52 di Osaka e 30 del Giappone
  await expect(page.locator(".quest")).toContainText("Le missioni restano coperte finché qualcuno non le pesca");
  await expect(page.locator(".qs-riga1")).toHaveCount(0);
  expect(risposte.join()).not.toContain('"testo"');
});

test("si pesca, qualcuno ha visto, i punti arrivano e tocca a chi viene dopo", async ({ page }) => {
  const f = await apri(page, compagni);
  await fai(page, "quest:pesca").click();
  const cosa = await carta(page).textContent();
  await page.getByRole("button", { name: "Fatta!" }).click();
  await expect(page.locator("dialog[open]")).toContainText(cosa!);
  await page.locator("dialog[open] select").selectOption({ label: "Bea" });
  await page.getByRole("button", { name: "Timbra" }).click();
  await expect(page.locator("dialog[open]")).toContainText("Si parte");   // il primo timbro
  await expect(page.locator("dialog[open]")).toContainText(`+${punti(f, "io")} punti`);
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.locator(".qs-chie")).toContainText("Tocca a Bea");
  await expect(fai(page, "quest:pesca")).toHaveCount(0);
  await expect(page.locator(".qs-riga1")).toContainText(cosa!);
  await page.locator(".qs-riga1").click();
  await expect(page.locator("dialog[open]")).toContainText("vista da Bea");
});

test("le mosse degli altri si vedono da sole, e la carta di un altro non si tocca", async ({ page }) => {
  let cambiato = "1";
  const f = await apri(page, (x) => { compagni(x); x.gioca("io"); x.quest!.turno = "bea"; });
  await page.route("**/cambiato", (r) => r.fulfill({ headers: { "x-kippu": "1" }, json: { cambiato, tu: false, nome: "Bea" } }));
  await expect(page.locator(".qs-chie")).toContainText("Tocca a Bea");
  f.gioca("bea", { azione: "pesca", citta: "osaka" });
  cambiato = "2";
  await page.clock.runFor(11_000);
  await expect(carta(page)).toHaveText(f.quest!.mano!.m.testo);
  await expect(page.locator(".qs-carta")).toContainText("Se vedi Bea compierla");
  await expect(page.locator('.qs-tavolo [data-do^="quest:mia"],.qs-tavolo [data-do^="quest:usa"],.qs-tavolo [data-do^="quest:avanti"]')).toHaveCount(0);
});

test("dopo tre ore il turno di chi non gioca si può passare", async ({ page }) => {
  const f = await apri(page, (x) => { compagni(x); x.gioca("io"); Object.assign(x.quest!, { turno: "bea", dal: Date.now() - 4 * 3_600_000 }); });
  await fai(page, "quest:avanti:bea").click();
  await expect(page.locator(".qs-chie")).toContainText("Tocca a te");
  expect(f.quest!.turno).toBe("io");
});

test("le abilità: doppio, in due, cambia, e salta passa il turno senza togliere punti", async ({ page }) => {
  const f = await apri(page, (x) => { compagni(x); x.gioca("io"); x.quest!.carte.io = ["doppio", "coppia", "cambia", "salta"]; });
  await fai(page, "quest:pesca").click();
  const vale = async () => Number((await page.locator(".qs-carta .qs-pt").textContent())!.slice(1)), prima = await vale();
  await fai(page, "quest:usa:doppio").click();
  await expect.poll(vale).toBe(prima * 2 - 10);
  await fai(page, "quest:usa:coppia").click();
  await page.locator("dialog[open] .qs-chi1", { hasText: "Bea" }).click();
  await expect(page.locator(".qs-carta")).toContainText("Insieme a Bea");
  const una = await carta(page).textContent();
  await fai(page, "quest:usa:cambia").click();
  await expect(carta(page)).not.toHaveText(una!);
  await fai(page, "quest:usa:salta").click();
  await expect(page.locator(".qs-chie")).toContainText("Tocca a Bea");
  expect([punti(f, "io"), f.quest!.carte.io]).toEqual([0, []]);
});

test("si mette da parte, si riprende dopo; chi rinuncia perde 5 punti", async ({ page }) => {
  const f = await apri(page, (x) => { x.gioca("io"); x.quest!.punti.io = 30; });
  await fai(page, "quest:pesca").click();
  const cosa = (await carta(page).textContent())!;
  await page.getByRole("button", { name: "La faccio dopo" }).click();
  await expect(page.locator(".qs-tit")).toHaveText("Da parte");
  await page.locator(".qs-riga1", { hasText: cosa }).click();
  await page.locator("dialog[open]").getByRole("button", { name: "Fatta!" }).click();   // in viaggio da soli non si chiede chi ha visto
  await page.getByRole("button", { name: "Avanti" }).click();
  await expect(page.locator(".qs-tit")).toHaveCount(0);
  const ora = punti(f, "io");
  await fai(page, "quest:pesca").click();
  await page.getByRole("button", { name: "Rinuncia" }).click();
  await expect(fai(page, "quest:pesca")).toBeVisible();
  expect(punti(f, "io")).toBe(ora - 5);
});

test("una missione inventata finisce coperta nel mazzo, e una sfida è per una persona sola", async ({ page }) => {
  const f = await apri(page, compagni);
  await fai(page, "quest:crea").click();
  await page.locator('dialog [name="testo"]').fill("Ballare <b>in piazza</b>");
  await page.locator('dialog [name="per"]').selectOption({ label: "Bea" });
  await page.locator("dialog label", { hasText: "Folle" }).click();
  await page.getByRole("button", { name: "Metti nel mazzo" }).click();
  await expect(page.locator("#status")).toContainText("Sfida nel mazzo di Bea");
  await expect(page.locator("main")).not.toContainText("Ballare");
  expect(f.quest!.inventate).toMatchObject([{ testo: "Ballare <b>in piazza</b>", diff: 4, di: "io", per: "bea", citta: "osaka" }]);
  Object.assign(f.quest!, { turno: "io", mano: { m: { ...f.quest!.inventate[0], di: "bea", per: "io" } } });
  await page.reload();
  await expect(carta(page)).toHaveText("Ballare <b>in piazza</b>");
  await expect(page.locator(".qs-carta")).toContainText("Inventata da Bea per Ada");
});

test("una città fuori dal Giappone: prima si gioca lo stesso, poi Gemini scrive solo se tocchi", async ({ page }) => {
  const f = await apri(page, (x) => Object.assign(x.viaggio.stops[0], { city: "Lisbona", lat: 38.72, lng: -9.14 }));
  await expect(page.locator(".qs-testo")).toContainText("30 missioni coperte");
  await expect(page.locator(".qs-scrivi")).toContainText("a Gemini (Google) vanno solo il nome della città e dove si trova");
  expect(f.arrivate).toEqual([]);
  await fai(page, "quest:scrivi").click();
  await expect(page.locator(".qs-testo")).toContainText("90 missioni coperte");
  await expect(page.locator(".qs-scrivi")).toHaveCount(0);
  expect(f.arrivate.map((a) => a.corpo)).toEqual([{ citta: "lisbona" }]);
});

test("si sceglie il mazzo della città, e si pesca da quello", async ({ page }) => {
  const f = await apri(page);
  await page.getByRole("button", { name: "Kyoto" }).click();
  await expect(page.getByRole("button", { name: "Kyoto" })).toHaveAttribute("aria-pressed", "true");
  await fai(page, "quest:pesca").click();
  await expect(carta(page)).toBeVisible();
  expect(f.quest!.mano!.m.citta).toBe("kyoto");
});

test("senza rete lo dice e si riprova; una mossa che non parte non cambia niente", async ({ page }) => {
  const f = await apri(page);
  f.rete = false;
  await fai(page, "quest:pesca").click();
  await expect(page.locator("#status")).toContainText("Sei offline");
  await expect(fai(page, "quest:pesca")).toBeVisible();
  await page.reload();
  await expect(page.locator(".qs-vuoto")).toContainText("Sei offline");
  f.rete = true;
  await page.getByRole("button", { name: "Riprova" }).click();
  await expect(page.locator(".qs-tavolo")).toBeVisible();
});

test("se il turno è già passato lo dice, e mostra la partita com'è adesso", async ({ page }) => {
  const f = await apri(page, compagni);
  await fai(page, "quest:pesca").click();
  await expect(carta(page)).toBeVisible();
  Object.assign(f.quest!, { turno: "bea", mano: null });   // l'altro telefono ha già giocato
  await page.getByRole("button", { name: "Rinuncia" }).click();
  await expect(page.locator("#status")).toContainText("andato avanti");
  await expect(page.locator(".qs-chie")).toContainText("Tocca a Bea");
});

for (const [largo, alto] of [[320, 640], [390, 844], [1440, 900]]) for (const tema of ["chiaro", "scuro"]) test(`${largo}×${alto}, ${tema}: niente esce dallo schermo e tutto si tocca`, async ({ page }) => {
  await page.setViewportSize({ width: largo, height: alto });
  await apri(page, compagni, tema);
  const guarda = async (nome: string) => {
    if (process.env.FOTO) await page.screenshot({ path: `${process.env.FOTO}/${largo}-${tema}-${nome}.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nome).toBe(true);
    // Le finestre entrano ingrandendosi: si misura quando si sono fermate. La loro croce la guarda grafica.spec
    if (largo < 860) await expect.poll(() => page.locator(".quest button:not([tabindex='-1']),dialog[open] button:not(.icon)").evaluateAll((l) => l.filter((b) => { const r = b.getBoundingClientRect(); return r.width && (Math.round(r.height) < 44 || Math.round(r.width) < 44) && !b.closest(".ci-tipi"); }).map((b) => `${b.outerHTML.slice(0, 80)} ${b.getBoundingClientRect().width}×${b.getBoundingClientRect().height}`)), { message: nome, timeout: 3000 }).toEqual([]);
  };
  await guarda("mazzo");
  await fai(page, "quest:pesca").click();
  await expect(carta(page)).toBeVisible();
  await guarda("carta");
  await page.getByRole("button", { name: "Fatta!" }).click();
  await page.getByRole("button", { name: "Timbra" }).click();
  await expect(page.locator(".qs-festa")).toBeVisible();
  await guarda("festa");
  await page.getByRole("button", { name: "Avanti" }).click();
  for (const p of ["gruppo", "timbri"]) { await fai(page, `quest:parte:${p}`).click(); await guarda(p); }
  await fai(page, "quest:crea").click();
  await guarda("inventa");
});
