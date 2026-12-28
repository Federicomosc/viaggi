// Tutto vero tranne l'accesso: app compilata, postino vero, server vero, Postgres in memoria (server/strumenti/prova-vera.mts).
// Le risposte si trattengono e si perdono a comando, non ad attese fisse. Un banco solo: una prova alla volta
import { chromium, expect, test, type Page } from "@playwright/test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { arrivaLaB, banco, cambia, copie, d, daCapo, daInviare, entra, inAttesa, js, nuovaVisita, postino, riapri, scatole, sql, tuttoInviato, visite } from "./banco.ts";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

// ---- Esce la versione B mentre c'è una modifica in giro. quando: il server l'ha già scritta, oppure non l'ha ancora vista
for (const quando of ["prima", "dopo"] as const) for (const rete of [true, false]) {
  test(`versione nuova con un salvataggio in volo (${quando === "dopo" ? "già scritto, risposta persa" : "non ancora arrivato"}), chiusa l'app, riaperta ${rete ? "con" : "senza"} rete`, async ({ context }) => {
    const page = await entra(context);
    expect(await postino(page)).toBe("a");
    await banco({ barriera: { metodo: "POST", indirizzo: "/activities$", quando } });
    await nuovaVisita(page, "Castello");
    await expect.poll(async () => (await banco({})).fermi).toBe(1);
    expect(await visite()).toHaveLength(quando === "dopo" ? 2 : 1);
    await banco({ versione: "b" });
    await arrivaLaB(page);
    await expect.poll(() => inAttesa(page)).toBe(true);
    expect(await postino(page)).toBe("a");                          // B aspetta: c'è un salvataggio in corso
    await js(page, "day='2027-07-11';render()");
    await expect(page.locator(".stage")).toContainText("Castello");
    await page.close();
    await banco({ perdi: true, giu: !rete });
    let di = await riapri(context);
    await js(di, "day='2027-07-11';render()");
    await expect(di.locator(".stage")).toContainText("Castello");    // la bozza c'è
    if (!rete) {
      await daInviare(di, 1);
      await banco({ giu: false });
      await di.locator('[data-do="riprova"]').click();
    }
    await tuttoInviato(di);
    expect((await visite()).filter((v) => v.title === "Castello")).toHaveLength(1);
    // Si può restare un giro sulla A, non per sempre
    await di.close();
    di = await riapri(context);
    await expect.poll(() => postino(di), { timeout: 10_000 }).toBe("b");
    expect(await copie(di)).toEqual(expect.arrayContaining(d.file.map((f) => `/api/allegati/${f}`)));
    await banco({ giu: true });
    await di.goto(`/trips/${d.viaggio}/programma`);
    await expect(di.locator(".stage")).toBeVisible();
    expect(await copie(di)).toContain(`/api/trips/${d.viaggio}/tutto`);
  });
}

test("versione nuova pronta e pagina ricaricata nell'istante del salvataggio: B entra, e c'è un effetto solo", async ({ context }) => {
  const page = await entra(context);
  await banco({ versione: "b", barriera: { metodo: "POST", indirizzo: "/activities$", quando: "dopo" } });
  await arrivaLaB(page);
  await expect.poll(() => inAttesa(page)).toBe(true);
  await nuovaVisita(page, "Castello");
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await page.goto(`/trips/${d.viaggio}/panoramica`);   // la stessa scheda: niente pausa tra la richiesta e la riapertura
  await banco({ libera: true });
  await expect.poll(() => inAttesa(page), { timeout: 20_000 }).toBe(false);   // non si interroga la A: ogni domanda la terrebbe sveglia
  expect(await postino(page)).toBe("b");
  await tuttoInviato(page);
  expect((await visite()).filter((v) => v.title === "Castello")).toHaveLength(1);
});

