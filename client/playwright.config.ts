// Le prove nel browser: `npm run test:browser` (cartella client/). Usa Chrome del Mac; il server è finto (e2e/finto.ts), il database vero non si tocca mai.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: 3,
  use: { baseURL: "http://localhost:5190", channel: "chrome", locale: "it-IT", timezoneId: "Europe/Rome" },
  projects: [{ name: "app", testIgnore: /finale/ }, { name: "finale", testMatch: /finale/, use: { baseURL: "http://localhost:5192" }, fullyParallel: false }],
  webServer: [{ command: "npx vite --config e2e/vite.config.ts --port 5190 --strictPort --bypass-lock", url: "http://localhost:5190", env: { VITE_LOGIN_LOCALE: "io", VITE_FIREBASE_API_KEY: "finta", VITE_FIREBASE_PROJECT_ID: "finto", VITE_FIREBASE_APP_ID: "finta" } },
    { command: "npx vite build --config e2e/finale.config.ts && npx vite preview --config e2e/finale.config.ts --port 5192 --strictPort", url: "http://localhost:5192" }],
});
