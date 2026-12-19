-- =============================================================
--  LE TABELLE (Postgres, su Neon)
--  Servono per un database nuovo e vuoto.
--  "end" va tra virgolette: in Postgres è una parola riservata.
--  Le date sono testo "AAAA-MM-GG", come prima con SQLite.
-- =============================================================

-- La pagina Account: una riga per account Google (uid). Valori come in profilo.ts
CREATE TABLE IF NOT EXISTS utenti (
  uid      TEXT PRIMARY KEY,
  email    TEXT NOT NULL,
  nome     TEXT NOT NULL,
  cognome  TEXT NOT NULL DEFAULT '',
  parto_da TEXT NOT NULL DEFAULT '',
  accento  TEXT NOT NULL DEFAULT 'rosso'
           CHECK (accento IN ('rosso', 'blu', 'verde', 'viola', 'arancio', 'rosa')),
  tema     TEXT NOT NULL DEFAULT 'auto' CHECK (tema IN ('chiaro', 'scuro', 'auto')),
  foto     TEXT,          -- la foto di Google, aggiornata a ogni accesso: la vedono gli altri del viaggio
  -- sfondo: non più usato dall'app (la scelta è stata tolta), resta solo nel database
  sfondo   TEXT NOT NULL DEFAULT 'nessuno'
           CHECK (sfondo IN ('nessuno', 'puntini', 'righe', 'onde', 'griglia')),
  ammesso  BOOLEAN NOT NULL DEFAULT FALSE   -- è entrato almeno una volta da un invito: può creare viaggi suoi
);

-- I viaggi
CREATE TABLE IF NOT EXISTS trips (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  start     TEXT NOT NULL,
  "end"     TEXT NOT NULL,
  code      TEXT,                                          -- la sigla grande nella testata, es. "TYO"
  creato_da TEXT NOT NULL REFERENCES utenti(uid),          -- solo lui può eliminarlo e togliere qualcuno
  invito    TEXT NOT NULL UNIQUE,                          -- il codice nel link d'invito (invito.ts)
  cambiato    TIMESTAMPTZ NOT NULL DEFAULT now(),          -- l'ultima modifica, di chiunque (viaggio.ts)
  cambiato_da TEXT                                         -- chi l'ha fatta: gli altri telefoni si aggiornano
);

-- Chi è nel viaggio: un account (uid) per riga. Nome e foto stanno in utenti
CREATE TABLE IF NOT EXISTS members (
  id      SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  uid     TEXT NOT NULL REFERENCES utenti(uid),
  UNIQUE (trip_id, uid)
);

-- Il programma: ogni attività appartiene a un viaggio
CREATE TABLE IF NOT EXISTS activities (
  id             SERIAL PRIMARY KEY,
  trip_id        INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  date           TEXT NOT NULL,
  time           TEXT,          -- es. "10:30"
  end_time       TEXT,
  title          TEXT NOT NULL,
  place          TEXT,
  category       TEXT CHECK (category IN ('visita', 'cibo', 'shopping', 'trasporto', 'altro')),
  transfer       TEXT,          -- come ci arrivi dall'attività prima
  booked         TEXT,          -- cosa hai prenotato, es. "4 posti"
  transfer_after TEXT,          -- dopo l'ultima: come torni in hotel
  lat            DOUBLE PRECISION,   -- dove sta il luogo, se l'hai scelto dai suggerimenti
  lng            DOUBLE PRECISION    -- (senza: la mappa lo cerca dal testo, luoghi.ts)
);

-- Le cose da portare. done: 0 = da fare, 1 = fatto
CREATE TABLE IF NOT EXISTS checklist (
  id        SERIAL PRIMARY KEY,
  trip_id   INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  text      TEXT NOT NULL,
  done      INTEGER NOT NULL DEFAULT 0,
  category  TEXT CHECK (category IN ('documenti', 'elettronica', 'vestiti', 'igiene', 'altro')),
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL   -- chi ci pensa
);

-- Le prenotazioni: voli, hotel, treni...
CREATE TABLE IF NOT EXISTS bookings (
  id               SERIAL PRIMARY KEY,
  trip_id          INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  type             TEXT NOT NULL CHECK (type IN ('volo', 'hotel', 'treno', 'altro')),
  title            TEXT NOT NULL,
  date             TEXT NOT NULL,
  code             TEXT,
  origin           TEXT,        -- es. "FCO"
  destination      TEXT,        -- es. "HND"
  depart_time      TEXT,        -- hotel: check-in
  arrive_time      TEXT,        -- hotel: check-out
  end_date         TEXT,        -- hotel: il giorno del check-out
  place            TEXT,        -- hotel: la zona
  origin_city      TEXT,
  destination_city TEXT,
  baggage          TEXT,        -- es. "23 kg"
  duration         TEXT,        -- es. "13h 25m"
  prenotato        BOOLEAN NOT NULL DEFAULT TRUE,   -- false = ancora da prenotare
  link             TEXT         -- la prenotazione online (solo http/https)
);

-- Le tappe del percorso: Tokyo, poi Kyoto...
CREATE TABLE IF NOT EXISTS stops (
  id      SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  city    TEXT NOT NULL,
  start   TEXT NOT NULL,
  "end"   TEXT NOT NULL
);

