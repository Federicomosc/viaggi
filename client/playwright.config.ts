// Le prove nel browser: `npm run test:browser` (cartella client/). Usa Chrome del Mac; il server è finto (e2e/finto.ts), il database vero non si tocca mai.
import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:5190", channel: "chrome", locale: "it-IT", timezoneId: "Europe/Rome" },
  webServer: { command: "npx vite --config e2e/vite.config.ts --port 5190 --strictPort --bypass-lock", url: "http://localhost:5190", env: { VITE_LOGIN_LOCALE: "io" } },
});