test("modulo aperto: B aspetta, il testo resta, e chiuso il modulo si salva", async ({ context }) => {
  const page = await entra(context);
  await js(page, `activityForm(T.activities.find(a=>a.id==='${d.visita}'))`);
  await page.locator("dialog [name=name]").fill("Museo, bozza");
  await banco({ versione: "b" });
  await arrivaLaB(page);
  await expect.poll(() => inAttesa(page)).toBe(true);
  const altra = await riapri(context);   // una seconda scheda che si apre non deve cambiare la versione sotto alla prima
  await expect(page.locator("dialog [name=name]")).toHaveValue("Museo, bozza");
  await altra.close();
  await page.locator("dialog .redbtn").last().click();
  await tuttoInviato(page);
  expect((await visite())[0].title).toBe("Museo, bozza");
});

test("finché la A aspetta una risposta la B non le toglie il lavoro; data la risposta, entra", async ({ context }) => {
  const page = await entra(context);
  await banco({ versione: "b" });
  await arrivaLaB(page);
  await expect.poll(() => inAttesa(page)).toBe(true);
  // Una lettura senza copia: la A non ha niente da dare al posto del server, quindi deve aspettarlo
  await banco({ barriera: { metodo: "GET", indirizzo: "/checklist$", quando: "prima" } });
  await page.evaluate((u) => {
    const w = window as unknown as { lettura: Promise<number> };
    w.lettura = caches.open("kippu-dati-ada").then((c) => c.delete(u, { ignoreVary: true })).then(() => fetch(u, { headers: { Authorization: "Bearer ada|nuovo", "X-Utente": "ada" } })).then((r) => r.status);
  }, `/api/trips/${d.viaggio}/checklist`);
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())!.waiting!.postMessage("subito"));
  await page.waitForTimeout(1000);   // qui si controlla che NON succeda qualcosa: serve del tempo
  expect(await inAttesa(page)).toBe(true);
  expect(await postino(page)).toBe("a");
  await banco({ libera: true });
  expect(await page.evaluate(() => (window as unknown as { lettura: Promise<number> }).lettura)).toBe(200);
  // Si guarda la registrazione e non si interroga la A: ogni domanda le darebbe altro lavoro, e la B aspetterebbe ancora
  await expect.poll(() => inAttesa(page), { timeout: 15_000 }).toBe(false);
  expect(await postino(page)).toBe("b");
});

// ---- Copie: spazio finito, guasti dell'hosting, accesso tolto, uscita
test("risposta buona ma telefono pieno: si vede il dato fresco, e si dice che la copia non c'è", async ({ context }) => {
  const page = await entra(context);
  await postino(page, { pieno: true });
  for (const conCopia of [true, false]) {
    if (!conCopia) await page.evaluate(async (u) => (await caches.open("kippu-dati-ada")).delete(u, { ignoreVary: true }), `/api/trips/${d.viaggio}/tutto`);
    await sql("UPDATE activities SET title = ? RETURNING id", conCopia ? "Museo fresco" : "Museo freschissimo");
    await page.goto(`/trips/${d.viaggio}/programma`);
    await expect(page.locator(".stage")).toBeVisible();
    await js(page, "day='2027-07-10';render()");
    await expect(page.locator(".stage")).toContainText(conCopia ? "Museo fresco" : "Museo freschissimo");
    await expect(page.locator("#offline")).toContainText("non è stato salvato per l'uso senza rete");
  }
  await postino(page, { pieno: false });   // liberato lo spazio, l'avviso va via da solo
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect(page.locator("#offline")).toBeHidden();
});

test("404 dell'hosting: le copie restano. Tolto dal viaggio davvero: spariscono, anche se l'app era chiusa", async ({ context }) => {
  let page = await entra(context, "bea");
  const mie = [`/api/trips/${d.viaggio}/tutto`, ...d.file.map((f) => `/api/allegati/${f}`)];
  await banco({ pagina: true });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  expect(await copie(page, "bea")).toEqual(expect.arrayContaining(mie));
  await page.close();
  await banco({ pagina: false });
  await sql("DELETE FROM members WHERE uid = 'bea' RETURNING id");
  page = await context.newPage();
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("Giappone vero");
  await expect.poll(async () => (await copie(page, "bea")).filter((u) => mie.includes(u))).toEqual([]);
  await banco({ giu: true });
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator("body")).not.toContainText("Giappone vero");
});

