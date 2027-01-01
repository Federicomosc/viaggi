// Le correzioni della revisione indipendente del 23/12/2026 (doc/qualita/correzioni-mirate.md), una per una, col server e il postino veri.
// Ogni prova qui dentro falliva sul codice di prima: niente attese a tempo, si trattengono le risposte e si guarda che cosa resta scritto
import { expect, test, type Page } from "@playwright/test";
import { banco, cambia, code, copie, d, daCapo, daInviare, entra, js, mettiCoda, nuovaVisita, postino, riapri, scatole, secondoViaggio, sql, testoCopia, tuttoInviato, visite, datiViaggio } from "./banco.ts";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

// ---- Q01
test("Q01: Ada toglie l'ora, Bea la cambia: si chiede, si rimanda, resta dopo la riapertura, e alla fine vedono tutti lo stesso", async ({ browser }) => {
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const ada = await entra(ca, "ada"), bea = await entra(cb, "bea");
  const ora = (p: Page) => js(p, `T.activities.find(a=>a.id==='${d.visita}').time`), nelDb = async () => (await sql("SELECT time FROM activities WHERE id = ?", d.visita))[0].time;
  await cb.setOffline(true);
  await cambia(bea, { time: "11:00" });
  await cambia(ada, { time: "" });
  await tuttoInviato(ada);
  expect(await nelDb()).toBeNull();
  await cb.setOffline(false);
  await expect(bea.locator("dialog")).toContainText("Ci sono due versioni di questa modifica");
  await expect(bea.locator("dialog table")).toContainText("Orario rimosso");
  await expect(bea.locator("dialog table")).toContainText("11:00");
  const scritte = (await banco({})).arrivate.length;
  await bea.locator('dialog [data-do^="dopo:"]').click();
  await bea.goto(`/trips/${d.viaggio}/programma`);
  await expect(bea.locator("#offline")).toContainText("Ci sono due versioni");
  expect([await nelDb(), (await banco({})).arrivate.length]).toEqual([null, scritte]);   // finché non sceglie non parte più niente
  if (!(await bea.locator("dialog[open]").count())) await bea.locator('[data-do="conflitti"]').click();
  await bea.locator('dialog [data-do^="scelgo:mia:"]').click();
  await expect.poll(nelDb).toBe("11:00");
  for (const p of [ada, bea]) await expect.poll(async () => { await p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); return ora(p); }, { timeout: 15_000 }).toBe("11:00");
  await ca.close();
  await cb.close();
});

// ---- Q02
const compila = async (page: Page, nome: string) => { await js(page, "tripForm(true)"); await datiViaggio(page, nome); };
const bottone = (page: Page) => page.locator("dialog .redbtn").last();
const nuovi = async () => ({
  viaggi: (await sql("SELECT name FROM trips WHERE name <> 'Giappone vero' ORDER BY id")).map((r) => r.name),
  persone: (await sql("SELECT count(*)::int AS n FROM members m JOIN trips t ON t.id = m.trip_id WHERE t.name <> 'Giappone vero'"))[0].n,
  richieste: (await sql("SELECT count(*)::int AS n FROM richieste WHERE chiave LIKE '%:trips:%'"))[0].n,
});
const post = async () => (await banco({})).codici;

for (const guasto of ["la rete cade", "il server risponde 503"] as const) test(`Q02: creato ma non aperto (${guasto}): si ritenta solo l'apertura`, async ({ context }) => {
  const page = await entra(context);
  await banco({ guasto: { indirizzo: "/tutto$", stato: guasto === "la rete cade" ? 0 : 503, corpo: '{"error":"Riprova"}' } });
  await compila(page, "Lisbna");
  await bottone(page).dblclick();
  await expect(page.locator("dialog [role=alert]").first()).toContainText("Viaggio creato. Riprova ad aprirlo");
  await expect(bottone(page)).toHaveText("Riprova ad aprire");
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Lisbna"], persone: 1, richieste: 1 }, 1]);
  await page.locator("dialog [name=name]").fill("Lisbona");   // intanto si accorge dell'errore di battitura
  await banco({ guasto: null });
  await bottone(page).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".stage")).toContainText("Lisbona");
  await tuttoInviato(page);
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Lisbona"], persone: 1, richieste: 1 }, 1]);
});

test("Q02: chiusa l'app prima di aprirlo, il viaggio è nell'elenco e non se ne crea un altro; quello che ha cambiato un altro resta", async ({ context }) => {
  const page = await entra(context);
  await banco({ guasto: { indirizzo: "/tutto$", stato: 503 } });
  await compila(page, "Porto");
  await bottone(page).click();
  await expect(page.locator("dialog [role=alert]").first()).toContainText("Viaggio creato");
  await page.close();
  await sql("UPDATE trips SET name = 'Porto e Lisbona' WHERE name = 'Porto'");   // dall'altro telefono
  await banco({ guasto: null });
  const di = await context.newPage();
  await di.goto("/trips");
  await expect(di.locator(".stage")).toBeVisible();
  const id = Number((await sql("SELECT id FROM trips WHERE name = 'Porto e Lisbona'"))[0].id);
  await js(di, `goTrip('${id}')`);
  await expect(di.locator(".stage")).toContainText("Porto e Lisbona");
  await tuttoInviato(di);
  expect([await nuovi(), (await post()).length]).toEqual([{ viaggi: ["Porto e Lisbona"], persone: 1, richieste: 1 }, 1]);
  expect(await di.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("kippu-creazioni")).map((k) => localStorage[k]))).toEqual([]);   // finita l'operazione non resta niente
});

