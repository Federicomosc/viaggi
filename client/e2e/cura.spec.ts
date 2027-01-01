// La cura dell'esperienza (doc/qualita/cura-esperienza.md): finestre, tocchi, «Annulla», posizione delle pagine
import { expect, test, type Page } from "@playwright/test";
import { serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const apri = async (page: Page, pagina: string, ora = "2027-07-10T09:00:00+02:00") => {
  const finto = await serverFinto(page);
  finto.viaggio = viaggioPieno(12, 8, 40) as never;
  await page.clock.setFixedTime(new Date(ora));
  await page.goto(`/trips/7/${pagina}`);
  await page.locator(".stage").waitFor();
  return finto;
};
const js = <V>(page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice) as Promise<V>;
const titolo = (page: Page) => page.locator("dialog[open] #modalName");

test("il cestino chiede sopra il modulo: con «Annulla» quello che hai scritto è ancora lì", async ({ page }) => {
  await apri(page, "programma");
  await js(page, "activityForm(T.activities[0])");
  await page.locator("dialog [name=place]").fill("Cancello nord");
  await page.waitForTimeout(400);
  const xAlta = async () => Math.round((await page.locator("dialog .dhead [data-do=close]").boundingBox())!.y), prima = await xAlta();
  await page.locator('dialog [data-do^="delete:"]').click();
  await expect(page.locator(".scarto")).toContainText("Eliminare «");
  expect(await xAlta()).toBe(prima);   // la domanda copre il fondo, la finestra non salta
  await page.locator(".scarto [data-do=continua]").click();
  await expect(page.locator("dialog [name=place]")).toHaveValue("Cancello nord");
});

test("un'attività eliminata torna dov'era con «Annulla»; se non la riprendi, dopo gli otto secondi parte", async ({ page }) => {
  const finto = await apri(page, "programma"), via = () => finto.arrivate.filter((a) => a.metodo === "DELETE").length;
  const prima = await js<string>(page, "T.activities.map(a=>a.id).join()");
  const elimina = async () => {
    await js(page, "activityForm(T.activities[3])");
    await page.locator('dialog [data-do^="delete:"]').click();
    await page.locator('.scarto [data-do^="remove:"]').click();
  };
  await elimina();
  await page.locator("#annulla button").click();
  expect(await js(page, "T.activities.map(a=>a.id).join()")).toBe(prima);
  expect(via()).toBe(0);
  await elimina();
  await page.clock.setFixedTime(new Date("2027-07-10T09:00:20+02:00"));
  await expect.poll(via, { timeout: 12_000 }).toBe(1);
});

test("una tappa ripresa ritrova i suoi biglietti, una cosa della valigia la sua spunta", async ({ page }) => {
  await apri(page, "panoramica");
  const r = await js<unknown[]>(page, `(()=>{
    const s=T.stops[1];T.books[0].stop=s.id;T.fav=[s.id];fai({dataset:{do:'remove:stops:'+s.id}});const senza=[T.stops.length,T.books[0].stop,T.fav.length];annulla('stops:'+s.id);
    const x={id:'v1',name:'Torcia',cat:'Vestiario e altro',done:false,who:0};T.pack.push(x);segnaV(x,'o','mano');fai({dataset:{do:'remove:pack:v1'}});const via=segnoV(x,'o')||'';annulla('checklist:v1');
    return [senza,T.stops[1].id===s.id,T.books[0].stop===s.id,T.fav.length,via,segnoV(x,'o')]})()`);
  expect(r).toEqual([[2, "", 0], true, true, 1, "", "mano"]);
});

test("anche spese e documenti si riprendono, uguali a prima, e al server non arriva niente", async ({ page }) => {
  const finto = await apri(page, "panoramica");
  const r = await js<unknown[]>(page, `(()=>{
    T.money=[{id:'9001',name:'Cena',cat:'Cibo',data:T.start,paid:true,value:20,cur:'EUR',rate:1,who:0,parts:[0]},{id:'9002',name:'Bus',cat:'Trasporti',data:T.start,paid:true,value:3,cur:'EUR',rate:1,who:0,parts:[0]}];
    T.docs=[{id:'8001',name:'Passaporto',cat:'id',holder:0,priv:true}];
    return [['money','spese:9001','9001'],['docs','allegati:8001','8001']].map(([c,k,id])=>{const prima=JSON.stringify(T[c]);fai({dataset:{do:'remove:'+c+':'+id}});const tolta=!get(c,id);annulla(k);return [tolta,JSON.stringify(T[c])===prima]})})()`);
  expect(r).toEqual([[true, true], [true, true]]);
  expect(finto.arrivate.filter((a) => a.metodo === "DELETE")).toEqual([]);
});

test("due tocchi di fila nello stesso punto valgono per uno", async ({ page }) => {
  await apri(page, "prenotazioni");
  const b = (await page.locator(".ticketmain").first().boundingBox())!, x = b.x + b.width / 2, y = b.y + 20;
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);   // qui sotto adesso c'è il fondo scuro: senza la guardia la finestra si richiudeva
  await page.waitForTimeout(500);
  await expect(titolo(page)).toBeVisible();
  await page.touchscreen.tap(x, 20);
  await expect(page.locator("dialog[open]")).toHaveCount(0);
});

