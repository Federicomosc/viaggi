// I comportamenti chiesti dalla revisione di qualità (doc/qualita/registro.md), provati come li vede la persona
import { expect, test, type Page } from "@playwright/test";
import { serverFinto } from "./finto.ts";

const errori: string[] = [];
test.beforeEach(({ page }) => { errori.length = 0; page.on("pageerror", (e) => errori.push(e.message)); });
test.afterEach(() => expect(errori).toEqual([]));
test.use({ viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome" });

const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
const treno = (d: object = {}) => ({
  id: 22, type: "treno", title: "Shinkansen", date: "2027-07-18", end_date: "2027-07-18", depart_time: "08:05", arrive_time: "08:39", code: "T1", origin_city: "Osaka", destination_city: "Kyoto",
  prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo", ...d,
});
const visita = (id: number, title: string, date: string, time: string | null, end_time: string | null = null) =>
  ({ id, title, date, time, end_time, place: "Kyoto", category: "visita", transfer: null, booked: null, transfer_after: null, lat: 35, lng: 135.77 });
type Finto = Awaited<ReturnType<typeof serverFinto>>;
async function apri(page: Page, pagina = "panoramica", cambia: (f: Finto) => void = () => {}, ora?: string) {
  const finto = await serverFinto(page);
  cambia(finto);
  if (ora) await page.clock.install({ time: new Date(ora) });
  await page.goto(`/trips/7/${pagina}`);
  await page.locator(".stage").waitFor();
  return finto;
}
const fatte = (f: Finto, metodo: string, pezzo: string) => f.arrivate.filter((a) => a.metodo === metodo && a.url.includes(pezzo));

// ---- F01, F03: che cosa succede adesso, col telefono rimasto sull'ora di Roma
for (const [ora, titolo, testo] of [
  ["07:50", "Colazione", "Adesso"], ["08:05", "Treno Osaka – Kyoto", "In viaggio"], ["08:20", "Treno Osaka – Kyoto", "In viaggio"], ["08:40", "Museo", "Tra 20 min"],
]) test(`alle ${ora} di Tokyo la Home dice «${titolo}»`, async ({ page }) => {
  await apri(page, "panoramica", (f) => {
    f.viaggio.bookings = [treno()] as unknown as typeof f.viaggio.bookings;
    f.viaggio.activities = [visita(40, "Colazione", "2027-07-18", "07:00", "08:00"), visita(41, "Museo", "2027-07-18", "09:00", "10:00")];
  }, `2027-07-18T${ora}:00+09:00`);
  await expect(page.locator(".og-cosa")).toContainText(titolo);
  await expect(page.locator(".og-cosa")).toContainText(testo);
  await expect(page.locator(".og-ora")).toContainText(ora);
  await expect(page.locator(".og-ora")).toContainText("Tokyo");
});

test("allo scoccare del minuto la Home cambia da sola, e il fuso si può correggere", async ({ page }) => {
  await apri(page, "panoramica", (f) => { f.viaggio.bookings.push(treno() as never); }, "2027-07-18T08:03:50+09:00");
  await expect(page.locator(".og-cosa")).toContainText("Tra 2 min");
  await page.clock.runFor(80_000);
  await expect(page.locator(".og-cosa")).toContainText("In viaggio");
  await page.locator(".og-ora").click();
  await expect(page.locator("dialog")).toContainText("Lo dicono");
  await page.locator("dialog select[name=zona]").selectOption("Europe/Rome");
  await page.locator("dialog .redbtn").click();
  await expect(page.locator(".og-ora")).toContainText("01:05");
});

test("a viaggio finito la Home non cerca più il prossimo biglietto", async ({ page }) => {
  await apri(page, "panoramica", () => {}, "2027-07-25T10:00:00+09:00");
  await expect(page.locator(".finito")).toContainText("Viaggio concluso");
  await expect(page.locator(".today")).toHaveCount(0);
});

// ---- F13, UI-12: Annulla
test("due biglietti eliminati: ognuno ha il suo Annulla, e parte una sola eliminazione", async ({ page }) => {
  const finto = await apri(page, "prenotazioni", () => {}, "2027-07-10T09:00:00+02:00");
  await js(page, "for(const i of ['20','21'])fai({dataset:{do:'remove:books:'+i}})");
  await expect(page.locator("#annulla .recover")).toHaveCount(2);
  await page.clock.runFor(3000);
  await js(page, "toast('Un altro avviso')");
  await page.getByRole("button", { name: /Annulla: «Hotel Prova/ }).click();
  await expect(page.locator('#bookresults [data-coupon="21"]')).toBeVisible();
  await page.clock.runFor(12_000);
  await expect.poll(() => fatte(finto, "DELETE", "/bookings/").map((a) => a.url)).toEqual(["/api/bookings/20"]);
  // la carta d'imbarco non sparisce col biglietto: torna nei Documenti
  expect(await js(page, "T.docs.map(d=>d.name)")).toEqual(["carta-imbarco.pdf"]);
});

test("eliminato e poi riaperta l'app: si può ancora annullare, e al server non arriva niente", async ({ page }) => {
  const finto = await apri(page, "prenotazioni");
  await js(page, "fai({dataset:{do:'remove:books:20'}})");
  await expect(page.locator("#annulla .recover")).toBeVisible();
  await page.waitForTimeout(400);
  page.on("dialog", (d) => d.accept());
  await page.reload();
  await page.locator("#annulla .recover").click();
  await expect(page.locator('#bookresults [data-coupon="20"]')).toBeVisible();
  await page.waitForTimeout(9000);
  expect(fatte(finto, "DELETE", "/bookings/")).toEqual([]);
  expect(await js(page, "[T.docs.length,T.books.find(b=>b.id==='20').files.length]")).toEqual([0, 1]);
});

// ---- UI-09, UI-04, UI-02: i moduli
test("un modulo toccato non si chiude da solo", async ({ page }) => {
  const finto = await apri(page);
  await page.locator('.tabs [data-do="go:plan"]').click();
  await js(page, "activityForm()");
  await page.keyboard.press("Escape");
  await expect(page.locator("dialog")).toBeHidden();          // niente di scritto: si chiude subito
  await js(page, "activityForm()");
  await page.locator("dialog [name=name]").fill("Giardino");
  await page.keyboard.press("Escape");
  await expect(page.locator(".scarto")).toContainText("modifiche non salvate");
  await page.getByRole("button", { name: "Continua a modificare" }).click();
  await expect(page.locator("dialog [name=name]")).toHaveValue("Giardino");
  await page.goBack();                                          // anche il tasto Indietro del telefono
  await expect(page.locator(".scarto")).toBeVisible();
  await page.getByRole("button", { name: "Scarta modifiche" }).click();
  await expect(page.locator("dialog")).toBeHidden();
  await js(page, "activityForm()");
  await page.locator("dialog [name=name]").fill("Giardino");
  await page.locator("dialog .redbtn").click();
  await expect(page.locator("dialog")).toBeHidden();
  await expect(page.locator(".scarto")).toHaveCount(0);
  await expect.poll(() => fatte(finto, "POST", "/activities").length).toBe(1);
});

test("gli errori dicono quale campo, e il primo prende il cursore", async ({ page }) => {
  await apri(page, "prenotazioni");
  await js(page, "bookingForm({type:'train'})");
  await page.locator("dialog .redbtn").click();
  const storti = page.locator('dialog [aria-invalid="true"]');
  expect(await storti.count()).toBeGreaterThan(1);
  await expect(storti.first()).toBeFocused();
  for (const campo of await storti.all()) {
    const id = (await campo.getAttribute("aria-describedby"))!;
    await expect(page.locator(`[id="${id}"]`)).toHaveCount(1);
    expect((await page.locator(`[id="${id}"]`).innerText()).length).toBeGreaterThan(8);
  }
  const voci = page.locator("dialog .formerr button");
  await voci.nth(1).click();
  await expect(storti.nth(1)).toBeFocused();
  const prima = await storti.count();
  await storti.first().fill("Osaka");
  await expect(storti).toHaveCount(prima - 1);
});

test("due tocchi su Salva fanno una cosa sola, senza aspettare il timbro", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  const finto = await apri(page, "programma");
  await js(page, "bookingForm({type:'other',name:'Biglietto museo',b:'Osaka',date:'2027-07-17',end:'2027-07-17',dep:'10:00',arr:'11:00'})");
  const ms = await page.evaluate(() => new Promise<number>((ok) => {
    const d = document.querySelector("dialog")!, b = d.querySelector<HTMLElement>(".redbtn")!, da = performance.now();
    new MutationObserver(() => { if (!d.open) ok(performance.now() - da); }).observe(d, { attributes: true });
    b.click(); b.click();
  }));
  expect(ms).toBeLessThan(150);
  await page.waitForTimeout(900);
  expect(fatte(finto, "POST", "/bookings").length).toBe(1);
});

// ---- F08, F10: tappe e giornate
test("una tappa si sposta con la sua durata, e le visite solo se lo dici", async ({ page }) => {
  const finto = await apri(page, "programma");
  await js(page, "stopForm(T.stops[0])");
  await page.locator("dialog [name=start]").fill("2027-07-17");
  await expect(page.locator("dialog [name=end]")).toHaveValue("2027-07-19");
  await expect(page.locator(".conseguenze")).toContainText("Castello di Osaka");
  await expect(page.locator(".conseguenze")).toContainText("Non si spostano");
  await page.locator('.conseguenze label', { hasText: "Dotonbori" }).locator("input").uncheck();
  await page.locator('.conseguenze label', { hasText: "Castello" }).locator("input").check();
  await page.locator("dialog .redbtn").click();
  await expect.poll(() => js(page, "[T.stops[0].start,T.stops[0].end,get('activities','30').date,get('activities','31').date,get('books','21').date].join()")).toBe("2027-07-17,2027-07-19,2027-07-18,2027-07-17,2027-07-16");
  await page.locator("#annulla .recover").click();
  expect(await js(page, "[T.stops[0].start,T.stops[0].end,get('activities','30').date].join()")).toBe("2027-07-16,2027-07-18,2027-07-17");
  await expect.poll(() => fatte(finto, "PUT", "/stops/10").at(-1)?.corpo.start).toBe("2027-07-16");
  // una gita: arrivo e partenza lo stesso giorno, zero notti e nessun hotel da cercare
  await js(page, "stopForm({city:'Nara',start:'2027-07-18',end:'2027-07-18'})");
  await expect(page.locator("dialog [name=giornata]")).toBeVisible();
});

test("una visita cambia giorno senza perdere ora e luogo, e quel giorno non è più libero", async ({ page }) => {
  await apri(page, "programma", (f) => { f.viaggio.segni = [{ tipo: "libero", chiave: "2027-07-19", valore: "" }]; });
  await js(page, "spostaVisita(get('activities','30'))");
  await page.locator('[data-do="spostain:30:2027-07-19"]').click();
  expect(await js(page, "(x=>[x.date,x.time,x.place,T.daysOff.length].join())(get('activities','30'))")).toBe("2027-07-19,10:00,Osaka,0");
  await page.locator("#annulla .recover").click();
  expect(await js(page, "[get('activities','30').date,T.daysOff.join()].join()")).toBe("2027-07-17,2027-07-19");
});

// ---- F02: indicazioni
test("un posto preciso apre un percorso, una città sola si cerca", async ({ page }) => {
  await apri(page, "programma");
  const via = (x: string) => js(page, `portami(${x})`) as Promise<string>;
  expect(await via("get('activities','30')")).toContain("maps/dir/?api=1&destination=34.687%2C135.526");
  expect(await via("get('books','21')")).toContain("maps/dir/?api=1&destination=34.665%2C135.501");
  expect(await via("{name:'Passeggiata',place:'Osaka'}")).toContain("maps/search/?api=1&query=");
  const prima = await js(page, "portami({...get('books','20')},Date.parse('2027-07-15T05:00Z'))"), dopo = await js(page, "portami({...get('books','20')},Date.parse('2027-07-15T12:00Z'))");
  expect(prima).toMatch(/destination=Aeroporto%20MXP.*Vai alla partenza.*destination=Aeroporto%20KIX.*Vedi arrivo/s);
  expect(dopo).not.toContain("MXP");
});

// ---- F06: piani
test("comprato in un piano: di base vale per tutti, e la copia da prenotare sparisce", async ({ page }) => {
  await apri(page, "prenotazioni");
  await js(page, "K.creaPiani(T,{a:'Sole',b:'Pioggia'});T.books.push({id:'x1',type:'other',name:'Acquario',date:'2027-07-17',end:'2027-07-17',dep:'10:00',arr:'',b:'Osaka',booked:false,files:[]});K.salva(T);render()");
  expect(await js(page, "get('books','x1').piano")).toBe("b");
  await page.locator('#bookresults [data-do="bookstate:x1"]').click();
  await expect(page.locator("dialog")).toContainText("Vale per tutti i piani?");
  await page.getByRole("button", { name: "In tutti i piani" }).click();
  expect(await js(page, "[get('books','x1').piano===undefined,isBooked(get('books','x1'))].join()")).toBe("true,true");
  await js(page, "K.mostraPiano(T,'a')");
  expect(await js(page, "T.books.filter(b=>b.name==='Acquario').length")).toBe(1);
});

// ---- F07: su invito
test("chi non ha un invito lo sa prima di compilare", async ({ page }) => {
  await serverFinto(page);
  await page.route("**/api/me", (r) => r.fulfill({ headers: { "x-kippu": "1" }, json: { nome: "Bea", cognome: "", email: "b@test.it", tema: "chiaro", ammesso: false } }));
  await page.route("**/api/trips", (r) => r.fulfill({ headers: { "x-kippu": "1" }, json: [] }));
  await page.goto("/");
  await expect(page.locator(".stage")).toContainText("link d’invito");
  await page.locator('[data-do^="newtrip"]:visible').first().click();
  await expect(page.locator("dialog")).toContainText("Kippu è su invito");
  await expect(page.locator("dialog form")).toHaveCount(0);
});

// ---- F09: documenti
test("Documenti: i filtri contano anche i file dei biglietti", async ({ page }) => {
  await apri(page, "documenti", (f) => {
    const file = (id: number, nome: string, privato: boolean) => ({ ...f.viaggio.allegati[0], id, booking_id: null as unknown as number, nome, privato, titolare: "gruppo" as unknown as null });
    f.viaggio.allegati.push(file(81, "Passaporto.pdf", true), file(82, "Guida.pdf", false));
  });
  expect(await js(page, "records().map(d=>d.name+':'+d.priv).sort().join()")).toBe("Guida.pdf:false,Passaporto.pdf:true,carta-imbarco.pdf:false");
  expect(await js(page, "docScope='shared';[docList().includes('carta-imbarco'),docList().includes('Guida.pdf'),docList().includes('Passaporto')].join()")).toBe("true,true,false");
  expect(await js(page, "docScope='all';docFind='privato';[docList().includes('carta-imbarco'),docList().includes('Passaporto')].join()")).toBe("false,true");
});

// ---- F11, F12, F15: valigia
const cosa = (id: number, text: string, member_id: number | null = null) => ({ id, text, done: 0, member_id, category: "altro" });
test("al ritorno una spunta cambia un solo oggetto, anche con lo stesso nome o in giapponese", async ({ page }) => {
  const finto = await apri(page, "valigia", (f) => { f.viaggio.checklist = [cosa(1, "Torcia", 1), cosa(2, "Torcia"), cosa(3, "傘"), cosa(4, "財布"), cosa(5, "切符")] as never; }, "2027-07-20T10:00:00+09:00");
  const fatti = () => page.locator('.vl-cosa.fatto [data-do^="vritorno:"]').evaluateAll((l) => l.map((e) => (e as HTMLElement).dataset.do));
  for (const id of ["1", "3"]) await page.locator(`[data-do="vritorno:${id}"]`).click();
  expect(await fatti()).toEqual(["vritorno:1", "vritorno:3"]);
  await js(page, "(x=>{x.name='Torcia grande'})(get('pack','1'));T.pack.reverse();save('')");
  expect((await fatti()).sort()).toEqual(["vritorno:1", "vritorno:3"]);
  await expect.poll(() => finto.arrivate.filter((a) => a.corpo.tipo === "risolto").map((a) => a.corpo.chiave).sort()).toEqual(["val-r-0-1", "val-r-0-3"]);
});

test("le date impossibili restano testo, e si dice", async ({ page }) => {
  await apri(page, "valigia");
  const quando = (t: string) => js(page, `scadenza({id:'z',name:${JSON.stringify(t)}})`);
  expect([await quando("Pagare entro il 31 febbraio"), await quando("Pagare entro il 31 aprile"), await quando("Pagare entro il 29 febbraio"), await quando("Pagare entro il 10 giugno"), await quando("Pagare entro il 20 dicembre")]).toEqual(["", "", "", "2027-06-10", "2026-12-20"]);
  expect(await js(page, "spiega({id:'z',name:'Pagare entro il 31 febbraio'},conosco()).nota")).toContain("31 febbraio non esiste");
});

test("previsioni e anno scorso restano separati", async ({ page }) => {
  await serverFinto(page);
  const giorni = (da: string, a: string) => { const l: string[] = []; for (let d = Date.parse(da); d <= Date.parse(a); d += 864e5) l.push(new Date(d).toISOString().slice(0, 10)); return l; };
  await page.route("https://*.open-meteo.com/**", (r) => {
    const u = new URL(r.request().url()), time = giorni(u.searchParams.get("start_date")!, u.searchParams.get("end_date")!), storico = u.hostname.startsWith("archive");
    return r.fulfill({ json: u.searchParams.get("latitude")!.split(",").map(() => ({ daily: { time, temperature_2m_max: time.map(() => 30), temperature_2m_min: time.map(() => 20), precipitation_sum: time.map(() => (storico ? 9 : 0)) } })) });
  });
  // il 3 luglio si prevede fino al 18: Osaka tutta, Kyoto a metà
  await page.clock.install({ time: new Date("2027-07-03T09:00:00+02:00") });
  await page.goto("/trips/7/valigia");
  const schede = page.locator(".vl-meteo .vl-striscia > div");
  await expect(schede).toHaveCount(3);
  await expect(schede.nth(0)).toContainText(/Osaka.*Asciutto.*Previsto/s);
  await expect(schede.nth(1)).toContainText(/Kyoto.*Asciutto.*Previsto/s);
  await expect(schede.nth(2)).toContainText(/Kyoto.*2 giorni di pioggia.*Anno scorso/s);
});

test("incollare una mail non manda niente finché non tocchi Leggi", async ({ page }) => {
  const finto = await apri(page);
  await page.locator("#incolla").fill("Gentile cliente, la sua prenotazione PROVA");
  await page.locator('[data-do="leggimail"]').click();
  await expect(page.locator("dialog")).toContainText("Gemini");
  await page.waitForTimeout(300);
  expect(finto.arrivate).toEqual([]);
});

test("senza cambio una spesa resta fuori dai totali, e si dice", async ({ page }) => {
  await apri(page, "spese", (f) => {
    f.viaggio.spese.spese = [{ id: 1, titolo: "Ramen", categoria: "cibo", data: "2027-07-16", importo: 1600, valuta: "JPY", divisione: "uguale", cambio_del: "2027-07-16", creata_da: "io", pagata: true, pagatori: [{ uid: "io", importo: 1600 }], quote: [{ uid: "io", valore: 1, importo: 1600 }] }] as never;
  });
  await expect(page.locator("main")).toContainText("Non conosco il cambio di JPY");
  expect(await js(page, "totalPaid()")).toBe(0);
});

test("i conti tornano al centesimo: 1600 yen in tre, un rimborso, e 10 euro in tre", async ({ page }) => {
  await apri(page, "spese");
  await js(page, "T.members=['Ada','Bea','Cleo'];T.target=0;T.saldi=[];T.money=[{id:'1',name:'Ramen',cat:'Cibo',data:'2027-07-16',paid:true,value:1600,cur:'JPY',rate:160,who:0,parts:[0,1,2]}]");
  // 10 € in tre: 3,34 + 3,33 + 3,33. Il centesimo che avanza resta a chi viene prima, e il totale fa sempre zero
  expect(await js(page, "balance()")).toEqual([6.66, -3.33, -3.33]);
  await js(page, "T.saldi=[{id:'s',da:1,a:0,value:3.33,cur:'EUR',rate:1,data:'2027-07-17'}]");
  expect(await js(page, "balance()")).toEqual([3.33, 0, -3.33]);
  expect(await js(page, "[spartisci(1000,[1,1,1]),spartisci(1,[1,1,1]),spartisci(1000,[2,1])]")).toEqual([[334, 333, 333], [1, 0, 0], [667, 333]]);
});

test("un invito scaduto lo dice, e non lascia bloccati", async ({ page }) => {
  await serverFinto(page);
  await page.route("**/api/inviti/**", (r) => r.fulfill({ status: 410, headers: { "x-kippu": "1" }, json: { error: "Questo invito è scaduto. Chiedi un link nuovo a chi ti ha invitato." } }));
  await page.goto("/invito/abcdefghijkl");
  await expect(page.locator(".accesso")).toContainText("scaduto");
  await page.getByRole("button", { name: "Vai ai tuoi viaggi" }).click();
  await expect(page.locator(".stage")).toBeVisible();
});

// ---- UI-07: la striscia non copre niente
for (const [larga, alta] of [[320, 640], [390, 844], [1440, 900]])
  test(`la striscia senza rete occupa il suo posto, a ${larga} px`, async ({ page }) => {
    await page.setViewportSize({ width: larga, height: alta });
    await apri(page, "programma");
    await page.route("**/api/**", (r) => r.abort());
    await js(page, "upsert('activities',{...get('activities','30'),name:'Castello'},'Fatto')");
    await expect(page.locator("#offline")).toContainText("1 modifica da inviare");
    const striscia = (await page.locator("#offline").boundingBox())!;
    for (const [azione, dove] of [["search", ".topbar"], ["notifications", ".topbar"], ["go:map", larga > 860 ? ".sidebar" : ".tabs"]]) {
      const b = page.locator(`${dove} [data-do="${azione}"]`).first();
      if (!(await b.count())) continue;
      expect((await b.boundingBox())!.y).toBeGreaterThanOrEqual(striscia.height - 1);
      await b.click({ trial: true });
    }
    await page.locator('[data-do="riprova"]').click({ trial: true });
  });

// ---- 10.3: ogni pagina, a ogni misura, senza uscire dallo schermo
const PAGINE = ["panoramica", "programma", "mappa", "prenotazioni", "spese", "valigia", "documenti"];
for (const [w, h, testo] of [[320, 640, 1], [360, 800, 1], [390, 844, 2], [768, 1024, 1], [844, 390, 1], [1440, 940, 1]])
  test(`${w}×${h}${testo > 1 ? ", testo al 200%" : ""}: niente esce dallo schermo`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await apri(page, "panoramica", (f) => { f.viaggio.stops[1].city = "京都駅 八条口 Kawaguchiko-Fujiyoshida"; f.viaggio.bookings.push(treno({ origin_city: "Shin-Fujikawaguchikomachi", title: "Limited Express Fuji Excursion 京都駅" }) as never); });
    if (testo > 1) await page.addStyleTag({ content: `html{font-size:${testo * 100}%}` });
    const guai: string[] = [];
    for (const p of PAGINE) {
      await js(page, `go(${JSON.stringify({ panoramica: "home", programma: "plan", mappa: "map", prenotazioni: "book", spese: "money", valigia: "bag", documenti: "docs" }[p])},true)`);
      await page.waitForTimeout(120);
      guai.push(...await page.evaluate((nome) => {
        const l: string[] = [], largo = document.documentElement.clientWidth;
        if (document.documentElement.scrollWidth > largo + 1) l.push(`${nome}: la pagina è larga ${document.documentElement.scrollWidth} su ${largo}`);
        // quello che sta dentro una striscia che scorre può uscire; il resto no
        const scorre = (e: Element | null): boolean => !!e && e !== document.body && (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(e).overflowX) || scorre(e.parentElement));
        for (const b of document.querySelectorAll<HTMLElement>("#app button,#app a,#app input")) {
          const r = b.getBoundingClientRect();
          if (r.width && getComputedStyle(b).visibility !== "hidden" && (r.right > largo + 1 || r.left < -1) && !scorre(b.parentElement)) l.push(`${nome}: esce ${b.dataset.do ?? b.tagName} (${Math.round(r.left)}–${Math.round(r.right)})`);
        }
        for (const v of document.querySelectorAll<HTMLElement>(".tabs .navitem")) {
          const r = v.getBoundingClientRect(), t = v.querySelector("span")!.getBoundingClientRect();
          if (r.width && (t.right > innerWidth + 1 || t.left < -1 || parseFloat(getComputedStyle(v).fontSize) < 12)) l.push(`${nome}: voce «${v.textContent!.trim()}» ${getComputedStyle(v).fontSize} ${Math.round(t.left)}–${Math.round(t.right)}`);
        }
        return l;
      }, p));
    }
    expect([...new Set(guai)]).toEqual([]);
  });

