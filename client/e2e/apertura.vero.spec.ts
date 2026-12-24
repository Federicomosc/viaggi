// Aprendo si vede subito quello che c'è già sul telefono, e il server si sente dopo: qui il server non risponde finché non lo dice la prova
import { expect, test, type Page } from "@playwright/test";
import { banco, copie, d, daCapo, daInviare, entra, js, nuovaVisita, riapri, secondoViaggio, sql, tuttoInviato } from "./banco.ts";

test.describe.configure({ mode: "default" });
test.use({ viewport: { width: 390, height: 844 }, actionTimeout: 8_000 });
daCapo();

const muto = () => banco({ barriera: { metodo: "GET", indirizzo: "^/api/", quando: "prima" } }), parla = () => banco({ libera: true });
const striscia = (page: Page) => page.locator("#offline"), nomi = (page: Page) => js(page, "KIPPU.stato.trips.map(t=>t.name).sort().join()");
const quandoCopia = (page: Page) => page.evaluate(async (u) => Number((await caches.match(u, { ignoreVary: true }))!.headers.get("x-salvato")), `/api/trips/${d.viaggio}/tutto`);

test("il viaggio si apre prima che il server risponda; dopo 4 secondi si dice che sono i dati salvati; quando risponde arriva quello che ha cambiato Bea", async ({ context }) => {
  await (await entra(context)).close();
  await sql("UPDATE activities SET place = 'Nara' WHERE id = ? RETURNING id", d.visita);
  await sql("UPDATE trips SET cambiato = now(), cambiato_da = 'bea' WHERE id = ? RETURNING id", d.viaggio);
  await muto();
  const page = await riapri(context), luogo = () => js(page, `T.activities.find(a=>a.id==='${d.visita}').place`);
  expect(await luogo()).toBe("Osaka");
  expect(await js(page, "KIPPU.statoDi(T).testo")).toBe("Dati salvati su questo dispositivo");   // non «Sincronizzato»: il server non l'ha ancora detto
  await expect(striscia(page)).toBeHidden();
  await expect(striscia(page)).toContainText("Offline · dati", { timeout: 6_000 });
  await parla();
  await expect.poll(luogo).toBe("Nara");
  await expect(page.locator("body")).toContainText("Bea ha aggiornato il viaggio");
  await expect(striscia(page)).toBeHidden();
  expect(await js(page, "KIPPU.statoDi(T).testo")).toBe("Sincronizzato");
});

test("anche quello che non sposta la data del viaggio arriva: il nome nuovo di Bea, e la copia è quella di adesso", async ({ context }) => {
  const prima = await entra(context), vecchia = await quandoCopia(prima);
  await prima.close();
  await sql("UPDATE utenti SET nome = 'Beatrice' WHERE uid = 'bea' RETURNING uid");
  const page = await riapri(context);
  await expect.poll(() => js(page, "JSON.stringify(T.people)")).toContain("Beatrice");
  await expect.poll(() => quandoCopia(page)).toBeGreaterThan(vecchia);
  expect(await js(page, "KIPPU.statoDi(T).testo")).toBe("Sincronizzato");
});

test("nell'elenco arriva il viaggio nuovo e sparisce quello da cui ti hanno tolto, con le sue copie", async ({ context }) => {
  const corea = await secondoViaggio(), prima = await entra(context);
  await js(prima, `KIPPU.apri('${corea.id}')`);
  await expect.poll(() => copie(prima)).toContain(`/api/trips/${corea.id}/tutto`);
  await prima.close();
  await sql("DELETE FROM members WHERE uid = 'ada' AND trip_id = ? RETURNING id", corea.id);
  const [{ id: perù }] = await sql(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Perù', '2027-10-01', '2027-10-09', 'bea', 'invito-peru') RETURNING id`);
  await sql("INSERT INTO members (trip_id, uid) VALUES (?, 'ada') RETURNING id", perù);
  await muto();
  const page = await riapri(context);
  expect(await nomi(page)).toBe("Corea,Giappone vero");
  await parla();
  await expect.poll(() => nomi(page)).toBe("Giappone vero,Perù");
  expect((await copie(page)).filter((u) => u.includes(`/trips/${corea.id}/`))).toEqual([]);
  expect(await js(page, "T.name")).toBe("Giappone vero");
});

test("ti hanno tolto dal viaggio che si apre: appena il server risponde si esce, e non ne resta niente", async ({ context }) => {
  await (await entra(context, "bea")).close();
  await sql("DELETE FROM members WHERE uid = 'bea' AND trip_id = ? RETURNING id", d.viaggio);
  await muto();
  const page = await riapri(context);
  await parla();
  await expect(page.locator("body")).toContainText("Non hai più accesso a questo viaggio");
  await expect.poll(async () => (await copie(page, "bea")).filter((u) => /trips\/\d|allegati/.test(u))).toEqual([]);
});

test("l'indirizzo di un viaggio che il telefono non conosce apre quello, non un altro", async ({ context }) => {
  await (await entra(context)).close();
  const corea = await secondoViaggio(), page = await context.newPage();
  await page.goto(`/trips/${corea.id}/programma`);
  await expect(page.locator(".stage")).toBeVisible();
  expect(await js(page, "T.name")).toBe("Corea");
});

test("una modifica fatta prima che il server risponda parte, e quella di Bea resta", async ({ context }) => {
  await (await entra(context)).close();
  await sql("UPDATE activities SET place = 'Nara' WHERE id = ? RETURNING id", d.visita);
  await sql("UPDATE trips SET cambiato = now(), cambiato_da = 'bea' WHERE id = ? RETURNING id", d.viaggio);
  await muto();
  const page = await riapri(context);
  await nuovaVisita(page, "Castello");
  await parla();
  await tuttoInviato(page);
  await expect.poll(() => js(page, "T.activities.map(a=>a.name+' '+a.place).sort().join()"), { timeout: 15_000 }).toBe("Castello Osaka,Museo Nara");
  expect((await sql("SELECT title, place FROM activities ORDER BY title")).map((r) => `${r.title} ${r.place}`)).toEqual(["Castello Osaka", "Museo Nara"]);
});

test("con modifiche ancora da inviare si riapre com'era lo schermo, e arrivano una volta sola", async ({ context }) => {
  const prima = await entra(context);
  await context.setOffline(true);
  await nuovaVisita(prima, "Castello");
  await daInviare(prima, 1);
  await prima.close();
  const page = await riapri(context);
  expect(await js(page, "T.activities.map(a=>a.name).sort().join()")).toBe("Castello,Museo");
  await context.setOffline(false);
  await tuttoInviato(page);
  expect((await sql("SELECT title FROM activities ORDER BY title")).map((r) => r.title)).toEqual(["Castello", "Museo"]);
});

test("uscita: riaprendo non si vede niente, neanche se il server non risponde", async ({ context }) => {
  const page = await entra(context);
  await page.evaluate(() => void (window as unknown as { KIPPU: { esci(): void } }).KIPPU.esci());
  await expect(page.locator(".accesso")).toBeVisible({ timeout: 15_000 });
  await muto();
  await page.goto(`/trips/${d.viaggio}/programma`);
  await expect(page.locator(".accesso")).toBeVisible();
  await page.waitForTimeout(1500);   // più del mezzo secondo che si aspetta Firebase
  await expect(page.locator(".stage")).toHaveCount(0);
});
