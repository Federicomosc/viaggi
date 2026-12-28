# Viaggi condivisi: piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ognuno vede solo i suoi viaggi; si entra in un viaggio con un link d'invito; tutti uguali, solo il creatore elimina e toglie.

**Architecture:** `members` collega viaggio e account (`uid`); `trips` ha `creato_da` e `invito`. Un middleware unico (`viaggio.ts`) davanti a tutte le rotte con un id controlla che tu sia nel viaggio. Rotte nuove `/api/inviti/:codice`; pagina nuova `/invito/:codice` nel client.

**Tech Stack:** Express 5 + TypeScript (tsx), `pg` su Neon, firebase-admin · React 19 + Vite + React Router 8. Test: `node:test` con `tsx --test`.

**Spec:** `doc/progetti/design-condivisione-viaggi.md`

## Global Constraints
- Testi dell'interfaccia e commenti in italiano, nello stile dei file esistenti (commenti che spiegano il perché a chi impara).
- Nessuna dipendenza nuova (il codice d'invito usa `node:crypto`).
- Codice d'invito: `crypto.randomBytes(9).toString("base64url")`, 12 caratteri.
- Chi non è nel viaggio riceve **404 `{ error: "Viaggio non trovato" }`**, mai un 403 che riveli che il viaggio esiste.
- Messaggi fissi: 403 `"Solo chi ha creato il viaggio può eliminarlo"`, 403 `"Solo chi ha creato il viaggio può togliere qualcuno"`, 403 `"Il creatore può solo eliminare il viaggio"`, 404 `"Questo invito non è più valido"`.
- Fino al Task 7 il server sul Mac usa **solo il branch di sviluppo** di Neon. Il database vero si tocca solo nel Task 7, con l'ok dell'utente. Il push lo fa l'utente.
- Commit dopo ogni task, con la riga `Co-Authored-By` del progetto.

## Review Focus
1. **Chi non è nel viaggio usa l'id di una riga** (es. `DELETE /api/activities/5` di un viaggio altrui, o `/api/trips/abc`): 404, niente cambiato, mai 500 → test in Task 2.
2. **Link vecchio dopo "Nuovo link"**: 404 "Questo invito non è più valido" → test in Task 4.
3. **Invito aperto due volte, o da chi è già dentro**: nessuna riga doppia in `members`, la pagina offre "Apri il viaggio" → test in Task 4.
4. **Il creatore prova a uscire / un altro prova a togliere qualcuno o a eliminare il viaggio**: 403 con il messaggio giusto e **non** ti fa uscire dall'app (oggi `api.ts` fa logout su ogni 403) → test in Task 3, correzione in Task 5.
5. **Invito aperto senza essere entrati**: dopo "Entra con Google" si resta su `/invito/:codice`, non si finisce nella Home → prova manuale in Task 5 e Task 7.

---

### Task 1: Branch di sviluppo e passaggio del database

**Files:**
- Create: `server/src/invito.ts`, `server/src/invito.test.ts`
- Create: `server/src/passa-a-condivisione.ts`
- Modify: `server/src/schema.sql` (tabelle nella forma nuova), `server/package.json` (script)
- Delete: `server/src/copia-su-neon.ts` e il suo script (servito una volta sola, non funzionerebbe con le tabelle nuove)

**Interfaces:**
- Produces: `nuovoCodice(): string` in `invito.ts`.
- Produces (database): `utenti.foto TEXT`; `trips.creato_da TEXT NOT NULL REFERENCES utenti(uid)`, `trips.invito TEXT NOT NULL UNIQUE`; `members(id, trip_id, uid TEXT NOT NULL REFERENCES utenti(uid), UNIQUE (trip_id, uid))`, senza `name` e `is_me`.

- [ ] **Step 1 (utente): branch su Neon.** Console Neon → progetto → Branches → *Create branch* `sviluppo` da `main`. Copiare la sua connection string (pooled) in `server/.env` come `DATABASE_URL`; la riga vecchia resta commentata come `# DATABASE_URL_VERO=...`.
- [ ] **Step 2: verifica il branch.** Uno script usa-e-getta che stampa l'host di `DATABASE_URL` e `SELECT count(*) FROM trips`. Atteso: host **diverso** da `ep-rapid-boat-bj5pnn2c…`, 2 viaggi.
- [ ] **Step 3: test che fallisce** in `invito.test.ts`: `nuovoCodice()` corrisponde a `/^[A-Za-z0-9_-]{12}$/`; due chiamate danno codici diversi.
- [ ] **Step 4:** `npm test` → FAIL (`nuovoCodice` non esiste).
- [ ] **Step 5: `nuovoCodice()`** in `invito.ts`.
- [ ] **Step 6:** `npm test` → PASS.
- [ ] **Step 7: `passa-a-condivisione.ts`**, script `"passa-a-condivisione": "tsx --env-file=.env src/passa-a-condivisione.ts"`, argomento: la tua email. Un solo `Client` di `pg`, tutto dentro `BEGIN … COMMIT` (`ROLLBACK` su errore). Se `members.uid` esiste già: stampa "Già fatto" ed esce. Passi in quest'ordine: aggiunge le colonne (ancora nullable) → trova il tuo `uid` in `utenti` dall'email (se manca: errore "Entra almeno una volta nell'app con questa email") → `trips.creato_da` = tu e `invito = nuovoCodice()` per ogni viaggio → la riga `is_me = 1` di ogni viaggio prende `uid` = tu; dove non c'è, la inserisce → voci della Valigia delle persone "solo nome": `text = text || ' (' || name || ')'`, `member_id = NULL` → `DELETE FROM members WHERE uid IS NULL` → `DROP COLUMN name, is_me` → `NOT NULL`, `UNIQUE (trip_id, uid)`, `UNIQUE (invito)`. Alla fine stampa i viaggi con creatore e numero di persone.
- [ ] **Step 8: `schema.sql`** riscritto nella forma nuova (per un database da zero); via `copia-su-neon.ts` e il suo script.
- [ ] **Step 9: prova sul branch.** `npm run passa-a-condivisione -- <email>`. Atteso: 2 viaggi tuoi, Tokyo con 1 persona; `SELECT text FROM checklist WHERE text LIKE '%(%'` → "Biglietti stampati (Giulia)", "Scarpe comode (Marco)". Seconda esecuzione → "Già fatto".
- [ ] **Step 10: commit.**

### Task 2: Login aperto e controllo unico "sei nel viaggio?"

**Files:**
- Modify: `server/src/login.ts`, `server/src/routes/me.ts`, `server/src/index.ts`, `server/.env.example`, `server/package.json`
- Create: `server/src/viaggio.ts`, `server/src/viaggio.test.ts`, `server/src/viaggio.dbtest.ts`

**Interfaces:**
- Produces: `res.locals.utente = { uid: string; email: string; name?: string; foto: string | null }`.
- Produces: `assicuraProfilo(utente: typeof res.locals.utente): Promise<void>` esportata da `routes/me.ts`: `INSERT … ON CONFLICT (uid) DO UPDATE SET foto = EXCLUDED.foto` (nome e cognome da `nomeDaGoogle` solo alla prima volta). `GET /api/me` la usa al posto del suo INSERT.
- Produces in `viaggio.ts`:
  - `type Tabella = "trips" | "activities" | "bookings" | "checklist" | "stops" | "members"`
  - `viaggioDaIndirizzo(path: string): { tabella: Tabella; id: number } | null`
  - `permesso(uid: string, tabella: Tabella, id: number): Promise<{ tripId: number; seiCreatore: boolean } | null>`
  - `controllaViaggio(req, res, next)`: middleware; mette `res.locals.viaggio = { id: number; seiCreatore: boolean }`.

- [ ] **Step 1: test che falliscono** in `viaggio.test.ts` per `viaggioDaIndirizzo`:
  - `"/trips/7"`, `"/trips/7/activities"`, `"/trips/7/nuovo-link"` → `{ tabella: "trips", id: 7 }`
  - `"/activities/5"` → `{ tabella: "activities", id: 5 }`; idem `bookings`, `checklist`, `stops`, `members`
  - `"/trips/abc"` e `"/activities/abc"` → tabella giusta, `Number.isNaN(id)` vero
  - `"/trips"`, `"/me"`, `"/inviti/k3J9xQ7mPa_-"`, `"/sconosciuta/5"` → `null`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: `viaggioDaIndirizzo`**: `/trips/<qualsiasi>` (con o senza altro dopo) → trips; `/(activities|bookings|checklist|stops|members)/<qualsiasi>` senza altro dopo → quella tabella; `id = Number(segmento)`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: `permesso`**: per `trips` cerca il viaggio con `id`; per le altre tabelle prima il `trip_id` della riga (nome tabella solo da `Tabella`, mai dall'indirizzo). Una sola query con `JOIN members m ON m.trip_id = t.id AND m.uid = ?`; `seiCreatore = t.creato_da = uid`. Nessuna riga → `null`.
- [ ] **Step 6: `controllaViaggio`**: `viaggioDaIndirizzo(req.path)`; `null` → `next()`; id non intero o `permesso` `null` → 404 "Viaggio non trovato"; altrimenti `res.locals.viaggio` e `next()`. In `index.ts`: `app.use("/api", richiediLogin, controllaViaggio)`.
- [ ] **Step 7: test col database** in `viaggio.dbtest.ts`, script `"test:db": "tsx --env-file=.env --test src/*.dbtest.ts"`. Se `DATABASE_URL` contiene `ep-rapid-boat-bj5pnn2c` lancia un errore ("Non sul database vero"). Prepara utenti `test-a`, `test-b`, un viaggio di A (A in `members`) con un'attività; alla fine cancella viaggio e utenti. Test:
  - `permesso("test-a", "trips", viaggio)` → `{ tripId: viaggio, seiCreatore: true }`
  - `permesso("test-a", "activities", attività)` → stesso risultato
  - `permesso("test-b", "trips", viaggio)` e `permesso("test-b", "activities", attività)` → `null`
  - `permesso("test-a", "activities", 999999)` → `null`
- [ ] **Step 8:** `npm run test:db` → PASS (il codice c'è già: se fallisce, è `permesso` da correggere).
- [ ] **Step 9: login aperto.** `login.ts`: via `ammessi`, `ALLOWED_EMAILS` e il 403 "non è tra quelli ammessi"; resta 403 solo se il pass non ha email; `foto: utente.picture ?? null`. Via `ALLOWED_EMAILS` da `.env.example`. `me.ts` usa `assicuraProfilo`.
- [ ] **Step 10:** `npm test` e `npm run test:db` → PASS. Avvia il server: senza pass `/api/trips/1` → 401.
- [ ] **Step 11: commit.**

### Task 3: Rotte dei viaggi e delle persone

**Files:**
- Modify: `server/src/routes/trips.ts`, `server/src/routes/members.ts`
- Create: `server/src/permessi.ts`, `server/src/permessi.test.ts`

**Interfaces:**
- Consumes: `res.locals.viaggio`, `res.locals.utente`, `assicuraProfilo`, `nuovoCodice`.
- Produces: `puoTogliere(p: { seiCreatore: boolean; togliTe: boolean }): string | null` in `permessi.ts` (il messaggio di errore o `null`).
- Produces: `creaViaggio(uid: string, dati: { name: string; start: string; end: string; code: string | null }): Promise<Trip>` esportata da `routes/trips.ts` (la query della `POST`, riusata dal test).
- Produces (HTTP):
  - `GET /api/trips` → solo i viaggi in cui sei, per data.
  - `GET /api/trips/:id` → `Trip & { sei_creatore: boolean }` (con `invito` e `creato_da`).
  - `POST /api/trips` → crea con `creato_da`, `invito` e la tua riga in `members` in **una** query (`WITH t AS (INSERT … RETURNING *), m AS (INSERT INTO members (trip_id, uid) SELECT id, ? FROM t) SELECT * FROM t`), dopo `assicuraProfilo`.
  - `DELETE /api/trips/:id` → 403 "Solo chi ha creato il viaggio può eliminarlo" se non sei il creatore.
  - `POST /api/trips/:id/nuovo-link` → `{ invito: string }`.
  - `GET /api/trips/:id/members` → `Member[]`: `{ id, trip_id, uid, name (utenti.nome), foto, is_me: boolean, creatore: boolean }`, tu per primo.
  - `POST /api/trips/:id/members` → **tolta**.
  - `DELETE /api/members/:id` → applica `puoTogliere`; 403 col suo messaggio, altrimenti 204.

- [ ] **Step 1: test che falliscono** in `permessi.test.ts`:
  - `puoTogliere({ seiCreatore: true, togliTe: true })` → `"Il creatore può solo eliminare il viaggio"`
  - `puoTogliere({ seiCreatore: false, togliTe: false })` → `"Solo chi ha creato il viaggio può togliere qualcuno"`
  - `{ seiCreatore: false, togliTe: true }` e `{ seiCreatore: true, togliTe: false }` → `null`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3: `puoTogliere`** in `permessi.ts`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: rotte** come in Interfaces. `togliTe` = l'`uid` della riga da togliere è il tuo.
- [ ] **Step 6: aggiungi a `viaggio.dbtest.ts`**: dopo un `POST`-equivalente (stessa query della rotta, esportata come `creaViaggio(uid, dati)` da `trips.ts`), il viaggio ha `creato_da`, un `invito` di 12 caratteri e una riga in `members` per te.
- [ ] **Step 7:** `npm test`, `npm run test:db` → PASS.
- [ ] **Step 8: commit.**

### Task 4: Inviti sul server

**Files:**
- Create: `server/src/routes/inviti.ts`
- Modify: `server/src/index.ts`, `server/src/viaggio.dbtest.ts`

**Interfaces:**
- Produces (TS, esportate per i test):
  - `trovaInvito(codice: string, uid: string): Promise<Invito | null>` con `type Invito = { trip: { id: number; name: string; start: string; end: string; code: string | null }; persone: { name: string; foto: string | null }[]; ci_sei: boolean }`
  - `unisciti(uid: string, codice: string): Promise<number | null>`: l'id del viaggio, o `null` se il codice non vale; `INSERT … ON CONFLICT (trip_id, uid) DO NOTHING`.
- Produces (HTTP): `GET /api/inviti/:codice` → `Invito` o 404 "Questo invito non è più valido"; `POST /api/inviti/:codice` → `{ trip_id: number }` o lo stesso 404 (prima chiama `assicuraProfilo`).

- [ ] **Step 1: test che falliscono** in `viaggio.dbtest.ts`:
  - `trovaInvito(codice del viaggio di A, "test-b")` → `ci_sei: false`, una persona
  - `unisciti("test-b", codice)` → id del viaggio; poi `permesso("test-b", "trips", viaggio)` non `null`
  - `unisciti("test-b", codice)` una seconda volta → stesso id, e in `members` B c'è **una** volta sola
  - dopo `UPDATE trips SET invito = nuovoCodice()`: `trovaInvito(codice vecchio, "test-b")` → `null`, `unisciti("test-b", codice vecchio)` → `null`
- [ ] **Step 2:** `npm run test:db` → FAIL.
- [ ] **Step 3: `inviti.ts`** con le due funzioni e le due rotte; `app.use("/api", invitiRouter)` in `index.ts` (le rotte `/inviti/…` passano già oltre `controllaViaggio`).
- [ ] **Step 4:** `npm run test:db` → PASS.
- [ ] **Step 5: commit.**

### Task 5: Client: errori, tipi, pagina d'invito

**Files:**
- Modify: `client/src/lib/api.ts`, `client/src/lib/types.ts`, `client/src/components/Avatar.tsx`, `client/src/App.tsx`
- Create: `client/src/pages/InvitoPage.tsx`, `client/src/pages/InvitoPage.css`

**Interfaces:**
- Consumes: le rotte dei Task 3 e 4.
- Produces: `Member = { id: number; trip_id: number; uid: string; name: string; foto: string | null; is_me: boolean; creatore: boolean }`; `Trip` + `invito: string; creato_da: string; sei_creatore?: boolean`.
- Produces: `Avatar({ nome, size, foto }: { nome: string; size: number; foto?: string | null })`: `foto` non passata → la tua foto di Google come oggi; passata (anche `null`) → quella.

- [ ] **Step 1: `api.ts`**: logout solo su **401** (non più su 403). `elimina`: se la risposta non è ok e ha `{ error }`, mostra quel messaggio invece di `errore`.
- [ ] **Step 2: tipi e `Avatar`** come in Interfaces.
- [ ] **Step 3: `/invito/:codice`** in `App.tsx` → `InvitoPage`. La pagina: `carica` dell'invito; risposta con `error` → il messaggio e un link "Torna ai tuoi viaggi"; altrimenti logo, nome del viaggio, date (`periodo` da `lib/date`), i cerchietti con `Avatar`, e il bottone **Unisciti** (→ `POST`, poi `navigate("/trips/<id>")`) oppure **Apri il viaggio** se `ci_sei`. Stile come le altre pagine, solo `var(--…)`.
- [ ] **Step 4: verifica.** `npm run build` e `npm test` (client) → PASS. Nel browser, da non entrato: `http://localhost:5173/invito/<codice>` → login → dopo l'accesso si è ancora sull'invito.
- [ ] **Step 5: commit.**

### Task 6: Client: "In viaggio insieme", esci e togli

**Files:**
- Modify: `client/src/components/Insieme.tsx`, `client/src/components/Insieme.css`, `client/src/pages/TripDetailPage.tsx`

**Interfaces:**
- Consumes: `Member`, `Trip.invito`, `Trip.sei_creatore`, `Avatar` con `foto`, `copiaCodice` da `lib/copia.ts`.

- [ ] **Step 1: `Insieme`**: via il modulo del nome e la `POST`. Persone con `Avatar` (`foto`), tu per primo come "Tu". **Invita** apre il pannello (anche quando si arriva con `location.state.invita`) con: il link `${location.origin}/invito/${invito}`; **Condividi** (`navigator.share({ title: "Vieni a <nome> con me su Kippu", url })` se c'è, altrimenti `copiaCodice(url)` e "Link copiato ✓"); **Nuovo link** (`POST …/nuovo-link`, aggiorna il link mostrato; `invito` è uno stato locale che parte da `trip.invito`). Toccando una persona: "Togli <nome> dal viaggio" solo se `trip.sei_creatore` e non sei tu.
- [ ] **Step 2: `TripDetailPage`**: nel menu ··· "Elimina viaggio" solo se `trip.sei_creatore`; per gli altri **Esci dal viaggio**: conferma, prende i `members`, `elimina("/api/members/<id con is_me>")`, poi `navigate("/")`.
- [ ] **Step 3: verifica.** `npm run build`, `npm test` e lint (client) → PASS. La Valigia funziona ancora: assegnare una voce a una persona del viaggio.
- [ ] **Step 4: commit.**

### Task 7: Prova a due, poi online

- [ ] **Step 1: prova a due sul Mac** (branch di sviluppo): account A nel browser normale, account B in una finestra privata.
  - A crea un viaggio e copia il link; B lo apre da non entrato → login → invito → Unisciti → vede **solo** quel viaggio.
  - B aggiunge un'attività, A la vede. B nel menu ha "Esci", non "Elimina".
  - B apre a mano `/trips/<id di Tokyo>` → "Viaggio non trovato".
  - A fa "Nuovo link"; il link vecchio mostra "Questo invito non è più valido".
  - A toglie B; B non vede più il viaggio. B esce da un altro viaggio da solo.
- [ ] **Step 2 (con l'ok dell'utente): database vero.** In `server/.env` torna `DATABASE_URL` vero; `npm run passa-a-condivisione -- <email>`; controllo come nel Task 1, Step 9.
- [ ] **Step 3 (utente), subito dopo lo Step 2:** push (finché Vercel non pubblica il codice nuovo, quello vecchio non funziona col database già passato: pochi minuti di app ferma, nessun dato perso); su Vercel si può togliere `ALLOWED_EMAILS`. Prova online con un amico.