test("con meno movimento le frecce scorrono subito", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await apri(page);
  const comportamenti = await page.evaluate(() => {
    const visti: unknown[] = [], vera = Element.prototype.scrollBy;
    Element.prototype.scrollBy = function (this: Element, o?: ScrollToOptions | number) { visti.push((o as ScrollToOptions).behavior); return vera.call(this, o as unknown as number, 0); } as typeof vera;
    document.querySelectorAll<HTMLElement>('[data-do="next"]').forEach((b) => b.click());
    return visti;
  });
  expect(comportamenti.every((c) => c === "instant")).toBe(true);
});

// ---- Quello che scrive un compagno resta testo, dovunque compaia
test("nomi scritti per fare danni restano testo in ogni pagina e finestra", async ({ page }) => {
  const m = `<img src=x onerror="window.colpito=1">"'>`;
  await apri(page, "panoramica", (f) => {
    const v = f.viaggio;
    v.trip.name = m; v.stops[0].city = m; v.members.push({ id: 2, uid: "bea", name: m, creatore: false });
    v.bookings.push(treno({ title: m, code: m, origin_city: m, destination_city: m, posto: m, note: m, prenotato: false }) as never);
    Object.assign(v.bookings[1], { title: m, place: m, note: m });
    Object.assign(v.activities[0], { title: m, place: m, transfer: m, booked: m });
    v.allegati[0].nome = m + ".pdf"; v.idee[0].nome = m;
    v.checklist = [{ id: 1, text: m + " entro il 31 febbraio", done: 0, member_id: null, category: "altro" }] as never;
    v.spese.persone.push({ uid: "bea", name: m });
    v.spese.spese = [{ id: 1, titolo: m, categoria: "cibo", data: "2027-07-16", importo: 1600, valuta: "JPY", divisione: "uguale", cambio_del: "2027-07-16", creata_da: "io", pagata: true, pagatori: [{ uid: "io", importo: 1600 }], quote: [{ uid: "io", valore: 1, importo: 1600 }] }] as never;
  }, "2027-07-17T09:00:00+09:00");
  for (const p of ["home", "plan", "map", "book", "money", "bag", "docs", "trips"]) await js(page, `go('${p}',true)`);
  for (const apre of ["stopForm(T.stops[0])", "activityForm(T.activities[0])", "bookingForm(T.books[2])", "moneyForm(T.money[0])", "spostaVisita(T.activities[0])", "selectDay('2027-07-17');spostaGiorno()", "invite()", "prontoUI()", "titoli({...T.books[0],files:[...T.books[0].files,...T.books[0].files]})", "pianiConferma(T.books[2])", "confermaPiano()", "fai({dataset:{do:'ticket:22'}})", "fai({dataset:{do:'remove:books:22'}})"]) {
    await js(page, `try{${apre}}catch(e){if(!/undefined|null/.test(e.message))throw e}`);
    await page.waitForTimeout(40);
    await js(page, "modal.open&&close()");
  }
  expect(await js(page, "[window.colpito,document.querySelectorAll('img[src=x]').length].join()")).toBe(",0");
});