test("tolto dal viaggio con l'app aperta: si esce dal viaggio e le copie spariscono", async ({ context }) => {
  const page = await entra(context, "bea");
  await sql("DELETE FROM members WHERE uid = 'bea' RETURNING id");
  await cambia(page, { name: "Scritto dopo" });
  await expect(page.locator("body")).toContainText("Non hai più accesso a questo viaggio");
  expect((await copie(page, "bea")).filter((u) => /trips\/\d|allegati/.test(u))).toEqual([]);
  expect((await visite())[0].title).toBe("Museo");
});

test("esci con una risposta ancora in viaggio: arriva tardi e non lascia niente", async ({ context }) => {
  const page = await entra(context);
  await banco({ barriera: { metodo: "GET", indirizzo: "/tutto$", quando: "dopo" } });
  await page.evaluate((u) => { void fetch(u, { headers: { Authorization: "Bearer ada|vecchio", "X-Utente": "ada" } }).catch(() => {}); }, `/api/trips/${d.viaggio}/tutto`);
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await Promise.all([page.waitForURL((u) => u.pathname === "/"), js(page, "void KIPPU.esci()")]);
  await banco({ libera: true });
  await expect(page.locator(".accesso")).toBeVisible();
  await page.waitForTimeout(500);
  expect(await scatole(page)).toEqual([]);
});

// ---- File
test("riavvio a freddo senza rete: due titoli si aprono davvero, il terzo dice che manca; poi un file sostituito e un'eliminazione annullata", async () => {
  test.setTimeout(60_000);
  const profilo = mkdtempSync(join(tmpdir(), "kippu-freddo-"));
  const accendi = () => chromium.launchPersistentContext(profilo, { ...(process.env.CHROME_BIN ? { executablePath: process.env.CHROME_BIN } : { channel: "chrome" }), baseURL: "http://localhost:5194", viewport: { width: 390, height: 844 }, locale: "it-IT", timezoneId: "Europe/Rome", args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] });
  const byte = async (page: Page, id: number) => (await js(page, `KIPPU.file({id:'${id}'}).then(b=>b.text())`)) as string;
  let c = await accendi();
  try {
    let page = await entra(c, "ada", "panoramica");
    await js(page, `KIPPU.togliCopia({id:'${d.file[2]}'})`);
    await c.close();                                                  // Chrome si spegne del tutto
    await banco({ giu: true });
    c = await accendi();
    page = await riapri(c, "panoramica");
    await expect(page.locator("#offline")).toContainText("Offline · dati");
    await page.locator(`.deck [data-do="titoli:${d.treno}"]`).click();   // dalla Home, due tocchi: quale titolo, e si apre
    const righe = page.locator('dialog [data-do^="getfile:"]');
    await expect(righe).toHaveText([/titolo-1.*Disponibile senza rete/s, /titolo-2.*Disponibile senza rete/s, /titolo-3.*serve la rete/s]);   // si sa prima di toccare
    let schede = 0;
    c.on("page", () => schede++);
    await righe.nth(2).click();
    const detto = page.locator("#status");
    await expect(detto).toContainText(/rete/i);
    // Si vede davvero: niente sopra, neanche la finestra aperta. Il messaggio lascia passare il tocco, quindi per chiedere «chi c'è qui» glielo si fa prendere
    await expect.poll(() => detto.evaluate((e) => { const r = e.getBoundingClientRect(); e.style.pointerEvents = "auto"; const sopra = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); e.style.pointerEvents = ""; return !!e.closest("dialog[open]") && sopra === e && r.top >= 0 && r.bottom <= innerHeight; }), { timeout: 2500 }).toBe(true);
    expect(schede).toBe(0);   // si sapeva già: niente scheda vuota che si apre e si chiude
    const [scheda] = await Promise.all([page.waitForEvent("popup"), page.locator(`dialog [data-do="getfile:${d.treno}:${d.file[0]}"]`).click()]);
    await expect.poll(() => scheda.url()).toMatch(/^blob:/);
    expect(await byte(page, d.file[0])).toBe("%PDF-1.4 titolo 1");
    expect(await byte(page, d.file[1])).toBe("%PDF-1.4 titolo 2");
    expect(await js(page, `Promise.all(${JSON.stringify(d.file)}.map(id=>KIPPU.disponibile({id:String(id)})))`)).toEqual([true, true, false]);
    await expect(js(page, `KIPPU.file({id:'${d.file[2]}'})`)).rejects.toThrow(/offline|rete/i);

    // Un compagno sostituisce il file 1: il vecchio sparisce, il nuovo si scarica da solo e si apre senza rete
    await banco({ giu: false });
    await sql("DELETE FROM allegati WHERE id = ? RETURNING id", d.file[0]);
    const [{ id: nuovo }] = await sql(`INSERT INTO allegati (trip_id, booking_id, nome, tipo, dati, dimensione, creato_da) VALUES (?, ?, 'titolo-nuovo.pdf', 'application/pdf', '%PDF-1.4 nuovo', 14, 'bea') RETURNING id`, d.viaggio, d.treno);
    await page.goto(`/trips/${d.viaggio}/panoramica`);
    await expect.poll(() => copie(page), { timeout: 15_000 }).toContain(`/api/allegati/${nuovo}`);
    await expect.poll(() => copie(page)).not.toContain(`/api/allegati/${d.file[0]}`);

    // Eliminare il biglietto e annullare, mentre la rete se ne va: i titoli restano al loro posto
    await page.evaluate((k) => { const b = Object.assign(document.createElement("button"), { id: "via" }); b.dataset.do = k; document.querySelector(".stage")!.append(b); b.click(); }, `remove:books:${d.treno}`);
    await banco({ giu: true });
    await page.locator('#annulla [data-do^="annulla:"]').click();
    expect(await byte(page, Number(nuovo))).toBe("%PDF-1.4 nuovo");
    await banco({ giu: false });
    await js(page, "KIPPU.riprova()");
    await tuttoInviato(page);
    expect(await sql("SELECT count(*)::int AS n FROM allegati WHERE booking_id = ?", d.treno)).toEqual([{ n: 3 }]);
  } finally {
    await c.close();
    rmSync(profilo, { recursive: true, force: true });
  }
});

