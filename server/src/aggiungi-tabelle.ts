// Aggiunge le tabelle nuove (spese, allegati, notifiche, luoghi, idee, letture) e le colonne nuove
// a un database che c'è già: `npm run aggiungi-tabelle`.
// Prende da schema.sql solo quelle. Si può lanciare più volte (IF NOT EXISTS).
import { readFileSync } from "node:fs";
import { esegui } from "./db";

const NUOVE = ["cambi", "spese", "spese_pagatori", "spese_quote", "rimborsi", "allegati", "notifiche_token", "luoghi", "idee", "letture"];
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8");
const comandi = [
  ...schema.split(";").filter((c) => NUOVE.some((t) => c.includes(`CREATE TABLE IF NOT EXISTS ${t} (`))),
  // Le colonne arrivate dopo, in tabelle che c'erano già
  "ALTER TABLE activities ADD COLUMN IF NOT EXISTS lat DOUBLE PRECISION",
  "ALTER TABLE activities ADD COLUMN IF NOT EXISTS lng DOUBLE PRECISION",
  "ALTER TABLE idee ADD COLUMN IF NOT EXISTS foto TEXT",
  // Prenotazioni: "da prenotare" e il link alla prenotazione online (quelle che c'erano restano prenotate)
  "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS prenotato BOOLEAN NOT NULL DEFAULT TRUE",
  "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS link TEXT",
  // L'ultima modifica del viaggio: i telefoni degli altri la controllano e si aggiornano da soli
  "ALTER TABLE trips ADD COLUMN IF NOT EXISTS cambiato TIMESTAMPTZ NOT NULL DEFAULT now()",
  "ALTER TABLE trips ADD COLUMN IF NOT EXISTS cambiato_da TEXT",
  // Il tipo "trasporto" per le attività (voli, treni, trasferimenti): il controllo dei tipi ammessi si rifà
  "ALTER TABLE activities DROP CONSTRAINT IF EXISTS activities_category_check",
  "ALTER TABLE activities ADD CONSTRAINT activities_category_check CHECK (category IN ('visita', 'cibo', 'shopping', 'trasporto', 'altro'))",
  // Kippu su invito: crea viaggi solo chi è entrato da un link. Chi è già in un viaggio lo è già
  "ALTER TABLE utenti ADD COLUMN IF NOT EXISTS ammesso BOOLEAN NOT NULL DEFAULT FALSE",
  "UPDATE utenti SET ammesso = TRUE WHERE NOT ammesso AND uid IN (SELECT uid FROM members)",
];

(async () => {
  for (const c of comandi) await esegui(c);
  console.log(`Fatto: tabelle ${NUOVE.join(", ")} e colonne nuove`);
  process.exit(0);
})();