// ---- UI-11: quanto risponde davvero al tocco ogni comando, non quanto si vede
test("sul telefono ogni comando in vista ha almeno 44 px da toccare", async ({ page }) => {
  await apri(page, "panoramica", () => {}, "2027-07-10T09:00:00+02:00");
  const piccoli: string[] = [];
  for (const p of ["home", "plan", "map", "book", "money", "bag", "docs"]) {
    await js(page, `go('${p}',true);scrollTo(0,0)`);
    await page.clock.runFor(400);
    piccoli.push(...await page.evaluate((nome) => [...document.querySelectorAll<HTMLElement>("#app button,#app a")].flatMap((e) => {
      const r = e.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (!r.width || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !e.contains(document.elementFromPoint(x, y))) return [];   // sotto la barra: basta scorrere
      const lungo = (dx: number, dy: number) => { let k = 0; while (k < 30 && e.contains(document.elementFromPoint(x + dx * k, y + dy * k))) k++; return k - 1; };
      const w = r.width >= 44 ? 44 : lungo(1, 0) + lungo(-1, 0) + 1, h = r.height >= 44 ? 44 : lungo(0, 1) + lungo(0, -1) + 1;
      return w < 43 || h < 43 ? [`${nome}: ${e.dataset.do} ${w}×${h}`] : [];
    }), p));
  }
  expect(piccoli).toEqual([]);
});