test("la X di «Modifica» riporta al biglietto, e dalla ricerca si torna alla ricerca", async ({ page }) => {
  await apri(page, "prenotazioni");
  await js(page, "details(T.books[0])");
  const nome = await titolo(page).textContent();
  await page.locator('dialog [data-do^="editbook:"]').click();
  await expect(titolo(page)).toHaveText("Modifica biglietto");
  await page.locator("dialog .dhead [data-do=close]").click();
  await expect(titolo(page)).toHaveText(nome!);
  await page.waitForTimeout(420);
  await page.locator("dialog .dhead [data-do=close]").click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  await js(page, "searchModal()");
  await page.locator("#query").fill("kyoto");
  await page.locator('#results [data-do^="ticket:"]').first().click();
  await page.waitForTimeout(420);
  await page.locator("dialog .dhead [data-do=close]").click();
  await expect(page.locator("#query")).toHaveValue("kyoto");
});

test("tornando in una pagina ritrovi il punto e il filtro; toccando la sua scheda si va in cima", async ({ page }) => {
  await apri(page, "prenotazioni");
  await page.locator('[data-do="bookfilter:train"]').click();
  await js(page, "scrollTo(0,200)");
  await page.locator('.tabs [data-do="go:plan"]').click();
  await page.locator('.tabs [data-do="go:book"]').click();
  expect(await js(page, "[scrollY,bookFilter]")).toEqual([200, "train"]);
  await js(page, "go('money')");
  await page.goBack();
  await expect.poll(() => js(page, "[nav,scrollY]")).toEqual(["book", 200]);
  await page.waitForTimeout(420);
  await page.locator('.tabs [data-do="go:book"]').click();
  await expect.poll(() => js(page, "scrollY")).toBe(0);
});

test("«Prenotato» resta sullo schermo dopo averlo cambiato", async ({ page }) => {
  await apri(page, "prenotazioni");
  await page.locator('#bookresults [data-do^="ticket:"]').first().click();
  const stato = page.locator("dialog .bookstate").first();
  await stato.click();
  await page.waitForTimeout(1000);
  expect(await stato.evaluate((e) => [getComputedStyle(e).opacity, e.getBoundingClientRect().width > 80])).toEqual(["1", true]);
});

test("in viaggio la giornata di oggi comincia da quello che deve ancora succedere, e dà la strada", async ({ page }) => {
  await apri(page, "panoramica", "2027-07-18T14:00:00+09:00");
  await page.locator('.tabs [data-do="go:map"]').click();
  await page.locator('[data-do="mpvista:giorno"]').click();
  await expect.poll(() => js(page, "mpOggiDavanti()&&mpAdesso().v.fine>=Date.now()")).toBe(true);
  await expect(page.locator('[data-do="mpvai"]')).toBeVisible();
});

test("un'attività nuova parte da quando finisce l'ultima del giorno", async ({ page }) => {
  await apri(page, "programma");
  expect(await js(page, "T.activities=[{id:'a',date:day,time:'09:00',until:'11:30',name:'A',kind:'visit'}],oraLibera(day)")).toBe("11:30");
  expect(await js(page, "T.activities[0].until='',oraLibera(day)")).toBe("10:00");
  expect(await js(page, "T.activities[0].time='23:30',oraLibera(day)")).toBe("");
  expect(await js(page, "T.activities=[],oraLibera(day)")).toBe("10:00");
});

