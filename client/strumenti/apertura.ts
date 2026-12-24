// Quanto ci mette Kippu ad aprirsi quando il viaggio è già sul telefono, con una rete sempre più debole. App compilata, postino e Firebase veri, server in memoria:
//   VITE_FIREBASE_API_KEY=finta VITE_FIREBASE_PROJECT_ID=finto VITE_FIREBASE_APP_ID=finta npx vite build --outDir <cartella>
//   ../server/node_modules/.bin/tsx strumenti/apertura.ts <cartella>
// Il tempo va dall'indirizzo premuto al viaggio sullo schermo. Mediana / peggiore di 5
import { spawn } from "node:child_process";
import { chromium, type Page } from "@playwright/test";

const base = "http://localhost:5195", cartella = process.argv[2];
const banco = async (data: object) => (await fetch(`${base}/prova`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })).json();
const server = spawn("npm", ["run", "prova:vera", "--prefix", "../server", "--", cartella, "5195"], { detached: true, stdio: "ignore" });
try {
  for (let i = 0; !(await fetch(base).then((r) => r.ok, () => false)); i++) { if (i > 60) throw new Error("Il server non parte"); await new Promise((ok) => setTimeout(ok, 500)); }
  const browser = await chromium.launch({ channel: "chrome", args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] });
  const { viaggio } = await banco({ daCapo: true }), context = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "it-IT" });
  let ritardo = 0;
  // Firebase ricontrolla chi sei a ogni apertura: anche lui sta dietro la rete debole
  await context.route(/googleapis\.com/, async (r) => {
    await new Promise((ok) => setTimeout(ok, ritardo));
    await r.fulfill({ json: { users: [{ localId: "ada", email: "ada@test.it", emailVerified: true }] } }).catch(() => {});
  });
  const pronta = async (page: Page) => { await page.locator(".stage").waitFor({ timeout: 60_000 }); return page.evaluate(() => (window as unknown as { pronta: number }).pronta); };
  await context.addInitScript(() => new MutationObserver((_, o) => { if (document.querySelector(".stage")) { (window as unknown as { pronta: number }).pronta = performance.now(); o.disconnect(); } }).observe(document, { childList: true, subtree: true }));
  const prima = await context.newPage();
  await prima.goto(base);
  await prima.locator(".accesso").waitFor();
  await prima.evaluate(() => new Promise<void>((ok) => {
    const r = indexedDB.open("firebaseLocalStorageDb", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("firebaseLocalStorage", { keyPath: "fbase_key" });
    r.onsuccess = () => {
      const t = r.result.transaction("firebaseLocalStorage", "readwrite");
      t.objectStore("firebaseLocalStorage").put({ fbase_key: "firebase:authUser:finta:[DEFAULT]", value: { uid: "ada", email: "ada@test.it", emailVerified: true, isAnonymous: false, providerData: [], apiKey: "finta", appName: "[DEFAULT]", createdAt: "1", lastLoginAt: "1", stsTokenManager: { refreshToken: "finto", accessToken: "ada|finto", expirationTime: Date.now() + 864e5 } } });
      t.oncomplete = () => { r.result.close(); ok(); };
    };
  }));
  await prima.goto(`${base}/trips/${viaggio}/programma`);
  await pronta(prima);
  await prima.waitForFunction(async (u) => !!navigator.serviceWorker.controller && !!(await caches.match(u, { ignoreVary: true })) && !!(await caches.match("/", { ignoreVary: true })), `/api/trips/${viaggio}/tutto`, { timeout: 20_000 });
  await prima.waitForTimeout(1500);
  await prima.close();
  const esiti: Record<string, string> = {};
  for (const [nome, ms] of [["rete buona, 50 ms", 50], ["debole, 800 ms", 800], ["molto debole, 2500 ms", 2500], ["non risponde mai", 60_000]] as const) {
    ritardo = ms;
    await banco({ ritardo: ms });
    const tempi: number[] = [];
    for (let i = 0; i < (ms > 5000 ? 2 : 5); i++) {
      const page = await context.newPage();
      void page.goto(`${base}/trips/${viaggio}/programma`).catch(() => {});
      tempi.push(await pronta(page));
      await page.close();
    }
    tempi.sort((a, b) => a - b);
    esiti[nome] = `${Math.round(tempi[tempi.length >> 1])} / ${Math.round(tempi.at(-1)!)} ms`;
  }
  console.log(JSON.stringify(esiti, null, 1));
} finally {
  process.kill(-server.pid!);
}
process.exit();   // senza aspettare le richieste finte ancora ferme
