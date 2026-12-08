-- =============================================================
--  LE TABELLE (Postgres, su Neon)
--  Servono per un database nuovo e vuoto (per quello di prima c'è
--  passa-a-condivisione.ts, che lo porta in questa forma).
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
           CHECK (sfondo IN ('nessuno', 'puntini', 'righe', 'onde', 'griglia'))
);

-- I viaggi
CREATE TABLE IF NOT EXISTS trips (
  id        SERIAL PRIMARY KEY,
  name      TEXT NOT NULL,
  start     TEXT NOT NULL,
  "end"     TEXT NOT NULL,
  code      TEXT,                                          -- la sigla grande nella testata, es. "TYO"
  creato_da TEXT NOT NULL REFERENCES utenti(uid),          -- solo lui può eliminarlo e togliere qualcuno
  invito    TEXT NOT NULL UNIQUE                           -- il codice nel link d'invito (invito.ts)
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
  category       TEXT CHECK (category IN ('visita', 'cibo', 'shopping', 'altro')),
  transfer       TEXT,          -- come ci arrivi dall'attività prima
  booked         TEXT,          -- cosa hai prenotato, es. "4 posti"
  transfer_after TEXT           -- dopo l'ultima: come torni in hotel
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
  duration         TEXT         -- es. "13h 25m"
);

-- Le tappe del percorso: Tokyo, poi Kyoto...
CREATE TABLE IF NOT EXISTS stops (
  id      SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  city    TEXT NOT NULL,
  start   TEXT NOT NULL,
  "end"   TEXT NOT NULL
);
