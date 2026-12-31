// Gli attrezzi delle prove col server vero (vero.spec.ts, mirate.vero.spec.ts): il banco di server/strumenti/prova-vera.mts e i due utenti finti
import { expect, test, type APIRequestContext, type BrowserContext, type Page } from "@playwright/test";

type Dati = { viaggio: number; visita: number; treno: number; file: number[] };
export let d: Dati;
let req: APIRequestContext;
export const banco = async (corpo: object) => (await (await req.post("/prova", { data: corpo })).json()) as { righe: Record<string, unknown>[]; arrivate: string[]; codici: string[]; fermi: number };
export const sql = async (q: string, ...valori: unknown[]) => (await banco({ sql: q, valori })).righe;
export const visite = () => sql("SELECT title, time, place FROM activities ORDER BY id");
// Ogni file di prove la chiama una volta: un banco nuovo per ogni prova
export const daCapo = () => test.beforeEach(async ({ request }) => { req = request; d = (await (await req.post("/prova", { data: { daCapo: true } })).json()) as Dati; });

export const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
export const scatole = (page: Page) => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith("kippu-dati")).sort());
// Se la pagina si sta ricaricando da sola, la lettura cade a metà: si rilegge su quella nuova
export const copie = (page: Page, chi = "ada") => leggiCopie(page, chi).catch((e: Error) => { if (!/context was destroyed/.test(e.message)) throw e; return page.waitForLoadState().then(() => leggiCopie(page, chi)); });
const leggiCopie = (page: Page, chi: string) => page.evaluate(async (c) => ((await caches.has(`kippu-dati-${c}`)) ? (await (await caches.open(`kippu-dati-${c}`)).keys()).map((r) => new URL(r.url).pathname) : []), chi);
// Che versione del postino comanda. E, con `pieno`, se il telefono gli lascia scrivere le copie
export const postino = (page: Page, corpo: object = {}) => page.evaluate(async (c) => {
  const p = (await navigator.serviceWorker.getRegistration())!.active!, { port1, port2 } = new MessageChannel();
  return new Promise<string>((ok) => { port1.onmessage = (e) => ok(e.data); p.postMessage({ prova: 1, ...c }, [port2]); });
}, corpo);
export const arrivaLaB = (page: Page) => page.evaluate(async () => { await (await navigator.serviceWorker.getRegistration())!.update(); });
export const inAttesa = (page: Page) => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting);

export async function entra(context: BrowserContext, chi = "ada", pagina = "programma") {
  const page = await context.newPage();
  await page.addInitScript((c) => { if (!localStorage.getItem("prova-chi")) localStorage.setItem("prova-chi", c); }, chi);
  await page.goto(`/trips/${d.viaggio}/${pagina}`);
  await expect(page.locator(".stage")).toBeVisible();
  await expect.poll(() => copie(page, chi), { timeout: 15_000 }).toEqual(expect.arrayContaining([`/api/trips/${d.viaggio}/tutto`, ...d.file.map((f) => `/api/allegati/${f}`)]));
  return page;
}
// Una pagina appena aperta chiama la versione nuova che aspettava. Se la si riapre proprio mentre entra, il Chrome guidato da Playwright può perdere quell'apertura e restare appeso
// (quello normale no: doc/qualita/registro.md, R13). Allora si chiude la scheda e se ne apre un'altra, una volta sola: se si blocca anche quella, la prova fallisce
export const riapri = async (context: BrowserContext, pagina = "programma", ultima = false): Promise<Page> => {
  const page = await context.newPage();
  const errore = await page.goto(`/trips/${d.viaggio}/${pagina}`, ultima ? {} : { timeout: 8_000 }).then(() => null, (e: Error) => e);
  if (errore) {
    if (ultima || !/ERR_ABORTED|Timeout/.test(errore.message)) throw errore;
    await page.close();
    return riapri(context, pagina, true);
  }
  await expect(page.locator(".stage")).toBeVisible();
  return page;
};
export const nuovaVisita = (page: Page, nome: string) => js(page, `upsert('activities',{id:'n${nome.replace(/\W/g, "")}',name:${JSON.stringify(nome)},date:'2027-07-11',time:'09:00',until:'',place:'Osaka',kind:'visit',via:'',reserve:'',next:''},'Fatto')`);
export const cambia = (page: Page, campi: object, id = d.visita) => js(page, `upsert('activities',{...T.activities.find(a=>a.id==='${id}'),...${JSON.stringify(campi)}},'Fatto')`);
export const daInviare = (page: Page, n: number) => expect(page.locator("#offline")).toContainText(n === 1 ? "1 modifica da inviare" : `${n} modifiche da inviare`);
export const tuttoInviato = (page: Page) => expect.poll(() => js(page, "KIPPU.statoDi(T).quante"), { timeout: 15_000 }).toBe(0);

// Quello che c'è davvero scritto su questo dispositivo: il testo di una copia (null = non c'è), e le code delle modifiche
export const testoCopia = (page: Page, u: string, chi = "ada") => page.evaluate(async ([k, c]) => (await (await caches.match(k, { cacheName: `kippu-dati-${c}`, ignoreVary: true }))?.text()) ?? null, [u, chi]);
export const code = (page: Page) => page.evaluate(() => new Promise<string[]>((ok) => {
  const r = indexedDB.open("keyval-store");
  r.onupgradeneeded = () => r.result.createObjectStore("keyval");
  r.onsuccess = () => { const q = r.result.transaction("keyval").objectStore("keyval").getAllKeys(); q.onsuccess = () => { r.result.close(); ok((q.result as string[]).filter((k) => k.startsWith("kippu-sospeso-")).sort()); }; };
}));
export const mettiCoda = (page: Page, da: string, a: string) => page.evaluate(([x, y]) => new Promise<void>((ok, no) => {
  const r = indexedDB.open("keyval-store");
  r.onsuccess = () => { const s = r.result.transaction("keyval", "readwrite").objectStore("keyval"), q = s.get(x); q.onsuccess = () => { const w = s.put(q.result, y); w.onsuccess = () => { r.result.close(); ok(); }; w.onerror = no; }; };
}), [da, a]);
// Un secondo viaggio, con dentro le stesse due persone e un biglietto suo
export async function secondoViaggio() {
  const [{ id }] = await sql(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Corea', '2027-09-01', '2027-09-10', 'ada', 'invito-corea') RETURNING id`) as { id: number }[];
  await sql("INSERT INTO members (trip_id, uid) VALUES (?, 'ada'), (?, 'bea') RETURNING id", id, id);
  const [{ id: b }] = await sql("INSERT INTO bookings (trip_id, type, title, date) VALUES (?, 'treno', 'KTX', '2027-09-02') RETURNING id", id) as { id: number }[];
  const [{ id: f }] = await sql("INSERT INTO allegati (trip_id, booking_id, nome, tipo, dati, dimensione, creato_da) VALUES (?, ?, 'ktx.pdf', 'application/pdf', convert_to('%PDF-1.4 corea', 'UTF8'), 14, 'ada') RETURNING id", id, b) as { id: number }[];
  return { id, file: f };
}
// Nome e date di un viaggio nuovo: il modulo parte vuoto, le date si scelgono
export async function datiViaggio(page: Page, nome: string) {
  await page.locator("dialog [name=start]").fill("2027-05-10");
  await page.locator("dialog [name=end]").fill("2027-05-13");
  await page.locator("dialog [name=name]").fill(nome);
}