// ---- UI-06: quello che si vede acceso è acceso anche per chi ascolta, prima e dopo il tocco
test("filtri, viste e tema: lo stato attivo è detto, non solo colorato", async ({ page }) => {
  await apri(page, "panoramica", () => {}, "2027-07-10T09:00:00+02:00");
  const storti = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".filters,.modebar,.typeStrip,.schede,.tipi")].flatMap((g) => {
    const b = [...g.querySelectorAll<HTMLElement>("button")], acceso = (e: HTMLElement) => ["current", "on"].some((c) => e.classList.contains(c));
    return b.filter((e) => !e.hasAttribute("aria-pressed") && !e.hasAttribute("aria-current") && !e.hasAttribute("aria-selected") || acceso(e) && e.getAttribute("aria-pressed") === "false" || !acceso(e) && b.some(acceso) && e.getAttribute("aria-pressed") === "true").map((e) => `${g.className}: ${e.dataset.do ?? e.textContent}`);
  }));
  const visti: string[] = [];
  for (const p of ["home", "plan", "map", "book", "money", "bag", "docs"]) {
    await js(page, `go('${p}',true)`);
    visti.push(...await storti());
    for (const g of await page.locator(".filters button,.modebar button,.typeStrip button").all()) {
      if (!(await g.isVisible().catch(() => false))) continue;
      await g.click();
      visti.push(...await storti());
      break;
    }
  }
  await js(page, "settings('tu')");
  visti.push(...await storti());
  expect([...new Set(visti)]).toEqual([]);
});
