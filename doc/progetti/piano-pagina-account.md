# Pagina Account: piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una pagina `/account` con profilo (foto Google, nome, cognome, "Parto da") e aspetto (accento, tema, sfondo della Home) salvati sul server, più il saluto e i numeri dei viaggi.

**Architecture:** tabella `utenti` in SQLite, chiave = uid Google; `GET`/`PUT /api/me`. Il client applica l'aspetto con attributi `data-*` su `<html>` che sovrascrivono le variabili CSS di `index.css`; una copia in `localStorage` evita il lampo all'apertura.

**Tech Stack:** Express 5 + TypeScript (tsx), `node:sqlite`, firebase-admin · React 19 + Vite + React Router 8, firebase. Test: `node:test` (server via `tsx --test`, client via `node --test` con i tipi rimossi da Node 26).

**Spec:** `doc/progetti/design-pagina-account.md`

## Global Constraints
- Tutto il testo dell'interfaccia e i commenti in italiano, nello stile dei file esistenti (commenti che spiegano il perché a chi impara).
- Nessuna immagine nuova e nessuna foto caricata: la foto è `auth.currentUser.photoURL` (Google).
- Colori solo come variabili CSS in `client/src/index.css`; nel resto del codice solo `var(--...)`.
- Valori ammessi: accento `rosso | blu | verde | viola | arancio | rosa` (predefinito `rosso`); tema `chiaro | scuro | auto` (predefinito `auto`); sfondo `nessuno | puntini | righe | onde | griglia` (predefinito `nessuno`).
- Gli sfondi solo nella Home (`.home`), mai nelle pagine del viaggio.
- Le variabili `--rosso` / `--rosso-testo` restano con questo nome: ora vogliono dire "colore d'accento" (aggiorna il commento in `index.css`).
- Nessuna dipendenza nuova.

## Review Focus
1. **Account Google senza nome** (`name` assente nel token): nome = parte dell'email prima di `@`, cognome vuoto → test in Task 1.
2. **Valore non ammesso in `PUT /api/me`** (es. `accento: "giallo"`, nome vuoto, nome di 200 caratteri): 400 con un messaggio in italiano, niente salvato → test in Task 1.
3. **Esci e un altro entra sullo stesso telefono:** non deve vedere i colori del precedente → Task 2 svuota la copia locale in `esci`.
4. **Tema scuro sui "biglietti" neri:** testo e fondo si invertono insieme e restano leggibili (contrasto ≥ 4,5:1 per `--rosso-testo` sullo sfondo del tema) → controllo in Task 2.
5. **Aspetto cambiato su un altro dispositivo:** all'apertura si vede la copia locale, poi vince quella del server → Task 2/3, `applicaAspetto` chiamata anche dopo `GET /api/me`.

---

### Task 1: Server: tabella `utenti`, profilo, `/api/me`