test("un volo si salva con città, giorno e ore: compagnia e sigle si possono lasciare vuote", async ({ page }) => {
  const finto = await apri(page, "prenotazioni");
  await js(page, "bookingForm({},'flight')");
  for (const [n, v] of [["a", "Borgo Uno"], ["b", "Borgo Due"], ["dep", "10:00"], ["arr", "12:00"]]) await page.locator(`dialog [name=${n}]`).fill(v);
  await page.locator("dialog #edit").evaluate((f) => (f as HTMLFormElement).requestSubmit());
  await expect.poll(() => finto.arrivate.find((a) => a.metodo === "POST" && /bookings$/.test(a.url))?.corpo.title).toBe("Volo");
  await expect(page.locator(".flyticket, .ticketmain").filter({ hasText: "Borgo Uno" }).first()).toBeVisible();
});

test("una ricarica a metà non butta quello che stavi scrivendo; chiudendo il modulo non ne resta traccia", async ({ page }) => {
  await apri(page, "prenotazioni");
  await page.locator('[data-do="newbook"]').filter({ visible: true }).first().click();
  await page.waitForTimeout(420);
  await page.locator('dialog .tipi [data-k="train"]').click();
  await page.locator("dialog [name=a]").fill("Nara");
  await page.locator("dialog [name=b]").fill("Kobe");
  await page.locator("dialog [name=dep]").fill("09:10");
  await page.locator("dialog [name=booked]").evaluate((e) => (e as HTMLElement).click());
  page.on("dialog", (d) => void d.accept());
  await page.reload();
  await expect(titolo(page)).toHaveText("Nuovo biglietto");
  expect(await js(page, "['type','a','b','dep'].map(n=>$('#edit').elements[n].value).concat($('#edit').elements.booked.checked)")).toEqual(["train", "Nara", "Kobe", "09:10", false]);
  await page.locator("dialog .dhead [data-do=close]").click();
  await page.locator("dialog [data-do=scartamodifiche]").click();
  expect(await page.evaluate(() => sessionStorage.getItem("kippu-bozza"))).toBeNull();
});

test("nel Programma di oggi il fatto è spento e una sola cosa è la prossima; gli altri giorni no", async ({ page }) => {
  await apri(page, "programma", "2027-07-18T14:00:00+09:00");
  await js(page, "T.activities=[['09:00',''],['13:00','15:00'],['16:00','']].map(([time,until],i)=>({id:'p'+i,date:day,time,until,name:'Cosa '+i,kind:'visit'}));T.books=[];render()");
  expect(await js(page, "[...document.querySelectorAll('.event')].map(e=>[...e.classList].filter(c=>/fatto|adesso/.test(c)).join())")).toEqual(["ev-fatto", "ev-adesso", ""]);
  await js(page, "day=plus(day,1);T.activities.forEach(a=>a.date=day);render()");
  await expect(page.locator(".ev-fatto,.ev-adesso")).toHaveCount(0);
});

test("in viaggio il treno di oggi sta in «Oggi» e non si ripete sotto", async ({ page }) => {
  await apri(page, "panoramica", "2027-07-18T07:00:00+09:00");
  const r = await js<unknown[]>(page, "T.activities=[];T.books=[1,2].map(i=>({id:'t'+i,type:'train',name:'Treno '+i,a:'Kyoto',b:'Nara',date:'2027-07-18',end:'2027-07-18',dep:'0'+(7+i)+':00',arr:'0'+(7+i)+':40',zone:'Asia/Tokyo',toZone:'Asia/Tokyo',booked:true,files:[]}));render();[$('.og-cosa').textContent.includes('08:00'),$('.nextdeck').textContent.includes('Treno 1'),$('.nextdeck').textContent.includes('Treno 2')]");
  expect(r).toEqual([true, false, true]);
});

test("in tanti, «Nessuno» toglie tutte le spunte e «Tutti» le rimette", async ({ page }) => {
  await apri(page, "spese");
  await js(page, "for(let i=T.members.length;i<6;i++){T.members.push('P'+i);T.people.push({uid:'p'+i})};moneyForm()");
  const b = page.locator("#spTutti"), spunte = page.locator("dialog [name=parts]:checked");
  await expect(b).toHaveText("Nessuno");
  await b.click();
  await expect(spunte).toHaveCount(0);
  await expect(b).toHaveText("Tutti");
  await b.click();
  expect(await spunte.count()).toBeGreaterThan(4);
});

test("con la tastiera aperta un tocco solo su Salva basta: il campo non perde il cursore prima", async ({ page }) => {
  await apri(page, "programma");
  await page.getByRole("button", { name: "Aggiungi attività" }).first().click();
  await page.locator("#edit [name=name]").focus();
  const resta = await page.evaluate(() => !document.querySelector("dialog .redbtn")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })));
  expect(resta).toBe(true);
});
