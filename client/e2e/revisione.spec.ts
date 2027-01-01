// I difetti trovati dall'ultima revisione: una prova per ognuno, perché non tornino
import { expect, test, type Page } from "@playwright/test";
import { riempi, serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" } as object);
const nellApp = <T>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<T>;
async function apri(page: Page, dove: string, ora?: string) {
  const f = await serverFinto(page);
  riempi(f.viaggio);
  if (ora) await page.clock.setFixedTime(new Date(ora));
  await page.goto("/trips/7/" + dove);
  await page.locator(".tabs").waitFor();
}

test("il giorno del volo la mappa mostra i due aeroporti sopra il pannello", async ({ page }) => {
  await apri(page, "programma");
  const volo = await nellApp<string>(page, "T.books.find(b=>b.type==='flight').date");
  await expect.poll(() => nellApp(page, "typeof mpApri"), { timeout: 20000 }).toBe("function");   // la mappa si carica dopo la pagina
  await nellApp(page, `mpApri('giorno','${volo}')`);
  await expect.poll(() => nellApp<boolean>(page, `(()=>{if(!mpMappa)return false;const su=$('.mp-pannello').getBoundingClientRect().top-$('#geo').getBoundingClientRect().top,p=mpGiornata(day).voci.flatMap(v=>[v.xy,v.arrivo]).filter(validXY).map(x=>mpMappa.project(lngLat(x)));return p.length>1&&p.every(q=>q.x>10&&q.x<380&&q.y>10&&q.y<su-10)})()`), { timeout: 10000 }).toBe(true);
});

test("Home e Mappa dicono la stessa ora di partenza, e la Home dice se sei in ritardo", async ({ page }) => {
  await apri(page, "panoramica", "2027-07-17T09:00:00+09:00");
  const conti = await nellApp<{ con: number; senza: number }>(page, "({con:anticipo(true),senza:anticipo(false)})");
  expect(conti).toEqual({ con: 10, senza: 5 });
  const frasi = await nellApp<string[]>(page, `(()=>{const e=scheduleFor('2027-07-17').find(e=>e.time&&!e.booking&&quandoParti({r:e,d:'2027-07-17',inizio:Date.now()+36e5*5}));return [5*60,1].map(m=>quandoParti({r:e,d:'2027-07-17',inizio:Date.now()+m*6e4}))})()`);
  expect(frasi[0]).toMatch(/parti alle \d\d:\d\d/);
  expect(frasi[1]).toMatch(/parti adesso: arrivi con .+ di ritardo/);
});

test("a viaggio finito la mappa non chiede più di prenotare o di scegliere la strada", async ({ page }) => {
  await apri(page, "mappa", "2027-09-20T09:00:00+02:00");
  await page.locator(".mp-tappa").first().waitFor();
  const pulita = () => expect(page.locator("main")).not.toContainText(/Scegli come|Manca l’hotel|da prenotare|da controllare|Nel programma/i);
  await pulita();
  await page.locator(".mp-tappa").first().click();
  await pulita();
  await nellApp(page, "mpApri('giorno','2027-07-16')");
  await pulita();
  await nellApp(page, "go('plan')");
  await pulita();
});

test("chiudendo un posto la mappa torna dov'era, anche nel giorno del volo", async ({ page }) => {
  await apri(page, "mappa");
  await expect.poll(() => nellApp(page, "!!(typeof mpMappa!=='undefined'&&mpMappa&&mp.stradeDi)"), { timeout: 20000 }).toBe(true);
  await nellApp(page, "mpApri('giorno',T.books.find(b=>b.type==='flight').date)");
  const dove = () => nellApp<number[]>(page, "[mpMappa.getCenter().lat,mpMappa.getCenter().lng,mpMappa.getZoom()].map(x=>Math.round(x*10)/10+0)");
  await expect.poll(() => nellApp(page, "mpVola()")).toBe(false);
  const prima = await dove();
  await page.locator(".mp-corpo .mp-voce").first().click();
  await expect.poll(async () => (await dove())[2]).toBeGreaterThan(5);
  await nellApp(page, "mpTorna()");
  await expect.poll(dove).toEqual(prima);
});

for (const [largo, alto] of [[844, 390], [874, 402], [932, 430]] as const) test(`di traverso a ${largo}×${alto} il menu non copre la pagina`, async ({ page }) => {
  await page.setViewportSize({ width: largo, height: alto });
  await serverFinto(page);
  await page.goto("/trips/7/prenotazioni");
  await page.locator("main h1,main h2").first().waitFor();
  const [menu, pagina] = await nellApp<number[]>(page, "[$('.sidebar').getBoundingClientRect().right,$('main').getBoundingClientRect().left]");
  expect(pagina).toBeGreaterThanOrEqual(menu!);
});

test("in viaggio il primo gruppo dei biglietti è quello della prossima partenza", async ({ page }) => {
  await apri(page, "prenotazioni", "2027-07-17T09:00:00+09:00");
  const [primo, atteso] = await nellApp<string[]>(page, `[$('.passGroup [data-do^="ticket:"],.passGroup [id^="ticket"]')?.closest('.passGroup').querySelector('h2').textContent.trim(),(()=>{const b=T.books.filter(b=>instant(b.date,b.dep,b.zone)>=Date.now()).sort((a,b)=>instant(a.date,a.dep,a.zone)-instant(b.date,b.dep,b.zone))[0];return b.type})()]`);
  expect([atteso, primo]).toEqual(["train", "Treni"]);
});

test("da tastiera si salta al contenuto; aprendo uno strumento non si tocca quello che c'è sotto", async ({ page }) => {
  await apri(page, "panoramica");
  await page.keyboard.press("Tab");
  await expect(page.locator(".salta")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
  await expect.poll(() => nellApp(page, "typeof mpApri"), { timeout: 20000 }).toBe("function");   // la mappa si carica dopo la pagina
  await nellApp(page, `new MutationObserver(()=>{const p=$('.mp-pannello');if(p&&!mp.foglio&&$('.mp-corpo').checkVisibility({visibilityProperty:true})&&$('.mp-corpo').textContent)window.lampo=true}).observe(document.body,{subtree:true,childList:true,attributes:true});mpStrumento('aspetto')`);
  await expect(page.locator(".mp-corpo")).toContainText("Satellite");
  expect(await nellApp(page, "window.lampo")).toBeUndefined();
});

for (const dove of ["panoramica", "programma", "mappa", "prenotazioni", "spese", "valigia", "documenti", "sidequest"]) test(`${dove}: a tutte le larghezze niente esce di lato né finisce sotto i menu`, async ({ page }) => {
  await apri(page, dove);
  const storte: string[] = [];
  for (const largo of [320, 360, 375, 390, 393, 414, 430, 768, 1024, 1280, 1440, 1920]) {
    await page.setViewportSize({ width: largo, height: largo < 700 ? 800 : 900 });
    await page.waitForTimeout(150);
    storte.push(...await page.evaluate((l) => {
      const r = (s: string) => document.querySelector(s)!.getBoundingClientRect(), no: string[] = [], m = r("main"), lato = r(".sidebar");
      if (document.documentElement.scrollWidth > innerWidth) no.push(l + ": la pagina scorre di lato");
      if (lato.width && m.left < lato.right) no.push(l + ": il menu copre la pagina");
      const voci = [...document.querySelectorAll(".tabs button,.topbar button,.topbar a")].filter((e) => e.checkVisibility()).map((e) => ({ n: e.textContent!.trim() || e.getAttribute("aria-label"), r: e.getBoundingClientRect() }));
      for (const v of voci) if (v.r.left < -1 || v.r.right > innerWidth + 1) no.push(l + ": fuori " + v.n);
      return no;
    }, largo));
  }
  expect(storte).toEqual([]);
});
