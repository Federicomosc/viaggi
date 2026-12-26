// Le miniature di «La mia mappa»: la stessa zona di Kyoto in ogni stile, con le stesse regole della cartina vera.
//   npm run dev acceso su 5173, poi:  ../server/node_modules/.bin/tsx strumenti/anteprime.ts     → public/mappa/*.webp
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";
import { serverFinto } from "../e2e/finto.ts";

const STILI: [string, string, boolean, string?][] = [["standard", "standard", false], ["standard-scura", "standard", false, "scuro"], ["chiara", "chiara", false], ["scura", "scura", false], ["satellite", "satellite", false],
  ["semplice", "semplice", false], ["semplice-scura", "semplice", false, "scuro"], ["tre", "standard", true], ["tre-scura", "standard", true, "scuro"]];
const browser = await chromium.launch({ channel: "chrome" });
for (const tema of [undefined, "scuro"]) {
  const context = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 2, serviceWorkers: "block" }), page = await context.newPage();
  await serverFinto(page, { fuori: true, tema });
  await page.goto("http://localhost:5173/trips/7/mappa");
  await page.waitForFunction("typeof mpMappa!=='undefined'&&!!mpMappa&&mpMappa.loaded()", undefined, { timeout: 30_000 });
  for (const [nome, carta, tre] of STILI.filter((s) => s[3] === tema)) {
    await page.evaluate(([c, t]) => (0, eval)(`mpPreferisci({carta:'${c}',tre:${t}});mpCambiaStile()`), [carta, tre] as const);
    await page.waitForTimeout(1500);
    await page.evaluate(([t, z]) => (0, eval)(`mpMappa.jumpTo({center:${t ? "[135.7588,34.9874],zoom:15.3,pitch:58,bearing:-24" : `[135.7755,35.0045],zoom:${z},pitch:0,bearing:0`}})`), [tre, carta === "satellite" ? 11 : 14.1] as const);   // le foto dal satellite da vicino sono sfocate
    await page.waitForFunction("mpMappa.loaded()&&mpMappa.areTilesLoaded()", undefined, { timeout: 30_000 });
    await page.addStyleTag({ content: ".mp-segno,.mp-alto,.mp-sopra,.mp-mezzo,.mp-linguetta{display:none!important}" });
    await page.evaluate(() => (0, eval)("for(const l of mpMappa.getStyle().layers)if(l.id.startsWith('mp-'))mpMappa.setLayoutProperty(l.id,'visibility','none')"));
    await page.waitForTimeout(900);
    const b = (await page.locator("#geo").boundingBox())!, png = `public/mappa/${nome}.png`;
    await page.screenshot({ path: png, clip: { x: b.x + b.width / 2 - 104, y: b.y + b.height / 2 - 72, width: 208, height: 144 } });
    execFileSync("cwebp", ["-quiet", "-q", "78", "-resize", "312", "216", png, "-o", png.replace(".png", ".webp")]);
    rmSync(png);
  }
  await context.close();
}
await browser.close();