**Files:**
- Modify: `server/src/db.ts` (nuova tabella dopo `members`)
- Modify: `server/src/login.ts` (salva l'utente in `res.locals.utente`)
- Create: `server/src/profilo.ts`, `server/src/profilo.test.ts`
- Create: `server/src/routes/me.ts`
- Modify: `server/src/index.ts` (aggancia `meRouter`), `server/package.json` (script `test`)

**Interfaces:**
- Produces (HTTP):
  - `GET /api/me` → `200 Profilo`; se la riga non c'è la crea da Google.
  - `PUT /api/me` body `Omit<Profilo, "email">` → `200 Profilo` oppure `400 { error: string }`.
  - `type Profilo = { email: string; nome: string; cognome: string; parto_da: string; accento: string; tema: string; sfondo: string }`
- Produces (TS): `nomeDaGoogle(name: string | undefined, email: string): { nome: string; cognome: string }` e `controllaProfilo(dati: Record<string, unknown>): string | null` in `profilo.ts`; le tre liste esportate `ACCENTI`, `TEMI`, `SFONDI`.
- `res.locals.utente = { uid: string; email: string; name?: string }` impostato da `richiediLogin`.

- [ ] **Step 1: test che falliscono** in `server/src/profilo.test.ts` (`node:test` + `node:assert/strict`):
  - `nomeDaGoogle("Federico Mosca", "f@x.it")` → `{ nome: "Federico", cognome: "Mosca" }`
  - `nomeDaGoogle("Anna Maria Rossi", "a@x.it")` → `{ nome: "Anna", cognome: "Maria Rossi" }`
  - `nomeDaGoogle(undefined, "mario.rossi@gmail.com")` → `{ nome: "mario.rossi", cognome: "" }`
  - `controllaProfilo` di un profilo valido → `null`
  - `controllaProfilo({ ...valido, nome: "  " })` → `"Scrivi il tuo nome"`
  - `controllaProfilo({ ...valido, nome: "x".repeat(41) })` → `"Nome, cognome e città: al massimo 40 caratteri"` (vale anche per `cognome`, `parto_da`)
  - `controllaProfilo({ ...valido, accento: "giallo" })` → `"Colore non valido"`; tema → `"Tema non valido"`; sfondo → `"Sfondo non valido"`
- [ ] **Step 2:** aggiungi `"test": "tsx --test src/*.test.ts"` a `server/package.json`; `npm test` → FAIL (modulo `./profilo` mancante).
- [ ] **Step 3:** implementa `profilo.ts` finché `npm test` → PASS.
- [ ] **Step 4:** tabella in `db.ts`:
  `utenti (uid TEXT PRIMARY KEY, email TEXT NOT NULL, nome TEXT NOT NULL, cognome TEXT NOT NULL DEFAULT '', parto_da TEXT NOT NULL DEFAULT '', accento TEXT NOT NULL DEFAULT 'rosso', tema TEXT NOT NULL DEFAULT 'auto', sfondo TEXT NOT NULL DEFAULT 'nessuno')` con `CHECK` sulle tre liste.
- [ ] **Step 5:** in `login.ts`, prima di `next()`: `res.locals.utente = { uid: utente.uid, email, name: utente.name }`. In `routes/me.ts`: GET crea la riga con `INSERT OR IGNORE` (nome/cognome da `nomeDaGoogle`) e la restituisce senza `uid`; PUT valida con `controllaProfilo`, fa trim dei testi, aggiorna e restituisce la riga. In `index.ts`: `meRouter` nella stessa `app.use("/api", ...)` delle altre rotte.
- [ ] **Step 6: verifica:** `npm test` PASS; server avviato, dall'app (con login) nella console del browser `await (await fetch("/api/me", { headers: { Authorization: "Bearer " + await (await import("/src/lib/firebase.ts")).auth.currentUser.getIdToken() } })).json()` → profilo con il nome Google. Senza pass: `curl -s localhost:3001/api/me` → 401.
- [ ] **Step 7: commit** `Profilo utente sul server: tabella utenti e /api/me`

### Task 2: Client: aspetto (accento, tema, sfondo)

**Files:**
- Modify: `client/src/index.css` (blocchi per accento, tema, sfondi)
- Create: `client/src/lib/aspetto.ts`
- Modify: `client/src/main.tsx` (applica la copia locale prima del render)
- Modify: `client/src/lib/firebase.ts` (`esci` svuota la copia locale e torna al predefinito)
- Modify: `client/src/lib/types.ts` (tipo `Profilo`, uguale a Task 1)

**Interfaces:**
- Consumes: `Profilo` (Task 1).
- Produces: `type Aspetto = Pick<Profilo, "accento" | "tema" | "sfondo">`; `applicaAspetto(a: Aspetto): void` (imposta `document.documentElement.dataset.accento/tema/sfondo`, salva in `localStorage["aspetto"]`, aggiorna `<meta name="theme-color">` al valore calcolato di `--fondo`); `aspettoSalvato(): Aspetto` (legge la copia, predefiniti se manca o è rovinata); `ACCENTI`, `TEMI`, `SFONDI` come array con `{ valore, etichetta }` per la pagina Account.

- [ ] **Step 1: colori d'accento** in `index.css`, `:root[data-accento="…"]` che cambia `--rosso` (riempimento) e `--rosso-testo` (scritte su bianco, ≥ 4,5:1):
  rosso `#ff1e3c`/`#d0102c` · blu `#1a73e8`/`#1558b0` · verde `#1e9e5a`/`#12723f` · viola `#7c3aed`/`#6025c9` · arancio `#ff7a1a`/`#b5530a` · rosa `#e8368f`/`#b81f6c`.
- [ ] **Step 2: tema scuro** `:root[data-tema="scuro"]` e lo stesso dentro `@media (prefers-color-scheme: dark) { :root[data-tema="auto"] }`:
  `--nero #f2f2f2 · --bianco #161616 · --fondo #0b0b0b · --grafite #a8a8a8 · --cemento #3a3a3a · --linea #2a2a2a`; nel tema scuro `--rosso-testo` = il tono di riempimento dell'accento, schiarito se sotto 4,5:1 su `#161616`.
- [ ] **Step 3: sfondi** `:root[data-sfondo="…"] .home { background-image: … }` solo con gradienti CSS e i colori `--linea`/`--cemento` (così seguono il tema): puntini (radial-gradient a griglia 16px), righe (linee orizzontali tratteggiate tipo biglietto), onde (radial-gradient a semicerchi ripetuti), griglia (linee 24px tipo mappa).
- [ ] **Step 4:** `aspetto.ts`; `main.tsx` chiama `applicaAspetto(aspettoSalvato())` prima di `createRoot`; `esci` chiama `localStorage.removeItem("aspetto")` e riapplica i predefiniti.
- [ ] **Step 5: verifica:** `npm run build` e `npm run lint` puliti. Nella console del browser: `document.documentElement.dataset.tema = "scuro"`, poi apri Home, Panoramica, Programma, Prenotazioni, Valigia: nessun testo illeggibile, i biglietti neri diventano chiari con testo scuro. Ripeti con ogni accento e ogni sfondo sulla Home. Annota le schermate controllate nel messaggio del commit.
- [ ] **Step 6: commit** `Aspetto personalizzabile: accento, tema scuro, sfondi della Home`

### Task 3: Client: pagina Account, saluto e numeri

**Files:**
- Create: `client/src/lib/statistiche.ts`, `client/src/lib/statistiche.test.ts`
- Create: `client/src/pages/AccountPage.tsx`, `client/src/pages/AccountPage.css`
- Modify: `client/src/App.tsx` (rotta `/account`; dopo il login `GET /api/me` → `applicaAspetto`)
- Modify: `client/src/pages/TripsPage.tsx`, `TripsPage.css` (via "Esci"; foto tonda 44px a destra → `Link` a `/account`; saluto "Ciao {nome}" sopra la lista)
- Modify: `client/package.json` (script `"test": "node --test src/lib/*.test.ts"`)

**Interfaces:**
- Consumes: `GET`/`PUT /api/me` (Task 1); `applicaAspetto`, `ACCENTI`, `TEMI`, `SFONDI`, `Profilo` (Task 2); `carica`, `invia`, `useModulo` da `lib/api.ts`; `durata`, `oggi` da `lib/date.ts`; `esci`, `auth` da `lib/firebase.ts`.
- Produces: `statistiche(trips: Trip[], oggi: string): { viaggi: number; giorni: number }` (solo i viaggi con `end < oggi`; giorni = somma di `durata`) e `testoStatistiche(s): string`.

- [ ] **Step 1: test che falliscono** in `statistiche.test.ts` (importa `./statistiche.ts` con l'estensione; `statistiche.ts` importa `./date.ts`):
  - due viaggi finiti (3 e 5 giorni) + uno futuro, oggi `2026-12-07` → `{ viaggi: 2, giorni: 8 }`
  - un viaggio in corso (finisce oggi) non conta → `{ viaggi: 0, giorni: 0 }`
  - `testoStatistiche({ viaggi: 0, giorni: 0 })` → `"Nessun viaggio ancora"`; `{1,1}` → `"1 viaggio · 1 giorno in giro"`; `{4,23}` → `"4 viaggi · 23 giorni in giro"`
- [ ] **Step 2:** `npm test` → FAIL; implementa; `npm test` → PASS.
- [ ] **Step 3: pagina Account**, dall'alto: freccia ← alla Home; foto (`photoURL`, se manca un cerchio con l'iniziale), nome e cognome, email, `testoStatistiche`; sezione **Profilo**: Nome, Cognome, Parto da (placeholder "Milano · MXP") con bottone "Salva" (`invia("/api/me", "PUT", …)`); sezione **Aspetto**: 6 cerchi colorati (accento), 3 bottoni Chiaro/Scuro/Automatico, 5 riquadri con l'anteprima dello sfondo. Un tocco su accento/tema/sfondo applica subito (`applicaAspetto`) e salva con PUT; se il server risponde errore, torna al valore di prima. In fondo "Esci". Ogni scelta è un `button` con `aria-pressed`; i cerchi hanno `aria-label` col nome del colore.
- [ ] **Step 4: Home:** il nome per il saluto viene da `GET /api/me` (caricato in `App.tsx` e passato a `TripsPage` come prop `profilo`).
- [ ] **Step 5: verifica:** `npm test`, `npm run build`, `npm run lint` puliti. Nell'app: cambi colore sul Mac → ricarichi il telefono (`dev:telefono`) → stesso colore. Esci → la pagina di login ha i colori predefiniti. Account con nome vuoto → messaggio "Scrivi il tuo nome".
- [ ] **Step 6: commit** `Pagina Account: profilo, aspetto, saluto e numeri dei viaggi`
