// Rifà il PDF dalla guida: `node pdf.mjs`, da questa cartella.
import { chromium } from "../../client/node_modules/@playwright/test/index.mjs";
const qui = (f) => new URL(f, import.meta.url);
const browser = await chromium.launch({ channel: "chrome" });
const pg = await browser.newPage();
await pg.goto(qui("guida.html").href, { waitUntil: "load" });
await pg.evaluate(() => document.fonts.ready);
const rotte = await pg.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
if (rotte.length) throw new Error("Immagini mancanti: " + rotte.join(", "));
await pg.pdf({ path: qui("Kippu-guida.pdf").pathname, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true });
await browser.close();
