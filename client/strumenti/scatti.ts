// Schermate della mappa su una COPIA di un viaggio vero, coi servizi veri: niente viene scritto nel viaggio.
//   ../server/node_modules/.bin/tsx strumenti/scatti.ts <viaggio.json> <cartella> [formati] [scene]
// viaggio.json = GET /api/trips/N/tutto. Il server vero (3001) risponde solo a mappa, foto e ristoranti; tutto il resto è finto.
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { serverFinto } from "../e2e/finto.ts";

const [file, cartella, soloFormati, soloScene] = process.argv.slice(2), base = "http://localhost:5173", copia = JSON.parse(readFileSync(file, "utf8"));
const FORMATI: Record<string, { w: number; h: number; tema?: string; tocco?: boolean }> = {
  piccolo: { w: 320, h: 568, tocco: true }, tel: { w: 390, h: 844, tocco: true }, scuro: { w: 390, h: 844, tema: "scuro", tocco: true }, grande: { w: 430, h: 932, tocco: true },
  tablet: { w: 820, h: 1180, tocco: true }, mac: { w: 1440, h: 900 }, macscuro: { w: 1440, h: 900, tema: "scuro" },
};
const PRIMA = "2026-12-25T10:00:00+01:00", DURANTE = "2027-07-20T09:00:00+09:00", DOPO = "2027-08-20T10:00:00+02:00";
// [nome, quando, che cosa fare sulla mappa]. Una scena che in questa versione non c'è si salta
const primoLuogo = "(q)=>[...mpLuoghi().values()].find(l=>q.test(l.nome)&&l.xy)?.id";
const SCENE: [string, string, string][] = [
  ["01-viaggio", PRIMA, "mpVista('viaggio')"], ["02-viaggio-esteso", PRIMA, "mpVista('viaggio');mpAltezza(2)"],
  ["03-citta", PRIMA, "mpVista('viaggio');mpScegli('s'+mpCitta().find(c=>/Kyoto/.test(c.s.city)).s.id)"],
  ["04-giorno", PRIMA, "mpVista('giorno');mpGiornoVai('2027-07-20')"], ["05-giorno-esteso", PRIMA, "mpVista('giorno');mpGiornoVai('2027-07-20');mpAltezza(2)"],
  ["06-arrivo", PRIMA, "mpVista('giorno');mpGiornoVai('2027-07-17');mpAltezza(2)"],
  ["07-luogo", PRIMA, `mpVista('idee');mpScegli((${primoLuogo})(/fushimi inari/i))`], ["08-luogo-esteso", PRIMA, `mpVista('idee');mpScegli((${primoLuogo})(/fushimi inari/i));mpAltezza(2)`],
  ["09-adesso-prima", PRIMA, "mpVista('adesso')"], ["10-adesso-durante", DURANTE, "mpVista('adesso')"], ["11-adesso-dopo", DOPO, "mpVista('adesso')"],
  ["12-esplora", PRIMA, "mpGiornoVai('2027-07-20');mpVista('esplora');new Promise(r=>setTimeout(r,12000))"], ["13-esplora-risultati", PRIMA, "mpGiornoVai('2027-07-20');mpVista('esplora');void mpEsplora('vedere');new Promise(r=>setTimeout(r,12000))"],
  ["14-idee", PRIMA, "mpVista('idee')"], ["15-idee-esteso", PRIMA, "mpVista('idee');mpAltezza(2)"], ["16-mia", PRIMA, "mpVista('mia');mpAltezza(2)"],
  ["17-quartiere", PRIMA, "mpGiornoVai('2027-07-20');mpVista('giorno');mpAltezza(0);mpMappa.jumpTo({center:[135.775,35.003],zoom:14.6})"],
];
const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
const browser = await chromium.launch({ channel: "chrome" });
mkdirSync(cartella, { recursive: true });
async function formato(nome: string) {
  const f = FORMATI[nome];
  for (const quando of [PRIMA, DURANTE, DOPO]) {
    const scene = SCENE.filter((s) => s[1] === quando && (!soloScene || new RegExp(soloScene).test(s[0])));
    if (!scene.length) continue;
    const context = await browser.newContext({ viewport: { width: f.w, height: f.h }, hasTouch: f.tocco, isMobile: f.tocco, deviceScaleFactor: f.tocco ? 2 : 1, locale: "it-IT", timezoneId: "Europe/Rome", serviceWorkers: "block" });
    const page = await context.newPage(), finto = await serverFinto(page, { fuori: true, tema: f.tema });
    finto.viaggio = { ...structuredClone(copia), trip: { ...copia.trip, id: 7 } };
    await page.route((u) => /^\/api\/(mappa|foto|ristoranti)/.test(u.pathname), async (r) => {
      const q = r.request();
      try { const v = await fetch(q.url().replace(":5173", ":3001"), { method: q.method(), headers: { "Content-Type": "application/json" }, body: q.postData() ?? undefined }); await r.fulfill({ status: v.status, headers: { "x-kippu": "1", "content-type": v.headers.get("content-type") ?? "" }, body: Buffer.from(await v.arrayBuffer()) }); } catch { await r.abort().catch(() => {}); }
    });
    await page.clock.setFixedTime(new Date(quando));
    page.on("pageerror", (e) => console.log(nome, "ERRORE", e.message));
    await page.goto(`${base}/trips/7/mappa`);
    await page.waitForFunction("typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()", undefined, { timeout: 30_000 }).catch(() => console.log(nome, "cartina lenta"));
    for (const [scena, , codice] of scene) {
      try { await js(page, `(()=>{${codice}})()`); } catch (e) { console.log(nome, scena, "saltata:", (e as Error).message.split("\n")[0]); continue; }
      await page.waitForTimeout(scena.includes("risultati") ? 7000 : 2800);
      await page.screenshot({ path: `${cartella}/${nome}-${scena}.png` });
      await js(page, "(()=>{if(mp.scelto||mp.foglio)mpDeseleziona();mpAltezza(1,{anima:false})})()").catch(() => {});
    }
    await context.close();
  }
  console.log("fatto", nome);
}
const nomi = soloFormati ? soloFormati.split(",") : Object.keys(FORMATI);
for (let i = 0; i < nomi.length; i += 3) await Promise.all(nomi.slice(i, i + 3).map(formato));
await browser.close();