// ---- Creare viaggi
test("un'operazione un viaggio, due operazioni due viaggi: doppio tocco, risposta persa, nome corretto, stesso nome voluto", async ({ context }) => {
  const page = await entra(context), nomi = async () => (await sql("SELECT name FROM trips WHERE name <> 'Giappone vero' ORDER BY id")).map((r) => r.name);
  const compila = async (nome: string) => { await js(page, "tripForm(true)"); await page.locator("dialog [name=name]").fill(nome); await page.waitForTimeout(400); };   // un tocco nello stesso punto entro 0,4 s da una schermata cambiata si ignora apposta
  const crea = page.locator("dialog .redbtn").last(), errore = page.locator('dialog [role="alert"], dialog .errore').first();
  await compila("Parigi");
  await crea.dblclick();
  await expect.poll(nomi).toEqual(["Parigi"]);
  await expect(page.locator("dialog[open]")).toHaveCount(0);

  const risposta = async (come: object) => { await expect.poll(async () => (await banco({})).fermi).toBe(1); await banco(come); await expect(errore).toContainText(/offline|rete/i); };
  const persa = { metodo: "POST", indirizzo: "^/api/trips$", quando: "dopo" };
  await banco({ barriera: persa });
  await compila("Londra");
  await crea.click();
  await risposta({ perdi: true });
  expect(await nomi()).toEqual(["Parigi", "Londra"]);
  await crea.click();   // riprovo: è la stessa
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await nomi()).toEqual(["Parigi", "Londra"]);

  await compila("Londra");   // stesso nome, ma voluto
  await crea.click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  expect(await nomi()).toEqual(["Parigi", "Londra", "Londra"]);

  await banco({ barriera: persa });   // risposta persa, poi correggo il nome nello stesso modulo: resta un viaggio, col nome giusto
  await compila("Berlno");
  await crea.click();
  await risposta({ perdi: true });
  await page.locator("dialog [name=name]").fill("Berlino");
  await crea.click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(nomi).toEqual(["Parigi", "Londra", "Londra", "Berlino"]);

  await banco({ barriera: persa });   // risposta persa, chiudo, e ne faccio un altro: sono due
  await compila("Madrid");
  await crea.click();
  await risposta({ perdi: true });
  await js(page, "close()");
  await js(page, "tripForm(true)");
  await page.locator('dialog [data-do^="creaaltro:"]').click();   // «Madrid» è rimasto incerto: si chiede, e qui se ne vuole un altro
  await page.locator("dialog [name=name]").fill("Atene");
  await crea.click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await expect.poll(nomi).toEqual(["Parigi", "Londra", "Londra", "Berlino", "Madrid", "Atene"]);
  await expect(page.locator(".stage")).toContainText("Atene");
});

