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
  ammesso  BOOLEAN NOT NULL DEFAULT FALSE,  -- ha usato almeno una volta un invito (a un viaggio o all'app): può creare viaggi suoi
  eliminazione TEXT CHECK (eliminazione IN ('identita', 'finita'))   -- account eliminato: 'identita' = manca ancora l'accesso su Firebase (routes/me.ts)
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
  invito_scade TIMESTAMPTZ DEFAULT now() + interval '30 days',   -- vuoto = non scade (link di prima)
  cambiato    TIMESTAMPTZ NOT NULL DEFAULT now(),          -- l'ultima modifica, di chiunque (viaggio.ts)
  cambiato_da TEXT,                                        -- chi l'ha fatta: gli altri telefoni si aggiornano
  design    TEXT,                                          -- la copertina: "fuji", "med"... "own" = la foto in copertine
  budget    NUMERIC(14,2)                                  -- quanto pensate di spendere a testa, in euro
);

-- La foto di copertina di un viaggio, già rimpicciolita dal telefono ("data:image/webp;base64,...")
CREATE TABLE IF NOT EXISTS copertine (
  trip_id INTEGER PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
  dati    TEXT NOT NULL
);

-- I piccoli segni di un viaggio, uno per riga così due persone non si cancellano a vicenda:
--   risolto   → "Già organizzato" su un promemoria      (chiave: il promemoria, valore: il suo nome)
--   assegnato → chi pensa a un promemoria               (chiave: il promemoria, valore: uid)
--   libero    → "Lascia la giornata libera"             (chiave: il giorno)
--   preferito → il posto consigliato di una tappa       (chiave: l'id della tappa)
--   piano     → due versioni dello stesso viaggio       (chiave "a", "b", "c": i nomi; "stops12": in quali piani sta, es. "bc")
CREATE TABLE IF NOT EXISTS segni (
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  tipo    TEXT NOT NULL CHECK (tipo IN ('risolto', 'assegnato', 'libero', 'preferito', 'piano')),
  chiave  TEXT NOT NULL,
  valore  TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (trip_id, tipo, chiave)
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
  category       TEXT CHECK (category IN ('visita', 'cibo', 'escursione', 'shopping', 'trasporto', 'altro')),
  transfer       TEXT,          -- come ci arrivi dall'attività prima
  booked         TEXT,          -- cosa hai prenotato, es. "4 posti"
  transfer_after TEXT,          -- dopo l'ultima: come torni in hotel
  lat            DOUBLE PRECISION,   -- dove sta il luogo, se l'hai scelto dai suggerimenti
  lng            DOUBLE PRECISION    -- (senza: sulla mappa non c'è)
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
  type             TEXT NOT NULL CHECK (type IN ('volo', 'hotel', 'treno', 'bus', 'auto', 'altro')),
  title            TEXT NOT NULL,
  date             TEXT NOT NULL,
  code             TEXT,
  origin           TEXT,        -- es. "FCO"
  destination      TEXT,        -- es. "HND"
  depart_time      TEXT,        -- hotel: check-in
  arrive_time      TEXT,        -- hotel: check-out
  end_date         TEXT,        -- il giorno di arrivo (hotel: del check-out)
  place            TEXT,        -- hotel: la zona
  origin_city      TEXT,
  destination_city TEXT,
  baggage          TEXT,        -- es. "23 kg"
  duration         TEXT,        -- es. "13h 25m"
  prenotato        BOOLEAN NOT NULL DEFAULT TRUE,   -- false = ancora da prenotare
  link             TEXT,        -- la prenotazione online (solo http/https)
  numero           TEXT,        -- volo: es. "BR96"
  scalo            TEXT,        -- volo: es. "Taipei"
  posto            TEXT,        -- treno: carrozza e posto
  note             TEXT,
  zona_partenza    TEXT,        -- il fuso, es. "Europe/Rome" (vuoto nelle prenotazioni vecchie)
  zona_arrivo      TEXT,
  lat              DOUBLE PRECISION,
  lng              DOUBLE PRECISION,
  locale           TEXT         -- nome e indirizzo nella lingua del posto, da mostrare al tassista
);

-- Le tappe del percorso: Tokyo, poi Kyoto...
CREATE TABLE IF NOT EXISTS stops (
  id      SERIAL PRIMARY KEY,
  trip_id INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  city    TEXT NOT NULL,
  start   TEXT NOT NULL,
  "end"   TEXT NOT NULL,
  lat     DOUBLE PRECISION,
  lng     DOUBLE PRECISION,
  design  TEXT,                              -- l'immagine della tappa
  motivo  TEXT,                              -- il disegno del timbro nel passaporto
  visitata BOOLEAN NOT NULL DEFAULT FALSE    -- timbro raccolto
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
  creata_da  TEXT NOT NULL REFERENCES utenti(uid),
  pagata     BOOLEAN NOT NULL DEFAULT TRUE    -- false = prevista: conta nel budget, non nei saldi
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
  booking_id  INTEGER REFERENCES bookings(id) ON DELETE SET NULL,   -- eliminato il biglietto, il file torna nei Documenti
  nome        TEXT NOT NULL,
  tipo        TEXT NOT NULL,          -- application/pdf, image/jpeg ...
  dimensione  INTEGER NOT NULL,       -- in byte
  dati        BYTEA NOT NULL,
  creato_da   TEXT NOT NULL REFERENCES utenti(uid),
  creato_il   TIMESTAMPTZ NOT NULL DEFAULT now(),
  categoria   TEXT,                             -- "id", "visa"... (vuota: la indovina l'app dal nome)
  titolare    TEXT,                             -- di chi è il documento: un uid, o "gruppo"
  privato     BOOLEAN NOT NULL DEFAULT FALSE    -- true = lo vede solo chi l'ha caricato
);

-- Notifiche: l'indirizzo di ogni telefono o browser dove hai attivato le notifiche (lo dà Firebase).
-- Una persona può averne più di uno (telefono e Mac). Se sullo stesso telefono entra un altro, passa a lui.
CREATE TABLE IF NOT EXISTS notifiche_token (
  token     TEXT PRIMARY KEY,
  uid       TEXT NOT NULL REFERENCES utenti(uid) ON DELETE CASCADE,
  creato_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  dettagli  BOOLEAN NOT NULL DEFAULT FALSE   -- true = nome del viaggio e dettagli anche a schermo bloccato
);

-- ---------------------------------------------------------------
--  MAPPA (si aggiunge a un database che c'è già con: npm run aggiungi-tabelle)
-- ---------------------------------------------------------------

-- Dove sta un luogo, come l'aveva trovato OpenStreetMap: la usava la mappa di prima, adesso non la legge nessuno.
-- lat e lng vuoti = cercato ma non trovato
CREATE TABLE IF NOT EXISTS luoghi (
  testo TEXT PRIMARY KEY,
  lat   DOUBLE PRECISION,
  lng   DOUBLE PRECISION
);

-- Le risposte dei servizi della mappa (percorsi.ts): strade, tempi, zone e posti intorno, e le foto dei luoghi (foto.ts; lì la chiave è un'impronta). Comuni a tutti, senza dire chi ha chiesto;
-- la posizione dal vivo di una persona qui non entra mai. Si può svuotare quando si vuole: si richiedono da sole
CREATE TABLE IF NOT EXISTS mappa_copie (
  chiave TEXT PRIMARY KEY,       -- es. "strada|piedi|35.658,139.7016|35.6586,139.7454"
  dati   TEXT NOT NULL,          -- JSON
  quando TIMESTAMPTZ NOT NULL DEFAULT now()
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
  creata_da TEXT NOT NULL REFERENCES utenti(uid),
  wiki      TEXT                                    -- la voce di Wikipedia, per autore e licenza della foto
);

-- Quante mail e biglietti ognuno ha fatto leggere a Gemini, giorno per giorno.
-- Ogni lettura costa: al massimo 20 al giorno a testa (routes/booking.ts)
CREATE TABLE IF NOT EXISTS letture (
  uid    TEXT NOT NULL REFERENCES utenti(uid) ON DELETE CASCADE,
  giorno TEXT NOT NULL,          -- "AAAA-MM-GG", il giorno di Greenwich
  n      INTEGER NOT NULL,
  PRIMARY KEY (uid, giorno)
);

-- SideQuest: la partita di un viaggio (quest.ts): di chi è il turno, la carta in mano, punti, abilità, missioni fatte e inventate.
-- Una riga sola: ogni mossa la rilegge e la riscrive col viaggio bloccato (viaggio.ts)
CREATE TABLE IF NOT EXISTS quest (
  trip_id INTEGER PRIMARY KEY REFERENCES trips(id) ON DELETE CASCADE,
  partita JSONB NOT NULL
);

-- Le missioni che Gemini ha scritto per una città (missioni.ts). Comuni a tutti i viaggi: ogni città si chiede una volta sola
CREATE TABLE IF NOT EXISTS missioni (
  citta TEXT PRIMARY KEY,        -- es. "lisbona|39,-9"
  lista JSONB NOT NULL
);

-- Le righe nuove già arrivate, col codice che dà loro il telefono: così rimandarle non le crea due volte (richieste.ts).
-- riga = l'id creato; impronta = del contenuto, per riconoscere un codice riusato per un'altra cosa
CREATE TABLE IF NOT EXISTS richieste (
  chiave    TEXT NOT NULL,
  trip_id   INTEGER NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  riga      INTEGER,
  impronta  TEXT,
  creata_il TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (chiave, trip_id)
);

-- Ogni pagina chiede "le righe di questo viaggio": gli indici evitano di leggere quelle di tutti
CREATE INDEX IF NOT EXISTS activities_viaggio ON activities (trip_id);
CREATE INDEX IF NOT EXISTS bookings_viaggio ON bookings (trip_id);
CREATE INDEX IF NOT EXISTS checklist_viaggio ON checklist (trip_id);
CREATE INDEX IF NOT EXISTS stops_viaggio ON stops (trip_id);
CREATE INDEX IF NOT EXISTS spese_viaggio ON spese (trip_id);
CREATE INDEX IF NOT EXISTS rimborsi_viaggio ON rimborsi (trip_id);
CREATE INDEX IF NOT EXISTS allegati_viaggio ON allegati (trip_id);
CREATE INDEX IF NOT EXISTS idee_viaggio ON idee (trip_id);
CREATE INDEX IF NOT EXISTS members_persona ON members (uid);
CREATE INDEX IF NOT EXISTS notifiche_persona ON notifiche_token (uid);
