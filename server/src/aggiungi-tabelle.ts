// Aggiunge le tabelle nuove (spese, allegati, notifiche, luoghi, idee, letture) e le colonne nuove
// a un database che c'è già: `npm run aggiungi-tabelle` per quello di prova del Mac, `npm run aggiungi-tabelle:sito` per quello del sito.
// Prende da schema.sql solo quelle. Si può lanciare più volte (IF NOT EXISTS).
import { readFileSync } from "node:fs";
import { transazione } from "./db";

const NUOVE = ["cambi", "spese", "spese_pagatori", "spese_quote", "rimborsi", "allegati", "notifiche_token", "luoghi", "idee", "letture", "copertine", "segni", "richieste", "quest", "missioni", "mappa_copie"];
// via i commenti: un ";" scritto lì dentro spezzerebbe il comando
const schema = readFileSync(new URL("./schema.sql", import.meta.url), "utf8").replace(/--.*$/gm, "");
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
  "ALTER TABLE activities ADD CONSTRAINT activities_category_check CHECK (category IN ('visita', 'cibo', 'escursione', 'shopping', 'trasporto', 'altro'))",
  // Kippu 2.4.4: i campi che servono alla nuova interfaccia. Le colonne nuove sono facoltative:
  // l'app vecchia ancora online continua a funzionare anche dopo questo script
  "ALTER TABLE bookings DROP CONSTRAINT IF EXISTS bookings_type_check",
  "ALTER TABLE bookings ADD CONSTRAINT bookings_type_check CHECK (type IN ('volo', 'hotel', 'treno', 'bus', 'auto', 'altro'))",
  ...["trips design TEXT", "trips budget NUMERIC(14,2)",
    "bookings numero TEXT", "bookings scalo TEXT", "bookings posto TEXT", "bookings note TEXT",
    "bookings zona_partenza TEXT", "bookings zona_arrivo TEXT", "bookings lat DOUBLE PRECISION", "bookings lng DOUBLE PRECISION", "bookings locale TEXT",
    "stops lat DOUBLE PRECISION", "stops lng DOUBLE PRECISION", "stops design TEXT", "stops motivo TEXT",
    "stops visitata BOOLEAN NOT NULL DEFAULT FALSE",
    "spese pagata BOOLEAN NOT NULL DEFAULT TRUE",
    "allegati categoria TEXT", "allegati titolare TEXT", "allegati privato BOOLEAN NOT NULL DEFAULT FALSE",
    "idee wiki TEXT",
  ].map((c) => c.replace(/^(\w+) /, "ALTER TABLE $1 ADD COLUMN IF NOT EXISTS ")),
  // Due piani per lo stesso viaggio: un tipo di segno in più
  "ALTER TABLE segni DROP CONSTRAINT IF EXISTS segni_tipo_check",
  "ALTER TABLE segni ADD CONSTRAINT segni_tipo_check CHECK (tipo IN ('risolto', 'assegnato', 'libero', 'preferito', 'piano'))",
  // Eliminare un biglietto non elimina più i suoi file: tornano nei Documenti
  "ALTER TABLE allegati DROP CONSTRAINT IF EXISTS allegati_booking_id_fkey",
  "ALTER TABLE allegati ADD CONSTRAINT allegati_booking_id_fkey FOREIGN KEY (booking_id) REFERENCES bookings(id) ON DELETE SET NULL",
  // Qualità 2026-12: inviti con scadenza (quelli già mandati valgono altri 30 giorni), notifiche discrete, eliminazione ripetibile, doppioni riconosciuti dal contenuto
  "ALTER TABLE trips ADD COLUMN IF NOT EXISTS invito_scade TIMESTAMPTZ DEFAULT now() + interval '30 days'",
  "ALTER TABLE notifiche_token ADD COLUMN IF NOT EXISTS dettagli BOOLEAN NOT NULL DEFAULT FALSE",
  "ALTER TABLE utenti ADD COLUMN IF NOT EXISTS eliminazione TEXT CHECK (eliminazione IN ('identita', 'finita'))",
  "ALTER TABLE richieste ADD COLUMN IF NOT EXISTS impronta TEXT",
  // Dopo le tabelle e le colonne, gli indici
  ...schema.split(";").filter((c) => c.includes("CREATE INDEX IF NOT EXISTS")),
  // Kippu su invito: crea viaggi solo chi è entrato da un link. Chi è già in un viaggio lo è già
  "ALTER TABLE utenti ADD COLUMN IF NOT EXISTS ammesso BOOLEAN NOT NULL DEFAULT FALSE",
  "UPDATE utenti SET ammesso = TRUE WHERE NOT ammesso AND uid IN (SELECT uid FROM members)",
];

(async () => {
  await transazione(async (q) => { for (const c of comandi) await q.esegui(c); });   // tutto o niente: a metà non resta mai
  console.log(`Fatto: tabelle ${NUOVE.join(", ")} e colonne nuove`);
  process.exit(0);
})();