test("un viaggio appena creato, modificato senza rete e riaperto senza rete, non perde la modifica", async ({ context }) => {
  const page = await entra(context);
  await js(page, "tripForm(true)");
  await page.locator("dialog [name=name]").fill("Lisbona");
  await page.locator("dialog .redbtn").last().click();
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  await tuttoInviato(page);
  const id = String((await sql("SELECT id FROM trips WHERE name = 'Lisbona'"))[0].id);
  // Il caso peggiore: la copia dell'elenco è ancora quella di prima
  await page.evaluate(async (n) => { const c = await caches.open("kippu-dati-ada"), r = await c.match("/api/trips", { ignoreVary: true }); await c.put("/api/trips", new Response(JSON.stringify((await r!.json()).filter((t: { id: number }) => t.id !== n)), { headers: r!.headers })); }, Number(id));
  await banco({ giu: true });
  await js(page, "upsert('activities',{id:'tram',name:'Tram 28',date:T.start,time:'09:00',until:'',place:'Alfama',kind:'visit',via:'',reserve:'',next:''},'Fatto')");
  await daInviare(page, 1);
  await page.close();
  const di = await context.newPage();
  await di.goto(`/trips/${id}/programma`);
  await expect(di.locator(".stage")).toContainText("Tram 28");
  await daInviare(di, 1);
  await banco({ giu: false });
  await di.locator('[data-do="riprova"]').click();
  await tuttoInviato(di);
  expect(await sql("SELECT title FROM activities WHERE trip_id = ?", Number(id))).toEqual([{ title: "Tram 28" }]);
});

