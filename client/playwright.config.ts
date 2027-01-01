// Le prove nel browser: `npm run test:browser` (cartella client/). Usa Chrome del Mac; il server è finto (e2e/finto.ts), il database vero non si tocca mai.
import { defineConfig } from "@playwright/test";

const VERI = [["vero", /\/vero\.spec/, 5194], ["mirate", /mirate\.vero/, 5197, /Q0[1-4]/], ["mirate-2", /mirate\.vero/, 5200, /^(?!.*Q0[1-4])/], ["versioni", /versioni\.vero/, 5198], ["creazione", /creazione\.vero/, 5199], ["apertura", /apertura\.vero/, 5201]] as [string, RegExp, number, RegExp?][];   // il file più lungo è diviso in due, su due server
const LENTO = !!process.env.CI;
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  // Il computer di GitHub è lento e senza scheda grafica: meno prove insieme e più tempo per ognuna (e le divide in quattro, controlli.yml)
  workers: LENTO ? 2 : 8,
  timeout: LENTO ? 120_000 : 30_000,
  expect: { timeout: LENTO ? 20_000 : 5_000 },
  retries: LENTO ? 1 : 0,   // chi passa solo alla seconda resta scritto come «flaky»
  // Nessuna prova esce da questo computer: ogni altro indirizzo non esiste
  use: { baseURL: "http://localhost:5190", channel: process.env.CHROME_BIN ? undefined : "chrome", launchOptions: { executablePath: process.env.CHROME_BIN, args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1"] }, locale: "it-IT", timezoneId: "Europe/Rome" },
  projects: [{ name: "app", testIgnore: /finale|vero/ }, { name: "finale", testMatch: /finale/, use: { baseURL: "http://localhost:5192" }, fullyParallel: false },
    // Ognuno col suo server: dentro un file una prova alla volta, i file insieme
    ...VERI.map(([name, testMatch, porta, grep]) => ({ name, testMatch, grep, use: { baseURL: `http://localhost:${porta}` }, fullyParallel: false, workers: 1 }))],
  webServer: [// Compilata ma «di sviluppo»: accesso finto e niente postino, con pochi file da chiedere a ogni apertura. Compilarla costa un decimo di secondo
    { command: "npx vite build --config e2e/vite.config.ts --mode development && npx vite preview --config e2e/vite.config.ts --port 5190 --strictPort", url: "http://localhost:5190", env: { NODE_ENV: "development", VITE_LOGIN_LOCALE: "io", VITE_FIREBASE_API_KEY: "finta", VITE_FIREBASE_PROJECT_ID: "finto", VITE_FIREBASE_APP_ID: "finta" } },
    { command: "npx vite build --config e2e/finale.config.ts && VERSIONE=b npx vite build --config e2e/finale.config.ts && npx vite preview --config e2e/finale.config.ts --port 5192 --strictPort", url: "http://localhost:5192" },
    // Il server vero, su un database in memoria (server/strumenti/prova-vera.mts)
    ...VERI.map(([, , porta]) => ({ command: `npm run prova:vera --prefix ../server -- ../client/test-results/finale ${porta}`, url: `http://localhost:${porta}` }))],
});
