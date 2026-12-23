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
export const copie = (page: Page, chi = "ada") => page.evaluate(async (c) => ((await caches.has(`kippu-dati-${c}`)) ? (await (await caches.open(`kippu-dati-${c}`)).keys()).map((r) => new URL(r.url).pathname) : []), chi);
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
export const riapri = async (context: BrowserContext, pagina = "programma") => {
  const page = await context.newPage();
  await page.goto(`/trips/${d.viaggio}/${pagina}`);
  await expect(page.locator(".stage")).toBeVisible();
  return page;
};
export const nuovaVisita = (page: Page, nome: string) => js(page, `upsert('activities',{id:'n${nome.replace(/\W/g, "")}',name:${JSON.stringify(nome)},date:'2027-07-11',time:'09:00',until:'',place:'Osaka',kind:'visit',via:'',reserve:'',next:''},'Fatto')`);
export const cambia = (page: Page, campi: object, id = d.visita) => js(page, `upsert('activities',{...T.activities.find(a=>a.id==='${id}'),...${JSON.stringify(campi)}},'Fatto')`);
export const daInviare = (page: Page, n: number) => expect(page.locator("#offline")).toContainText(n === 1 ? "1 modifica da inviare" : `${n} modifiche da inviare`);
export const tuttoInviato = (page: Page) => expect.poll(() => js(page, "KIPPU.statoDi(T).quante"), { timeout: 15_000 }).toBe(0);
