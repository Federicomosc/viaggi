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
  await expect(page.locator(".mp-corpo")).not.toContainText(/Scegli come|Manca l’hotel|da prenotare|da controllare/);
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
