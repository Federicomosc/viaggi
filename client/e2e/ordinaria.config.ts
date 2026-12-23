// Due collaudi che non girano con gli altri perché vogliono una cartella già compilata: ordinaria.vero.ts prova dist/ (prima serve `npm run build`),
// passaggio.vero.ts prova CARTELLA=<build di prima> che si aggiorna alla build nuova
import { defineConfig } from "@playwright/test";
import base from "../playwright.config.ts";

const { CARTELLA = "../client/dist" } = process.env;
export default defineConfig({
  testDir: ".", testMatch: process.env.CARTELLA ? "passaggio.vero.ts" : "ordinaria.vero.ts", workers: 1, outputDir: "../test-results/ordinaria",
  use: { ...base.use, baseURL: "http://localhost:5195" },
  webServer: { command: `npm run prova:vera --prefix ../../server -- "${CARTELLA}" 5195`, url: "http://localhost:5195" },
});
