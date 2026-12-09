// Aggiunge le tabelle nuove (spese, allegati, notifiche, luoghi) a un database che c'è già: `npm run aggiungi-tabelle`.
// Prende da schema.sql solo quelle. Si può lanciare più volte (IF NOT EXISTS).
import { readFileSync } from "node:fs";
import { esegui } from "./db";

const NUOVE = ["cambi", "spese", "spese_pagatori", "spese_quote", "rimborsi", "allegati", "notifiche_token", "luoghi"];
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const comandi = schema.split(";").filter((c) => NUOVE.some((t) => c.includes(`CREATE TABLE IF NOT EXISTS ${t} (`)));

(async () => {
  for (const c of comandi) await esegui(c);
  console.log(`Fatto: ${comandi.length} tabelle (${NUOVE.join(", ")})`);
  process.exit(0);
})();