test("Q02: risposta persa e app chiusa: alla riapertura si riprende la stessa operazione, o se ne vuole un'altra uguale", async ({ context }) => {
  let page = await entra(context);
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Berlino");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await page.close();
  await banco({ perdi: true });
  page = await context.newPage();
  await page.goto("/trips");
  await expect(page.locator("dialog")).toContainText("Berlino");
  await page.locator('dialog [data-do^="riprendicrea:"]').click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect(page.locator(".stage")).toContainText("Berlino");
  let codici = await post();
  expect([await nuovi(), codici.length, new Set(codici).size]).toEqual([{ viaggi: ["Berlino"], persone: 1, richieste: 1 }, 2, 1]);
  // Persa di nuovo, ma stavolta ne vuole davvero un altro con lo stesso nome e le stesse date
  await banco({ barriera: { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" } });
  await compila(page, "Berlino");
  await bottone(page).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await banco({ perdi: true });
  await expect(page.locator("dialog [role=alert]").first()).toContainText(/rete|offline/i);
  await js(page, "close()");
  await js(page, "tripForm(true)");
  await page.locator('dialog [data-do^="creaaltro"]').click();
  await datiViaggio(page, "Berlino");
  await bottone(page).click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  codici = await post();
  expect([await nuovi(), new Set(codici).size]).toEqual([{ viaggi: ["Berlino", "Berlino", "Berlino"], persone: 3, richieste: 3 }, 3]);
});

// ---- Q04
const dettagli = () => [`/api/trips/${d.viaggio}/tutto`, ...d.file.map((f) => `/api/allegati/${f}`)];
const fermo = (n = 1) => expect.poll(async () => (await banco({})).fermi).toBeGreaterThanOrEqual(n);
// Bea ha tutti e due i viaggi sul telefono, e guarda il primo
async function dueViaggi(page: Page) {
  const corea = await secondoViaggio(), sue = [`/api/trips/${corea.id}/tutto`, `/api/allegati/${corea.file}`];
  await page.goto(`/trips/${corea.id}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(() => copie(page, "bea"), { timeout: 15_000 }).toEqual(expect.arrayContaining(sue));
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(() => testoCopia(page, "/api/trips", "bea")).toContain("Corea");
  return { ...corea, sue };
}
// Il viaggio non c'è più da nessuna parte, e l'altro sì: scritto sul dispositivo, e poi davvero, senza rete
async function sparito(page: Page, corea: { id: number; sue: string[] }, chi = "bea") {
  await expect.poll(async () => (await copie(page, chi)).filter((u) => dettagli().includes(u) || u.startsWith(`/api/trips/${d.viaggio}/`))).toEqual([]);
  expect((await code(page)).filter((k) => k.startsWith(`kippu-sospeso-${chi}-${d.viaggio}`))).toEqual([]);
  expect(await testoCopia(page, "/api/trips", chi)).not.toContain("Giappone vero");
  expect(await testoCopia(page, "/api/trips", chi)).toContain("Corea");
  expect(await copie(page, chi)).toEqual(expect.arrayContaining(corea.sue));
  await banco({ giu: true });
  const di = await page.context().newPage();
  await di.goto(`/trips/${d.viaggio}/programma`);
  await expect(di.locator(".stage")).toBeVisible();
  expect(await js(di, "KIPPU.stato.trips.map(t=>t.name)")).toEqual(["Corea"]);
  expect(await js(di, `KIPPU.file({id:'${corea.sue[1].split("/").pop()}'}).then(b=>b.text())`)).toBe("%PDF-1.4 corea");
  await banco({ giu: false });
}
for (const cosa of ["il dettaglio", "un titolo"] as const) for (const come of ["esce dal viaggio", "lo elimina", "viene tolta"] as const)
  test(`Q04: ${come} mentre arriva ${cosa}: la risposta in ritardo non riporta niente`, async ({ context }) => {
    const chi = come === "lo elimina" ? "ada" : "bea", page = await entra(context, chi);
    const corea = chi === "bea" ? await dueViaggi(page) : await (async () => {
      const c = await secondoViaggio();
      await page.goto(`/trips/${c.id}/programma`);
      await expect.poll(() => copie(page), { timeout: 15_000 }).toEqual(expect.arrayContaining([`/api/trips/${c.id}/tutto`, `/api/allegati/${c.file}`]));
      await page.goto(`/trips/${d.viaggio}/programma`);
      await expect(page.locator(".stage")).toBeVisible();
      return { ...c, sue: [`/api/trips/${c.id}/tutto`, `/api/allegati/${c.file}`] };
    })();
    await js(page, `localStorage.setItem('kippu-calendario-${d.viaggio}','week')`);
    const altra = await riapri(context);   // una seconda scheda sullo stesso viaggio: è lei che aspetta la risposta
    await banco({ barriera: { metodo: "GET", indirizzo: cosa === "un titolo" ? `/allegati/${d.file[0]}$` : `/trips/${d.viaggio}/tutto$`, quando: "dopo" } });
    await altra.evaluate(([c, u]) => { (0, eval)(c === "un titolo" ? `KIPPU.salvaCopia({id:'${u}'},T)` : "KIPPU.preparaDati(T)"); }, [cosa, String(d.file[0])]).catch(() => {});
    await fermo();
    if (come === "viene tolta") { await sql("DELETE FROM members WHERE uid = 'bea' AND trip_id = ? RETURNING id", d.viaggio); await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }); }
    else await js(page, come === "lo elimina" ? "KIPPU.eliminaViaggio(T).then(dopoAddio)" : "KIPPU.togli(T,T.people[0].id).then(dopoAddio)");
    await expect.poll(() => js(page, "KIPPU.stato.trips.map(t=>t.name)").catch(() => null)).toEqual(["Corea"]);
    await expect.poll(async () => (await copie(page, chi)).filter((u) => dettagli().includes(u))).toEqual([]);
    await banco({ libera: true });
    await page.waitForURL((u) => !u.pathname.startsWith(`/trips/${d.viaggio}/`));   // l'app torna all'elenco da sola: prima di leggere si aspetta che ci sia arrivata
    await expect(page.locator(".stage")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate((v) => Object.keys(localStorage).filter((k) => /vista|fuso|piano/.test(k) && k.endsWith(`-${v}`)), String(d.viaggio))).toEqual([]);
    await sparito(page, corea, chi);
  });

test("Q04: tolta ad app chiusa, con bozze vecchie di altre schede: vanno via tutte. Con un guasto o un elenco vecchio invece restano", async ({ context }) => {
  let page = await entra(context, "bea");
  const corea = await dueViaggi(page);
  await context.setOffline(true);
  await cambia(page, { place: "Nara" });
  await daInviare(page, 1);
  const [mia] = await code(page);
  await mettiCoda(page, mia, `kippu-sospeso-bea-${d.viaggio}`);               // il formato di una volta, senza scheda
  await mettiCoda(page, mia, `kippu-sospeso-bea-${d.viaggio}~scheda-chiusa`);
  await mettiCoda(page, mia, `kippu-sospeso-ada-${d.viaggio}~scheda-chiusa`);   // di un'altra persona: non si tocca
  await page.close();
  await context.setOffline(false);
  await banco({ barriera: { metodo: "PUT", indirizzo: "/activities/", quando: "prima" }, guasto: { indirizzo: "^/api/trips$", stato: 503 } });
  await sql("DELETE FROM members WHERE uid = 'bea' AND trip_id = ? RETURNING id", corea.id);   // l'elenco vero cambierebbe, ma non arriva
  page = await riapri(context);
  await fermo();
  expect((await code(page)).filter((k) => k.startsWith("kippu-sospeso-bea-")).length).toBeGreaterThanOrEqual(1);
  expect(await js(page, "KIPPU.stato.trips.map(t=>t.name).sort()")).toEqual(["Corea", "Giappone vero"]);
  await page.close();
  await sql("INSERT INTO members (trip_id, uid) VALUES (?, 'bea') RETURNING id", corea.id);
  await sql("DELETE FROM members WHERE uid = 'bea' AND trip_id = ? RETURNING id", d.viaggio);
  await banco({ perdi: true, guasto: null });
  page = await context.newPage();
  await page.goto("/");
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(async () => (await code(page)).filter((k) => k.startsWith("kippu-sospeso-bea-"))).toEqual([]);
  expect(await code(page)).toEqual([`kippu-sospeso-ada-${d.viaggio}~scheda-chiusa`]);
  await sparito(page, corea);
});

test("Q04: esce da una scheda mentre l'altra scarica, e rientra subito: il vecchio lavoro non entra nella sessione nuova, né in quella di un altro", async ({ context }) => {
  for (const dopo of ["ada", "bea"]) {
    const page = await entra(context), altra = await riapri(context), marca = `%PDF-1.4 vecchio ${dopo}`;
    await banco({ guasto: { indirizzo: `/allegati/${d.file[0]}$`, stato: 200, tipo: "application/pdf", corpo: marca }, barriera: { metodo: "GET", indirizzo: `/allegati/${d.file[0]}$`, quando: "dopo" } });
    // Lo scaricamento è già partito e nessuno lo ferma: come in una scheda che il telefono ha messo a dormire
    await altra.evaluate((u) => { window.addEventListener("beforeunload", (e) => e.preventDefault()); void (0, eval)(`KIPPU.salvaCopia({id:'${u}'},T)`); }, String(d.file[0]));
    await fermo();
    await banco({ guasto: null, barriera: null });   // la risposta vecchia è già pronta e aspetta; chi rientra deve ricevere quelle vere
    await js(page, "void KIPPU.esci()");
    await expect.poll(() => scatole(page).catch(() => null)).toEqual([]);
    await page.close();
    await altra.evaluate(async () => { await caches.keys(); }).catch(() => {});
    const di = await context.newPage();
    await di.addInitScript((c) => { localStorage.setItem("prova-chi", c); localStorage.removeItem("prova-uscito"); }, dopo);
    await di.goto("/");
    await expect(di.locator(".stage")).toBeVisible();
    await expect.poll(() => scatole(di)).toEqual([`kippu-dati-${dopo}`]);
    expect((await banco({ libera: true })).fermi).toBe(0);
    await di.waitForTimeout(500);   // il tempo di arrivare, e di scrivere se potesse
    await expect.poll(() => copie(di, dopo), { timeout: 15_000 }).toEqual(expect.arrayContaining(dettagli()));
    expect(await testoCopia(di, `/api/allegati/${d.file[0]}`, dopo)).toBe("%PDF-1.4 titolo 1");
    expect(await scatole(di)).toEqual([`kippu-dati-${dopo}`]);
    await altra.close({ runBeforeUnload: false });
    await di.close();
    await context.clearCookies();
  }
});

// ---- Q07
const ESTRANEE = [[404, "text/html", "<h1>404: NOT_FOUND</h1>"], [404, "text/plain", "The page could not be found"], [404, "application/json", '{"error":{"code":"404","message":"Not found"}}'],
  [410, "application/json", '{"error":"DEPLOYMENT_DELETED"}'], [200, "text/html", "<h1>Accetta le condizioni del Wi-Fi</h1>"], [200, "application/json", '{"ok":true}'], [503, "application/json", '{"error":"occupato"}']] as const;
test("Q07: una risposta che non è di Kippu non tocca le copie e non diventa il viaggio, che arrivi subito o dopo i 4 secondi", async ({ context }) => {
  test.setTimeout(60_000);
  let page = await entra(context);
  const prima = await testoCopia(page, `/api/trips/${d.viaggio}/tutto`);
  for (const [stato, tipo, corpo] of ESTRANEE) {
    await banco({ guasto: { indirizzo: "^/api/", stato, tipo, corpo } });
    await page.goto(`/trips/${d.viaggio}/programma`);
    await expect(page.locator(".stage"), `${stato} ${tipo}`).toBeVisible();
    expect([await js(page, "T.name"), await testoCopia(page, `/api/trips/${d.viaggio}/tutto`), (await copie(page)).filter((u) => dettagli().includes(u)).length], `${stato} ${tipo}`).toEqual(["Giappone vero", prima, 4]);
  }
  // Una modifica «accettata» da una pagina qualunque non è arrivata
  await banco({ guasto: { metodo: "PUT", indirizzo: "^/api/", stato: 200, tipo: "application/json", corpo: "{}" } });
  await cambia(page, { place: "Nara" });
  await daInviare(page, 1);
  await banco({ guasto: null });
  await js(page, "KIPPU.riprova()");
  await tuttoInviato(page);
  expect((await sql("SELECT place FROM activities WHERE id = ?", d.visita))[0].place).toBe("Nara");
  // Dopo il limite: tutte insieme, una per indirizzo. Prima vince la copia, poi arriva la risposta estranea
  const indirizzi = ["/api/me", "/api/trips", `/api/trips/${d.viaggio}/tutto`, `/api/trips/${d.viaggio}/checklist`, `/api/trips/${d.viaggio}/copertina`, ...d.file.slice(0, 2).map((f) => `/api/allegati/${f}`)];
  const chiediTutti = (quali: string[]) => page.evaluate((l) => Promise.all(l.map((u) => fetch(u, { headers: { Authorization: "Bearer ada|nuovo", "X-Utente": "ada" } }).then((r) => r.text()))), quali);
  await chiediTutti(indirizzi);
  await expect.poll(async () => (await copie(page)).filter((u) => indirizzi.includes(u)).length).toBe(7);
  const copieDi = () => Promise.all(indirizzi.map((u) => testoCopia(page, u))), buone = await copieDi();
  for (const [da, a] of [[0, 4], [4, 7]]) {   // il browser tiene aperte sei richieste per volta
    const ora = indirizzi.slice(da, a);
    await banco({ barriera: { metodo: "GET", indirizzo: `^(${ora.join("|")})$`, quando: "prima" }, guasto: ESTRANEE.map(([stato, tipo, corpo], i) => ({ indirizzo: `^${indirizzi[i]}$`, stato, tipo, corpo })) });
    const postino = context.serviceWorkers()[0];   // si contano le risposte arrivate a lui: alla pagina ha già dato la copia
    await postino.evaluate(() => {
      const g = globalThis as unknown as { fetch: typeof fetch; finite: number; vera: typeof fetch };
      g.vera ??= g.fetch; g.finite = 0;
      g.fetch = (...x) => g.vera.call(globalThis, ...x).finally(() => { g.finite++; });
    });
    expect(await chiediTutti(ora)).toEqual(buone.slice(da, a));
    await fermo(ora.length);
    const gia = await postino.evaluate(() => (globalThis as unknown as { finite: number }).finite);
    await banco({ libera: true });
    await expect.poll(() => postino.evaluate(() => (globalThis as unknown as { finite: number }).finite)).toBeGreaterThanOrEqual(gia + ora.length);
    await js(page, 'navigator.locks.request("kippu-copie", () => {})');   // in fila dopo quello che il postino sta scrivendo
    expect(await copieDi()).toEqual(buone);
  }
  await page.close();
  await banco({ guasto: null, giu: true });
  page = await riapri(context);
  expect(await js(page, "T.name")).toBe("Giappone vero");
});

test("Q07: la revoca vera arriva dopo che la copia ha già vinto: si esce lo stesso, e non resta niente", async ({ context }) => {
  const page = await entra(context, "bea"), corea = await dueViaggi(page);
  await page.goto("about:blank");   // se no la pagina aperta può accorgersi della revoca da sola, prima della barriera
  await sql("DELETE FROM members WHERE uid = 'bea' AND trip_id = ? RETURNING id", d.viaggio);
  await banco({ barriera: { metodo: "GET", indirizzo: `/trips/${d.viaggio}/(tutto|cambiato)$`, quando: "dopo" }, guasto: { indirizzo: "^/api/trips$", stato: 503 } });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible({ timeout: 10_000 });
  expect(await js(page, "T.name")).toBe("Giappone vero");   // dopo 4 secondi c'è la copia
  await fermo();
  await banco({ libera: true });
  await expect(page.locator("body")).toContainText("Non hai più accesso a questo viaggio");
  await expect.poll(() => js(page, "KIPPU.stato.trips.map(t=>t.name)").catch(() => null)).toEqual(["Corea"]);
  await sparito(page, corea);
});

// ---- Q08
const vede = (page: Page) => js(page, `(a=>a&&[a.name,a.place])(T.activities.find(a=>a.id==='${d.visita}'))`);
for (const come of ["restando lì", "passando all'altro viaggio", "con l'app in secondo piano"] as const) test(`Q08: salvato e chiuso subito, ${come}: in aereo c'è l'ultima versione, e non si rimanda niente`, async ({ context }) => {
  const page = await entra(context, "bea"), corea = await dueViaggi(page);
  await banco({ barriera: { metodo: "GET", indirizzo: "/(tutto|cambiato)$", quando: "prima" } });
  if (come === "con l'app in secondo piano") await page.evaluate(() => { Object.defineProperty(document, "hidden", { get: () => true }); document.dispatchEvent(new Event("visibilitychange")); });
  await cambia(page, { place: "Nara" });
  await nuovaVisita(page, "Castello");
  await tuttoInviato(page);
  if (come === "passando all'altro viaggio") {
    await banco({ libera: true });
    await js(page, `goTrip('${corea.id}')`);
    await expect.poll(() => js(page, "T.name")).toBe("Corea");
    await banco({ barriera: { metodo: "GET", indirizzo: "/(tutto|cambiato)$", quando: "prima" } });
    await js(page, "upsert('activities',{id:'nseoul',name:'Seoul',date:'2027-09-02',time:'09:00',until:'',place:'',kind:'visit',via:'',reserve:'',next:''},'Fatto')");
    await tuttoInviato(page);
  }
  const scritte = (await banco({})).arrivate.length;
  await page.close();
  await banco({ giu: true, perdi: true });
  const di = await riapri(context);
  expect(await vede(di)).toEqual(["Museo", "Nara"]);
  expect(await js(di, "T.activities.map(a=>a.name).sort()")).toEqual(["Castello", "Museo"]);
  expect(await js(di, `Promise.all(T.books[0].files.map(f=>KIPPU.file(f).then(b=>b.text())))`)).toEqual(["%PDF-1.4 titolo 1", "%PDF-1.4 titolo 2", "%PDF-1.4 titolo 3"]);
  await expect(di.locator("#offline")).toContainText("Offline");
  await expect(di.locator("#offline")).not.toContainText("da inviare");
  if (come === "passando all'altro viaggio") {
    await js(di, `goTrip('${corea.id}')`);
    await expect.poll(() => js(di, "T.activities.map(a=>a.name)")).toEqual(["Seoul"]);
    await js(di, `goTrip('${d.viaggio}')`);
    await expect.poll(() => js(di, "T.name")).toBe("Giappone vero");
  }
  // Torna la rete: niente si rimanda, la copia si aggiorna, e una modifica alla riga nuova va sul suo numero
  await banco({ giu: false });
  await di.evaluate(() => { window.dispatchEvent(new Event("online")); });
  await expect.poll(() => testoCopia(di, `/api/trips/${d.viaggio}/tutto`, "bea"), { timeout: 15_000 }).toContain("Castello");
  await expect.poll(() => code(di), { timeout: 15_000 }).toEqual([]);
  expect((await banco({})).arrivate.length).toBe(scritte);
  await js(di, "upsert('activities',{...T.activities.find(a=>a.name==='Castello'),place:'Himeji'},'Fatto')");
  await tuttoInviato(di);
  expect(await sql("SELECT title, place FROM activities WHERE title = 'Castello'")).toEqual([{ title: "Castello", place: "Himeji" }]);
});

test("Q08: salvato online ma telefono pieno: lo dice, e quando c'è spazio l'avviso va via", async ({ context }) => {
  const page = await entra(context);
  await postino(page, { pieno: true });
  await cambia(page, { place: "Nara" });
  await tuttoInviato(page);
  await expect(page.locator("#offline")).toContainText("Salvato. Senza rete vedi la versione di prima", { timeout: 10_000 });
  await postino(page, { pieno: false });
  await page.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await expect(page.locator("#offline")).toBeHidden({ timeout: 15_000 });
  expect(await testoCopia(page, `/api/trips/${d.viaggio}/tutto`)).toContain("Nara");
});

type Postino = { libera: (() => void)[]; normale: () => void; vera: Cache["put"] };   // quello che le prove appendono al service worker
// ---- Q03: «pronto» vuol dire che, chiuso tutto e senza rete, si riapre davvero
const pronto = async (page: Page) => { await js(page, "prontoUI()"); await expect(page.locator("#prontoDati")).not.toContainText("Controllo"); };
const prepara = async (page: Page) => { await page.locator('dialog [data-do="preparatutto"]').click(); await expect(page.locator('dialog [data-do="preparatutto"]')).toBeEnabled({ timeout: 25_000 }); };
// Il nome di un pezzo dell'app nella copia, per toglierlo o sciuparlo
const pezzo = (page: Page, nome: string) => page.evaluate(async (n) => (await (await caches.open("kippu-app")).keys()).map((r) => new URL(r.url).pathname).find((u) => u.includes(`/${n}-`))!, nome);
const copiaApp = (page: Page, u: string, corpo: string | null) => page.evaluate(async ([k, c]) => { const s = await caches.open("kippu-app"); await s.delete(k!, { ignoreVary: true }); if (c !== null) await s.put(k!, new Response(c, { headers: { "content-type": "text/html" } })); }, [u, corpo]);
const sciupa = (page: Page, u: string, corpo: string | null) => page.evaluate(async ([k, c]) => { const s = await caches.open("kippu-dati-ada"); await s.delete(k!, { ignoreVary: true }); if (c !== null) await s.put(k!, new Response(c, { headers: { "x-salvato": "1798000000000" } })); }, [u, corpo]);

for (const [cosa, guasta, voce] of [
  ["il profilo assente", (p: Page) => sciupa(p, "/api/me", null), "profilo"],
  ["l'elenco senza questo viaggio", (p: Page) => sciupa(p, "/api/trips", "[]"), "elenco"],
  ["un pezzo dell'app mancante", async (p: Page) => copiaApp(p, await pezzo(p, "icons"), null), "app"],
  ["una pagina al posto di un pezzo", async (p: Page) => copiaApp(p, await pezzo(p, "salvataggi"), "<h1>Kippu</h1>"), "app"],
] as [string, (p: Page) => Promise<void>, string][])
  test(`Q03: con ${cosa} non è pronto. Dopo «Prepara» lo è, e si riapre davvero senza rete`, async ({ context }) => {
    let page = await entra(context);
    await guasta(page);
    await pronto(page);
    await expect(page.locator("#prontoDati")).toContainText("Non è pronto");
    await expect(page.locator(`[data-voce="${voce}"]`)).toHaveAttribute("data-stato", "manca");
    await prepara(page);
    await expect(page.locator("#prontoDati")).toContainText("Viaggio e 3 biglietti disponibili");
    await expect(page.locator('[data-voce="mappa"]')).toHaveAttribute("data-stato", "disponibile");
    await page.close();
    await banco({ giu: true });
    page = await riapri(context, "panoramica");
    expect(await js(page, "T.name")).toBe("Giappone vero");
    for (const [i, f] of d.file.entries()) expect(await js(page, `KIPPU.file({id:'${f}'}).then(b=>b.text())`)).toBe(`%PDF-1.4 titolo ${i + 1}`);
    await js(page, "KIPPU.mappa().then(()=>KIPPU.atlante())");   // l’atlante e la libreria ci sono davvero
  });

test("Q03: la risposta arriva ma la scrittura no: non si dice pronto prima, e se non riesce resta la copia di prima con la sua data", async ({ context }) => {
  test.setTimeout(60_000);
  let page = await entra(context);
  await cambia(page, { place: "Nara" });
  await tuttoInviato(page);
  await expect.poll(() => code(page), { timeout: 15_000 }).toEqual([]);
  const prima = await testoCopia(page, `/api/trips/${d.viaggio}/tutto`), w = context.serviceWorkers()[0];
  // Il telefono scrive piano: la pagina ha già la risposta, la copia ancora no
  await w.evaluate(() => { const g = globalThis as unknown as Postino, vera = Cache.prototype.put; g.libera = []; Cache.prototype.put = function (this: Cache, ...a) { return new Promise<void>((ok, no) => g.libera.push(() => vera.apply(this, a).then(ok, no))); }; g.normale = () => { Cache.prototype.put = vera; g.libera.forEach((f: () => void) => f()); }; });
  await sql("UPDATE activities SET place = 'Kobe' WHERE id = ? RETURNING id", d.visita);
  await pronto(page);
  await page.locator('dialog [data-do="preparatutto"]').click();
  await expect.poll(() => w.evaluate(() => (globalThis as unknown as Postino).libera.length)).toBeGreaterThan(0);
  await expect(page.locator("#prontoDati")).toContainText("Scarico");
  await expect(page.locator('dialog [data-do="preparatutto"]')).toBeDisabled();
  await w.evaluate(() => (globalThis as unknown as Postino).normale());
  await expect(page.locator("#prontoDati")).toContainText("Viaggio e 3 biglietti disponibili", { timeout: 25_000 });
  expect(await testoCopia(page, `/api/trips/${d.viaggio}/tutto`)).toContain("Kobe");
  // Adesso è pieno: niente di nuovo si scrive, e quello che c'era resta
  await w.evaluate(() => { Cache.prototype.put = () => Promise.reject(new DOMException("pieno", "QuotaExceededError")); });
  const buona = await testoCopia(page, `/api/trips/${d.viaggio}/tutto`);
  expect(buona).not.toBe(prima);
  await sql("UPDATE activities SET place = 'Uji' WHERE id = ? RETURNING id", d.visita);
  await prepara(page);
  await expect(page.locator("#prontoDati")).toContainText("Aggiornamento non riuscito");
  await expect(page.locator('[data-voce="dettaglio"]')).toContainText(/copia del \d+ \w+/);
  expect(await testoCopia(page, `/api/trips/${d.viaggio}/tutto`)).toBe(buona);
  await page.close();
  await banco({ giu: true });
  page = await riapri(context, "panoramica");
  expect(await js(page, "T.activities[0].place")).toBe("Kobe");
});

test("Q03: col risparmio dati i titoli non si scaricano da soli e si dice; senza titoli si parla solo del viaggio; una modifica solo qui si conta", async ({ context }) => {
  await context.addInitScript(() => { Object.defineProperty(navigator, "connection", { value: { saveData: true } }); });
  let page = await context.newPage();
  await page.addInitScript(() => { if (!localStorage.getItem("prova-chi")) localStorage.setItem("prova-chi", "ada"); });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect.poll(() => copie(page), { timeout: 15_000 }).toEqual(expect.arrayContaining(["/api/me", "/api/trips", `/api/trips/${d.viaggio}/tutto`]));
  await pronto(page);
  await expect(page.locator("#prontoDati")).toContainText("0 biglietti su 3");
  await expect(page.locator("#prontoDati")).toContainText("Mappa non scaricata");
  await banco({ guasto: { indirizzo: `/allegati/${d.file[1]}$`, stato: 0 } });
  await prepara(page);
  await expect(page.locator("#prontoDati")).toContainText("Viaggio e 2 biglietti su 3 disponibili");
  await banco({ guasto: { metodo: "PUT", indirizzo: "^/api/", stato: 503 } });
  await prepara(page);
  await expect(page.locator("#prontoDati")).toContainText("Viaggio e 3 biglietti disponibili");
  await js(page, "modal.close()");
  await cambia(page, { place: "Nara" });
  await daInviare(page, 1);
  await pronto(page);
  await expect(page.locator("#prontoDati")).toContainText("1 modifica solo su questo dispositivo");
  await page.close();
  await banco({ giu: true, guasto: null });
  page = await riapri(context, "panoramica");
  expect(await js(page, "T.activities[0].place")).toBe("Nara");
  for (const [i, f] of d.file.entries()) expect(await js(page, `KIPPU.file({id:'${f}'}).then(b=>b.text())`)).toBe(`%PDF-1.4 titolo ${i + 1}`);
  await banco({ giu: false });
  await js(page, "KIPPU.riprova()");
  await tuttoInviato(page);
  await sql("DELETE FROM allegati WHERE trip_id = ? RETURNING id", d.viaggio);
  await expect.poll(() => js(page, "titoliViaggio().length"), { timeout: 20_000 }).toBe(0);
  await pronto(page);
  await expect(page.locator("#prontoDati")).toContainText("Viaggio disponibile");
  await expect(page.locator("#prontoDati")).not.toContainText("titol");
});

test("Q03: telefono pieno per il profilo e per l'elenco: si dice, non solo per il viaggio", async ({ context }) => {
  const page = await entra(context);
  for (const u of ["/api/me", "/api/trips"]) {
    await context.serviceWorkers()[0].evaluate((k) => { const g = globalThis as unknown as Postino; g.vera ??= Cache.prototype.put; Cache.prototype.put = function (this: Cache, ...a) { return a[0] === k ? Promise.reject(new DOMException("pieno", "QuotaExceededError")) : g.vera.apply(this, a); }; }, u);
    await page.reload();
    await expect(page.locator("#offline")).toContainText("Memoria piena: senza rete Kippu potrebbe non aprirsi");
  }
});

// ---- Q05: uscire da tutti i dispositivi non deve buttare in silenzio il lavoro che sta solo qui
const ovunque = async (page: Page) => { await js(page, "fai({dataset:{do:'esciovunque'}})").catch(() => {}); await expect(page.locator("dialog")).toContainText("Uscire da tutti i dispositivi?"); };
const RIFIUTO = { metodo: "PUT", indirizzo: "^/api/bookings/", stato: 400, tipo: "application/json", corpo: '{"error":"Orario impossibile"}' };
const GUASTE = [RIFIUTO, { metodo: "PUT", indirizzo: "^/api/activities/", stato: 503 }, { metodo: "POST", indirizzo: "/activities$", stato: 503 }];

test("Q05: conta le modifiche non partite, la bozza rifiutata e quelle di una scheda sospesa, senza doppioni. Annullando il lavoro resta", async ({ context }) => {
  const page = await entra(context), altra = await riapri(context);
  await banco({ guasto: GUASTE });
  await cambia(altra, { place: "Nara" });
  await nuovaVisita(altra, "Foro");
  await expect.poll(() => js(altra, "KIPPU.statoDi(T).testo")).toContain("Salvato su questo dispositivo");
  await (await context.newCDPSession(altra)).send("Page.setWebLifecycleState", { state: "frozen" });   // il telefono l'ha messa a dormire
  await cambia(page, { place: "Nara" });                                                              // la stessa riga dell'altra scheda: conta una volta
  await js(page, `upsert('books',{...T.books[0],name:'Treno nuovo'},'Fatto')`);
  await expect.poll(() => js(page, "KIPPU.bozze(T).length")).toBe(1);
  const primaCode = await code(page);
  await ovunque(page);
  await expect(page.locator("dialog")).toContainText("3 modifiche stanno solo su questo dispositivo");
  await expect(page.locator("dialog")).toContainText("Una aspetta una tua scelta");
  await expect(page.locator("dialog")).toContainText("Uno spento o senza rete se ne accorge solo quando si ricollega");
  await page.locator("dialog").getByRole("button", { name: "Annulla" }).click();
  expect(await code(page)).toEqual(primaCode);
  expect(await js(page, "[T.activities[0].place, KIPPU.bozze(T).length, KIPPU.statoDi(T).quante]")).toEqual(["Nara", 1, 1]);
  expect((await banco({})).arrivate.filter((a) => a.includes("esci-ovunque"))).toEqual([]);
});

test("Q05: «Invia prima» manda tutto tranne il conflitto rimandato, e quello resta da scegliere", async ({ context }) => {
  const page = await entra(context);
  await banco({ guasto: { metodo: "PUT", indirizzo: "^/api/activities/", stato: 503, corpo: "{}" } });
  await cambia(page, { place: "Nara" });
  await daInviare(page, 1);
  await sql("UPDATE activities SET place = 'Kobe' WHERE id = ? RETURNING id", d.visita);
  await banco({ guasto: null });
  await js(page, "KIPPU.riprova()");
  await page.locator("dialog").getByRole("button", { name: /Decidi dopo/ }).click();
  await banco({ guasto: { metodo: "POST", indirizzo: "/activities$", stato: 503 } });
  await nuovaVisita(page, "Foro");
  await expect(page.locator("#offline")).toContainText("da inviare");
  await ovunque(page);
  await expect(page.locator("dialog")).toContainText("2 modifiche stanno solo");
  await banco({ guasto: null });
  await page.locator('dialog [data-do^="sincronizzaprima"]').click();
  await expect(page.locator("dialog")).toContainText("1 modifica sta solo");
  await expect(page.locator('dialog [data-do^="sincronizzaprima"]')).toHaveCount(0);
  expect((await visite()).map((v) => v.title)).toEqual(["Museo", "Foro"]);
  await page.locator("dialog").getByRole("button", { name: "Annulla" }).click();
  expect(await js(page, "KIPPU.conflitti(T).length")).toBe(1);
  expect((await visite())[0].place).toBe("Kobe");
});

test("Q05: se la revoca non riesce qui non si tocca niente. Quella urgente non aspetta l'invio, e poi non resta niente", async ({ context }) => {
  const page = await entra(context), altra = await riapri(context);
  await banco({ barriera: { metodo: "PUT", indirizzo: "^/api/activities/", quando: "prima" }, guasto: { metodo: "POST", indirizzo: "esci-ovunque", stato: 503 } });
  await cambia(page, { place: "Nara" });
  await fermo();   // l'invio è appeso
  await ovunque(page);
  await page.locator("dialog").getByRole("button", { name: "Esci subito e scarta 1 modifica" }).click();
  await expect(page.locator("dialog .formerr")).toContainText("Qui non ho toccato niente");
  expect([await js(page, "T.activities[0].place"), (await code(page)).length, await scatole(page)]).toEqual(["Nara", 1, ["kippu-dati-ada"]]);
  await banco({ guasto: { metodo: "POST", indirizzo: "esci-ovunque", stato: 0 } });
  await page.locator('dialog [data-do^="uscitasi"]').click();
  await expect(page.locator("dialog .formerr")).toContainText("Non so se gli altri dispositivi");
  expect((await code(page)).length).toBe(1);
  await sql("INSERT INTO notifiche_token (token, uid) VALUES ('telefono-perso', 'ada') RETURNING token");
  await banco({ guasto: null });
  await page.locator('dialog [data-do^="uscitasi"]').click();
  for (const p of [page, altra]) await expect(p.getByRole("heading", { name: "Entra" })).toBeVisible({ timeout: 10_000 });
  await banco({ libera: true });
  expect([await code(page), await scatole(page), await sql("SELECT token FROM notifiche_token")]).toEqual([[], [], []]);
  for (const p of [page, altra]) await expect(p.locator("body")).not.toContainText(/Giappone|ada@test/);
});

// ---- Q09: «disattivate» solo con una conferma, del server o del telefono
const iscritta = (page: Page, come: "sì" | "no" | "errore" | "assente") => page.evaluate((c) => {
  sessionStorage.setItem("prova-iscrizione", c);
}, come);
const CON_ISCRIZIONE = () => {
  PushManager.prototype.getSubscription = async () => {
    const c = sessionStorage.getItem("prova-iscrizione") ?? "assente";
    if (c === "errore") throw new Error("il servizio non risponde");
    return c === "assente" ? null : ({ unsubscribe: async () => { if (c === "sì") sessionStorage.setItem("prova-iscrizione", "assente"); return c === "sì"; } } as PushSubscription);
  };
};
test("Q09: ogni combinazione di server e telefono; se falliscono tutti e due non dice «disattivate» e lascia riprovare", async ({ context }) => {
  await context.addInitScript(CON_ISCRIZIONE);
  const page = await entra(context);
  for (const server of [true, false]) for (const telefono of ["sì", "no", "errore", "assente"] as const) {
    const cosa = `server ${server}, telefono ${telefono}`, spento = telefono === "sì" || telefono === "assente";
    await sql("INSERT INTO notifiche_token (token, uid) VALUES ('indirizzo-di-prova-numero-1', 'ada') ON CONFLICT DO NOTHING RETURNING token");
    await js(page, "localStorage.setItem('kippu-notifiche','indirizzo-di-prova-numero-1')");
    await iscritta(page, telefono);
    await banco({ guasto: server ? null : { metodo: "DELETE", indirizzo: "notifiche$", stato: 503 } });
    await js(page, "notificheUI()");
    await page.locator('dialog [data-do="notificheno"]').click();
    if (server || spento) await expect(page.locator("#status"), cosa).toContainText("Notifiche disattivate su questo dispositivo");
    else await expect(page.locator("dialog"), cosa).toContainText("potrebbero ancora arrivare");
    expect(await js(page, "[KIPPU.notificheAttive(), !!KIPPU.notificheIncerte?.()]"), cosa).toEqual(server || spento ? [false, false] : [true, true]);
    expect((await sql("SELECT token FROM notifiche_token")).length, cosa).toBe(server ? 0 : 1);
    await js(page, "document.querySelector('#status').textContent=''");
  }
  // Rimasta incerta: con la rete si riprova dallo stesso posto
  await js(page, "localStorage.setItem('kippu-notifiche','indirizzo-di-prova-numero-1');localStorage.setItem('kippu-notifiche-incerte','1');notificheUI()");
  await banco({ guasto: null });
  await page.locator("dialog").getByRole("button", { name: "Riprova a disattivarle" }).click();
  await expect(page.locator("#status")).toContainText("Notifiche disattivate");
});

test("Q09: si esce anche se il server non risponde. Quello che resta incerto si dice, senza dire di chi era, e chi entra dopo parte pulito", async ({ context }) => {
  await context.addInitScript(CON_ISCRIZIONE);
  const page = await entra(context);
  await js(page, "localStorage.setItem('kippu-notifiche','indirizzo-di-prova-numero-1')");
  await iscritta(page, "no");
  await banco({ barriera: { metodo: "DELETE", indirizzo: "notifiche$", quando: "prima" } });   // appeso per sempre
  await js(page, "uscita(false)").catch(() => {});
  await expect(page.getByRole("heading", { name: "Entra" })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".accesso")).toContainText("potrebbero ancora arrivare le notifiche di chi è uscito");
  expect(await page.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("kippu-")))).toEqual([["kippu-notifiche-incerte", "1"]]);
  await page.getByRole("button", { name: "Riprova a disattivarle" }).click();
  await expect(page.locator(".accesso")).toContainText("potrebbero ancora arrivare");
  // Entra Bea sullo stesso telefono, e questa volta il telefono risponde
  await iscritta(page, "sì");
  await page.evaluate(() => { localStorage.setItem("prova-chi", "bea"); localStorage.removeItem("prova-uscito"); });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  expect(await js(page, "[KIPPU.notificheAttive(), KIPPU.notificheIncerte(), sessionStorage.getItem('prova-iscrizione')]")).toEqual([false, false, "assente"]);
});

// ---- Documenti privati e biglietti, fra due dispositivi della stessa persona
const documento = async (privato: boolean, biglietto: number | null) => (await sql("INSERT INTO allegati (trip_id, booking_id, nome, tipo, dati, dimensione, creato_da, privato) VALUES (?, ?, 'passaporto.pdf', 'application/pdf', convert_to('%PDF-1.4 mio', 'UTF8'), 12, 'ada', ?) RETURNING id", d.viaggio, biglietto, privato))[0].id as number;
const comeSta = async (id: number) => (await sql("SELECT booking_id, privato FROM allegati WHERE id = ?", id))[0];

test("Documenti: collegato un documento privato, risposta persa, poi tolto: sul server torna privato, e Bea non lo vede", async ({ browser, context }) => {
  const id = await documento(true, null), page = await entra(context);
  await banco({ barriera: { metodo: "PATCH", indirizzo: `/allegati/${id}$`, quando: "dopo" } });
  await js(page, `collega(get('books','${d.treno}'),get('docs','${id}'));close()`);
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  expect(await comeSta(id)).toEqual({ booking_id: d.treno, privato: false });
  await js(page, `(b=>{scollega(b.files.filter(f=>f.id==='${id}'));b.files=b.files.filter(f=>f.id!=='${id}');get('docs','${id}').priv=true;save('',true)})(get('books','${d.treno}'))`);
  await banco({ perdi: true });
  await expect.poll(() => comeSta(id), { timeout: 20_000 }).toEqual({ booking_id: null, privato: true });
  await tuttoInviato(page);
  const altra = await browser.newContext(), bea = await entra(altra, "bea");
  expect(await js(bea, `records().some(x=>x.name==='passaporto.pdf')`)).toBe(false);
  await altra.close();
});

test("Documenti: una modifica in ritardo dal telefono non ricondivide quello che dal computer è diventato privato", async ({ context }) => {
  const id = await documento(false, d.treno), page = await entra(context);
  await banco({ giu: true });
  await js(page, `(b=>{scollega(b.files.filter(f=>f.id==='${id}'));b.files=b.files.filter(f=>f.id!=='${id}');save('',true)})(get('books','${d.treno}'))`);
  await sql("UPDATE allegati SET booking_id = NULL, privato = TRUE, nome = 'riservato.pdf' WHERE id = ? RETURNING id", id);   // dal computer
  await banco({ giu: false });
  await js(page, "KIPPU.salva(T)");
  await tuttoInviato(page);
  expect(await comeSta(id)).toEqual({ booking_id: null, privato: true });
  await expect.poll(() => js(page, `get('docs','${id}')?.name+'|'+get('docs','${id}')?.priv`), { timeout: 10_000 }).toBe("riservato.pdf|true");
});

// ---- Archivio dei piani (gennaio 2027): col server vero, perché il nome nuovo nella tabella dei segni deve passare
test("Archivio dei piani: Ada ne mette da parte uno, Bea lo vede in archivio, lo riprende, e nessuno perde la sua versione", async ({ browser }) => {
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const ada = await entra(ca, "ada"), bea = await entra(cb, "bea");
  const archivio = (p: Page) => js(p, "[T.archivio||'',K.aperti(T).join('')].join('|')"), aggiorna = (p: Page) => p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  await js(ada, `K.creaPiani(T,{a:'Sole',b:'Pioggia'});K.mostraPiano(T,'b');T.activities.find(a=>a.id==='${d.visita}').time='16:45';save();K.archiviaPiani(T,'b');save();render()`);
  await tuttoInviato(ada);
  await expect.poll(async () => { await aggiorna(bea); return archivio(bea); }, { timeout: 15_000 }).toBe("b|a");
  await js(bea, "K.riprendiPiano(T,'b');save();render()");
  await tuttoInviato(bea);
  await expect.poll(async () => { await aggiorna(ada); return archivio(ada); }, { timeout: 15_000 }).toBe("|ab");
  for (const p of [ada, bea]) expect(await js(p, `K.mostraPiano(T,'b'),T.activities.find(a=>a.id==='${d.visita}').time`)).toBe("16:45");
  expect(await sql("SELECT chiave FROM segni WHERE chiave LIKE 'archivio%'")).toEqual([]);
  await ca.close();
  await cb.close();
});
