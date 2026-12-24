// Fotografa le sette sezioni a 390 e 1440 px, in chiaro e scuro, col viaggio finto:
//   ../server/node_modules/.bin/tsx strumenti/galleria.ts http://localhost:5190 ../doc/qualita/dopo
// L'indirizzo è quello di un server delle prove (e2e/vite.config.ts): mai il sito vero.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { serverFinto } from "../e2e/finto.ts";

const [base, dove] = process.argv.slice(2);
if (new URL(base).hostname !== "localhost") throw new Error("Solo su localhost");
mkdirSync(dove, { recursive: true });
const PAGINE = ["panoramica", "programma", "mappa", "prenotazioni", "spese", "valigia", "documenti"];
const browser = await chromium.launch({ channel: "chrome" });
const lavori = [390, 1440].flatMap((w) => ["chiaro", "scuro"].flatMap((tema) => PAGINE.map((p) => ({ w, tema, p }))));
const uno = async () => {
  for (let l = lavori.shift(); l; l = lavori.shift()) {
    const page = await browser.newPage({ viewport: { width: l.w, height: l.w === 390 ? 844 : 900 }, reducedMotion: "reduce", locale: "it-IT", timezoneId: "Europe/Rome", colorScheme: l.tema === "scuro" ? "dark" : "light" });
    await page.clock.setFixedTime(new Date("2027-07-10T09:00:00+02:00"));
    await serverFinto(page, { tema: l.tema });
    await page.goto(`${base}/trips/7/${l.p}`);
    await page.waitForFunction(() => document.querySelector("#app")!.children.length > 0 && !document.querySelector(".accesso"));
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${dove}/${l.p}-${l.w}-${l.tema}.png`, animations: "disabled" });
    await page.close();
  }
};
await Promise.all([uno(), uno(), uno()]);
await browser.close();