// ---- Due persone, due browser, un database
test("due persone sulla stessa visita: ora e luogo insieme, due orari si scelgono, si rimanda, si elimina", async ({ browser }) => {
  test.setTimeout(60_000);
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const ada = await entra(ca, "ada"), bea = await entra(cb, "bea");
  const vede = (p: Page) => js(p, `(a=>a?[a.name,a.time,a.place]:null)(T.activities.find(a=>a.id==='${d.visita}'))`);
  const nelDb = async () => { const [v] = await sql("SELECT title, time, place FROM activities WHERE id = ?", d.visita); return v ? [v.title, v.time, v.place] : null; };
  const guarda = (p: Page) => p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); });
  const uguali = async (atteso: unknown) => {
    for (const p of [ada, bea]) await expect.poll(async () => { await guarda(p); return vede(p); }, { timeout: 15_000 }).toEqual(atteso);
    expect(await nelDb()).toEqual(atteso);
  };
  // campi diversi, con Bea senza rete
  await cb.setOffline(true);
  await cambia(bea, { place: "Nara" });
  await daInviare(bea, 1);
  await cambia(ada, { time: "11:00" });
  await tuttoInviato(ada);
  await cb.setOffline(false);
  await tuttoInviato(bea);
  await uguali(["Museo", "11:00", "Nara"]);
  // stesso campo: la domanda, rimandata, resta dopo la riapertura; poi vince la scelta
  await cb.setOffline(true);
  await cambia(bea, { time: "15:00" });
  await cambia(ada, { time: "12:00" });
  await tuttoInviato(ada);
  await cb.setOffline(false);
  await expect(bea.locator("dialog")).toContainText("Ci sono due versioni di questa modifica");
  expect(await nelDb()).toEqual(["Museo", "12:00", "Nara"]);   // finché non si sceglie nessuno copre l'altro
  await bea.locator('dialog [data-do^="dopo:"]').click();
  await expect(bea.locator("#offline")).toContainText("Ci sono due versioni");
  await bea.goto(`/trips/${d.viaggio}/programma`);
  await expect(bea.locator("#offline")).toContainText("Ci sono due versioni");
  if (!(await bea.locator("dialog[open]").count())) await bea.locator('[data-do="conflitti"]').click();
  await bea.locator('dialog [data-do^="scelgo:mia:"]').click();
  await uguali(["Museo", "15:00", "Nara"]);
  // Ada cambia quello che Bea ha eliminato
  await ca.setOffline(true);
  await cambia(ada, { name: "Museo delle navi" });
  await js(bea, `T.activities=T.activities.filter(a=>a.id!=='${d.visita}');save('Tolta')`);
  await tuttoInviato(bea);
  expect(await nelDb()).toBeNull();
  await ca.setOffline(false);
  await expect(ada.locator("dialog")).toContainText("Un compagno l’ha eliminato");
  await ada.locator('dialog [data-do^="scelgo:gruppo:"]').click();
  await uguali(null);
  await ca.close();
  await cb.close();
});

// SideQuest dal vero: due persone, la stessa partita nel database
test("SideQuest in due: ognuno vede solo la sua missione finché non è compiuta, e una risposta persa non regala punti", async ({ browser }) => {
  const [ca, cb] = [await browser.newContext(), await browser.newContext()];
  const ada = await entra(ca, "ada"), bea = await entra(cb, "bea"), arrivate: string[] = [];
  bea.on("response", async (r) => { if (r.url().endsWith("/quest")) arrivate.push(await r.text().catch(() => "")); });
  for (const p of [ada, bea]) { await js(p, "go('quest')"); await expect(p.locator(".qs-tavolo")).toContainText("83 missioni coperte"); }   // con il Museo del programma
  for (const p of [ada, bea]) await p.locator('.btn[data-do="quest:pesca"]').click();
  const cosa = (await ada.locator(".qs-carta h2").textContent())!, sua = (await bea.locator(".qs-carta h2").textContent())!;
  expect(sua).not.toBe(cosa);
  await bea.locator('[data-do="quest:parte:gruppo"]').click();
  await expect(bea.locator(".quest")).toContainText("ha una missione in corso", { timeout: 25_000 });
  expect(arrivate.length).toBeGreaterThan(0);
  expect(arrivate.join()).not.toContain(cosa);
  await banco({ barriera: { metodo: "POST", indirizzo: "/quest$", quando: "dopo" } });
  await ada.getByRole("button", { name: "Fatta!" }).click();
  await expect.poll(async () => (await banco({})).fermi).toBe(1);
  await banco({ perdi: true });
  await expect(ada.locator("#status")).toContainText("Sei offline");
  await ada.getByRole("button", { name: "Fatta!" }).click();   // il server l'aveva già scritta
  await expect(ada.locator("#status")).toContainText("non è più in corso");
  const [{ partita }] = await sql("SELECT partita FROM quest WHERE trip_id = ?", d.viaggio) as { partita: { fatte: { punti: number }[]; punti: Record<string, number> } }[];
  expect([partita.fatte.length, partita.punti.ada]).toEqual([1, partita.fatte[0].punti]);
  await bea.locator('[data-do="quest:parte:compiute"]').click();
  await expect(bea.locator(".qs-riga1")).toContainText(cosa, { timeout: 25_000 });
  await expect(bea.locator(".qs-carta h2")).toHaveText(sua);
  await Promise.all([ca.close(), cb.close()]);
});