-- ---------------------------------------------------------------
--  SPESE (si aggiungono a un database che c'è già con: npm run aggiungi-spese)
-- ---------------------------------------------------------------

-- I cambi di un giorno: quanto vale 1 euro in ogni valuta. Comuni a tutti i viaggi:
-- ogni giorno si chiede una volta sola al servizio dei cambi (cambi.ts)
CREATE TABLE IF NOT EXISTS cambi (
  data     TEXT NOT NULL,
  valuta   TEXT NOT NULL,
  per_euro DOUBLE PRECISION NOT NULL,
  PRIMARY KEY (data, valuta)
);

-- Una spesa. Le persone sono uid (non members.id): chi esce dal viaggio resta nei conti
CREATE TABLE IF NOT EXISTS spese (
  id         SERIAL PRIMARY KEY,
  trip_id    INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  titolo     TEXT NOT NULL,
  categoria  TEXT NOT NULL CHECK (categoria IN ('cibo', 'alloggio', 'trasporti', 'attivita', 'shopping', 'altro')),
  data       TEXT NOT NULL,
  importo    NUMERIC(14,2) NOT NULL,
  valuta     TEXT NOT NULL,
  divisione  TEXT NOT NULL CHECK (divisione IN ('uguale', 'importi', 'percentuali', 'quote')),
  cambio_del TEXT NOT NULL,          -- il giorno dei cambi usati davvero (per una data futura: l'ultimo che c'era)
  creata_da  TEXT NOT NULL REFERENCES utenti(uid)
);

-- Chi ha pagato e quanto (uno o più)
CREATE TABLE IF NOT EXISTS spese_pagatori (
  spesa_id INTEGER NOT NULL REFERENCES spese(id) ON DELETE CASCADE,
  uid      TEXT NOT NULL REFERENCES utenti(uid),
  importo  NUMERIC(14,2) NOT NULL,
  PRIMARY KEY (spesa_id, uid)
);

-- Chi c'entra: valore = quello che hai scritto (1, la cifra, la percentuale, le parti),
-- importo = quanto gli spetta, calcolato dal server (conti.ts)
CREATE TABLE IF NOT EXISTS spese_quote (
  spesa_id INTEGER NOT NULL REFERENCES spese(id) ON DELETE CASCADE,
  uid      TEXT NOT NULL REFERENCES utenti(uid),
  valore   NUMERIC(14,2) NOT NULL,
  importo  NUMERIC(14,2) NOT NULL,
  PRIMARY KEY (spesa_id, uid)
);

-- "Salda": un pagamento tra due persone, nella valuta del debito
CREATE TABLE IF NOT EXISTS rimborsi (
  id        SERIAL PRIMARY KEY,
  trip_id   INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  da        TEXT NOT NULL REFERENCES utenti(uid),
  a         TEXT NOT NULL REFERENCES utenti(uid),
  importo   NUMERIC(14,2) NOT NULL,
  valuta    TEXT NOT NULL,
  data      TEXT NOT NULL,
  creato_da TEXT NOT NULL REFERENCES utenti(uid)
);

-- Biglietti e documenti: un PDF o una foto, dentro il database (al massimo 4 MB, il limite di Vercel).
-- booking_id = il biglietto di una prenotazione, NULL = un documento del viaggio (passaporto, assicurazione)
CREATE TABLE IF NOT EXISTS allegati (
  id          SERIAL PRIMARY KEY,
  trip_id     INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  booking_id  INTEGER REFERENCES bookings(id) ON DELETE CASCADE,
  nome        TEXT NOT NULL,
  tipo        TEXT NOT NULL,          -- application/pdf, image/jpeg ...
  dimensione  INTEGER NOT NULL,       -- in byte
  dati        BYTEA NOT NULL,
  creato_da   TEXT NOT NULL REFERENCES utenti(uid),
  creato_il   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Notifiche: l'indirizzo di ogni telefono o browser dove hai attivato le notifiche (lo dà Firebase).
-- Una persona può averne più di uno (telefono e Mac). Se sullo stesso telefono entra un altro, passa a lui.
CREATE TABLE IF NOT EXISTS notifiche_token (
  token     TEXT PRIMARY KEY,
  uid       TEXT NOT NULL REFERENCES utenti(uid) ON DELETE CASCADE,
  creato_il TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------
--  MAPPA (si aggiunge a un database che c'è già con: npm run aggiungi-tabelle)
-- ---------------------------------------------------------------

-- Dove sta un luogo, come l'ha trovato OpenStreetMap (luoghi.ts). Comune a tutti i viaggi:
-- ogni testo si chiede una volta sola. lat e lng vuoti = cercato ma non trovato
CREATE TABLE IF NOT EXISTS luoghi (
  testo TEXT PRIMARY KEY,
  lat   DOUBLE PRECISION,
  lng   DOUBLE PRECISION
);

-- Le idee: posti che ti interessano ma non sono ancora in un giorno del programma.
-- Arrivano dalla ricerca o da "Cosa c'è vicino" nella mappa, e da lì si mettono nel programma
CREATE TABLE IF NOT EXISTS idee (
  id        SERIAL PRIMARY KEY,
  trip_id   INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  nome      TEXT NOT NULL,
  zona      TEXT,                                   -- es. "Shinjuku, Tokyo"
  tipo      TEXT,                                   -- es. "Ristorante"
  foto      TEXT,                                   -- un'immagine di Wikipedia, se c'è
  lat       DOUBLE PRECISION NOT NULL,
  lng       DOUBLE PRECISION NOT NULL,
  creata_da TEXT NOT NULL REFERENCES utenti(uid)
);

-- Quante mail e biglietti ognuno ha fatto leggere a Gemini, giorno per giorno.
-- Ogni lettura costa: al massimo 20 al giorno a testa (routes/booking.ts)
CREATE TABLE IF NOT EXISTS letture (
  uid    TEXT NOT NULL REFERENCES utenti(uid) ON DELETE CASCADE,
  giorno TEXT NOT NULL,          -- "AAAA-MM-GG", il giorno di Greenwich
  n      INTEGER NOT NULL,
  PRIMARY KEY (uid, giorno)
);
