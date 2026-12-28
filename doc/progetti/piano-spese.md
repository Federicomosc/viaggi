# Spese di gruppo: piano di implementazione

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** una quinta scheda Spese nel viaggio: spese in qualsiasi valuta, divise in quattro modi, debiti per valuta con Salda, grafici, come il prototipo A.

**Architecture:** quattro tabelle nuove (`spese`, `spese_pagatori`, `spese_quote`, `rimborsi`) più `cambi`, comune a tutti. Il server controlla i conti e calcola le parti (`conti.ts`), prende i cambi del giorno da un servizio gratuito e li salva (`cambi.ts`), e passa dal controllo unico `viaggio.ts`. Il telefono calcola saldi, chi deve a chi e grafici (`lib/spese.ts`). Le persone sono `uid`, non `members.id`.

**Tech Stack:** Express 5 + TypeScript (tsx), `pg` su Neon · React 19 + Vite + React Router 8. Test: `node:test` (server: `tsx --test`; client: `node --test`, import con `.ts`).

**Spec:** `doc/progetti/design-spese.md` · prototipo `https://claude.ai/artifact/Mw3Bkq9LuLcTQeyucUmrRR` (sorgente in `/private/tmp/claude-501/s/080826455012/scratchpad/spese-app/src/spese/`, può sparire: il design basta).

## Global Constraints
- Testi e commenti in italiano, nello stile dei file esistenti. Nessuna dipendenza nuova (i cambi con il `fetch` di Node).
- Date come testo `AAAA-MM-GG`, come nelle altre tabelle.
- Importi `NUMERIC(14,2)`: `pg` li restituisce come **testo**, quindi le query che li leggono li convertono (`importo::float8 AS importo`).
- Valute offerte (le stesse sul server e nel client), con i decimali: 0 per `JPY KRW VND IDR ISK HUF`, 2 per `EUR USD GBP CHF CNY THB SGD HKD TWD AUD NZD CAD MXN BRL ARS INR AED TRY EGP MAD ZAR SEK NOK DKK PLN CZK`.
- Categorie: `cibo alloggio trasporti attivita shopping altro`. Modi: `uguale importi percentuali quote`.
- Servizio dei cambi: `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@<data>/v1/currencies/eur.json`, riserva `https://<data>.currency-api.pages.dev/v1/currencies/eur.json`; `<data>` = `latest` per un giorno futuro. La risposta è `{ date, eur: { jpy: 184.2, ... } }` (codici minuscoli). Tempo massimo 5 secondi per indirizzo.
- Messaggi fissi: 400 `"Scrivi quanto hai speso"`, `"Valuta non valida"`, `"Categoria non valida"`, `"Giorno non valido"`, `"Chi ha pagato deve fare il totale"`, `"Scegli almeno una persona"`, `"Gli importi devono fare il totale"`, `"Le percentuali devono fare 100"`, `"Questa persona non è nel viaggio"`; 503 `"Non riesco a sapere il cambio, riprova tra poco"`; 404 `"Spesa non trovata"`, `"Pagamento non trovato"`.
- Solo colori di Kippu (`var(--…)` di `index.css`), niente ombre, tema chiaro e scuro. Il rosso al massimo due volte per schermata.
- Fino al Task 8 il server sul Mac usa **solo il branch "sviluppo"** di Neon. Il database vero si tocca solo nel Task 8, con l'ok dell'utente. Il push lo fa l'utente.
- Commit dopo ogni task, con la riga `Co-Authored-By`.

## Review Focus
1. **Centesimi:** 100 € in tre, 1.000 ¥ in tre, 10 € al 33/33/34 %: le parti sommano esattamente il totale, nei decimali della valuta → test in Task 2.
2. **Una spesa che passa da un viaggio all'altro:** `PUT /api/spese/:id` con nel corpo un `trip_id` o persone di un altro viaggio → il viaggio viene dal database, persone estranee 400 → dbtest in Task 3.
3. **Servizio dei cambi giù:** al primo uso di un giorno, se non risponde si usa l'ultimo giorno salvato prima; se non c'è niente, 503 e la spesa **non** è salvata a metà → test in Task 1 e Task 3.
4. **Chi è uscito dal viaggio:** resta in una spesa che lo conteneva e la si può modificare; non si può aggiungere a una spesa nuova; si può saldare → dbtest in Task 3.
5. **Saldare in un'altra valuta:** un debito di 3.000 ¥ saldato in euro al cambio di oggi chiude il debito in yen senza avanzi → test in Task 4.

---

### Task 1: Tabelle, transazioni e cambi

**Files:**
- Modify: `server/src/schema.sql` (tabelle nuove in fondo), `server/src/db.ts` (+ `transazione`), `server/package.json` (script `aggiungi-spese`)
- Create: `server/src/valute.ts`, `server/src/cambi.ts`, `server/src/cambi.test.ts`, `server/src/cambi.dbtest.ts`, `server/src/aggiungi-spese.ts`

**Interfaces:**
- Produces: `transazione<T>(fn: (q: { tutte; una; esegui }) => Promise<T>): Promise<T>` in `db.ts` (stessi aiuti, su un collegamento solo, `BEGIN`/`COMMIT`, `ROLLBACK` se `fn` lancia).
- Produces: `VALUTE: Record<string, number>` (codice → decimali) in `valute.ts`.
- Produces in `cambi.ts`: `indirizziCambi(data: string, oggi: string): string[]` · `leggiCambi(json: unknown): { giorno: string; cambi: Record<string, number> } | null` (solo le valute di `VALUTE`, maiuscole, `EUR: 1`) · `cambiDel(data: string, oggi: string, prendi?: (url: string) => Promise<unknown>): Promise<{ giorno: string; cambi: Record<string, number> } | null>`.

- [ ] **Step 1: test puri che falliscono** in `cambi.test.ts`:
  - `indirizziCambi("2027-04-12", "2027-05-01")` → i due indirizzi con `@2027-04-12` e `2027-04-12.currency-api…`; con `oggi = "2027-04-01"` → `latest` in entrambi
  - `leggiCambi({ date: "2027-04-12", eur: { jpy: 184.2, usd: 1.17, btc: 0.00001 } })` → `{ giorno: "2027-04-12", cambi: { EUR: 1, JPY: 184.2, USD: 1.17 } }`; `leggiCambi({})` → `null`
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** `valute.ts`, `indirizziCambi`, `leggiCambi`.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5: tabelle** in `schema.sql`, come nel design (sezione 1), con `CHECK` su categoria e divisione, `REFERENCES utenti(uid)` per gli uid. Lo script `aggiungi-spese.ts` legge da `schema.sql` solo i `CREATE TABLE IF NOT EXISTS` di `cambi`, `spese`, `spese_pagatori`, `spese_quote`, `rimborsi` e li esegue (si può lanciare più volte). Lancialo sul branch: `npm run aggiungi-spese` → 5 tabelle, seconda volta nessun errore.
- [ ] **Step 6: dbtest che falliscono** in `cambi.dbtest.ts` (stessa guardia contro il database vero di `viaggio.dbtest.ts`; date di prova nel 1999, cancellate prima e dopo):
  - un `prendi` finto che risponde una volta: `cambiDel` lo chiama, salva, e la seconda volta non lo chiama più (stesso risultato)
  - `prendi` che lancia sempre, con un giorno prima già salvato → restituisce quel giorno (`giorno` è quello vecchio)
  - `prendi` che lancia sempre e niente salvato prima → `null`
  - il primo indirizzo lancia, la riserva risponde → risultato dalla riserva
- [ ] **Step 7:** `npm run test:db` → FAIL. **Step 8:** `transazione` e `cambiDel` (quando `prendi` riesce, salva i cambi sotto il `giorno` della risposta, che per `latest` è oggi). **Step 9:** `npm test` e `npm run test:db` → PASS.
- [ ] **Step 10: commit.**

### Task 2: I conti sul server

**Files:**
- Create: `server/src/conti.ts`, `server/src/conti.test.ts`

**Interfaces:**
- Consumes: `VALUTE`.
- Produces: `type DatiSpesa = { titolo: string; categoria: string; data: string; importo: number; valuta: string; divisione: "uguale" | "importi" | "percentuali" | "quote"; pagatori: { uid: string; importo: number }[]; quote: { uid: string; valore: number }[] }`.
- Produces: `controllaSpesa(d: DatiSpesa, ammessi: Set<string>): string | null` (il primo messaggio fisso che non va, o `null`).
- Produces: `partiDi(d: Pick<DatiSpesa, "importo" | "valuta" | "divisione" | "quote">): { uid: string; importo: number }[]` (nei decimali della valuta, l'avanzo un'unità alla volta alle prime persone nell'ordine di `quote`).

- [ ] **Step 1: test che falliscono** in `conti.test.ts`:
  - `partiDi` uguale, 90 € tra A B C → 30, 30, 30; 100 € → 33.34, 33.33, 33.33; 1000 ¥ → 334, 333, 333
  - percentuali 10 € al 33/33/34 → somma 10.00 esatta; quote 90 € con A 2, B 1 → 60, 30; importi → i valori così come sono
  - uguale con `valore` 1 solo a chi c'entra: una persona fuori non compare
  - `controllaSpesa`: importo 0 → "Scrivi quanto hai speso"; valuta `XXX` → "Valuta non valida"; categoria sbagliata; data `"12/04/2027"` → "Giorno non valido"; pagatori 50+30 su 90 → "Chi ha pagato deve fare il totale"; quote vuote → "Scegli almeno una persona"; importi 40+40 su 90 → "Gli importi devono fare il totale"; percentuali 50+40 → "Le percentuali devono fare 100"; uid non in `ammessi` (tra pagatori o quote) → "Questa persona non è nel viaggio"; una spesa giusta → `null`
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** `conti.ts` (confronti con tolleranza di mezza unità della valuta). **Step 4:** `npm test` → PASS.
- [ ] **Step 5: commit.**

### Task 3: Rotte delle spese e dei pagamenti

**Files:**
- Create: `server/src/routes/spese.ts`
- Modify: `server/src/viaggio.ts` (+ `spese`, `rimborsi` nelle tabelle), `server/src/viaggio.test.ts`, `server/src/index.ts`, `server/src/viaggio.dbtest.ts` (o un nuovo `spese.dbtest.ts` con la stessa guardia)

**Interfaces:**
- Consumes: `transazione`, `cambiDel`, `controllaSpesa`, `partiDi`, `res.locals.viaggio`, `res.locals.utente`.
- Produces: `salvaSpesa(tripId: number, uid: string, d: DatiSpesa, id?: number): Promise<number | string>` (l'id della spesa, oppure il messaggio d'errore; con `id` modifica). `ammessi` = chi è in `members` ora, più (se modifica) chi era già nella spesa.
- Produces: `leggiSpese(tripId: number): Promise<{ spese; rimborsi; cambi: Record<string, Record<string, number>>; persone: { uid: string; name: string; foto: string | null; nel_viaggio: boolean }[] }>`. Ogni spesa: `{ id, trip_id, titolo, categoria, data, importo, valuta, divisione, cambio_del, creata_da, pagatori: { uid, importo }[], quote: { uid, valore, importo }[] }`, dalla più recente (`data DESC, id DESC`). `cambi` ha i giorni di `cambio_del` usati più quello di oggi (`cambiDel(oggi)`; se è `null`, senza oggi: la scheda funziona lo stesso, manca solo "≈ in tutto" e il saldo in un'altra valuta).
- Produces (HTTP): `GET /api/trips/:id/spese` → `leggiSpese` · `POST /api/trips/:id/spese` → 201 `{ id }` · `PUT /api/spese/:id` → `{ id }` · `DELETE /api/spese/:id` → 204 · `POST /api/trips/:id/rimborsi` (`{ da, a, importo, valuta, data }`, `da`≠`a`, entrambi in `members` o già comparsi in spese/rimborsi del viaggio) → 201 `{ id }` · `DELETE /api/rimborsi/:id` → 204. Errori 400/404/503 coi messaggi fissi.

- [ ] **Step 1: test che falliscono** in `viaggio.test.ts`: `/spese/5` → `{ tabella: "spese", id: 5 }`, `/rimborsi/3` → `rimborsi`, `/spese/5/altro` → `null`.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** `viaggio.ts`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: dbtest che falliscono** (utenti test-a, test-b nel viaggio, test-c fuori; i cambi del giorno di prova **e di oggi** inseriti a mano in `cambi`, così il servizio non serve):
  - `salvaSpesa` con 90 € pagati da A, uguale tra A e B → id; `leggiSpese` la restituisce con importi numeri (non testo), parti 45/45, `cambio_del` impostato
  - con C tra le quote → "Questa persona non è nel viaggio", e nessuna riga nuova in `spese`
  - modifica di una spesa che contiene B dopo aver tolto B da `members` → riesce; aggiungere C nella stessa modifica → errore
  - `salvaSpesa` con `id` di una spesa di un altro viaggio → "Spesa non trovata", l'altra spesa non cambia
  - `permesso("test-c", "spese", id)` → `null`
- [ ] **Step 6:** `npm run test:db` → FAIL. **Step 7:** `routes/spese.ts` (una `transazione` per spesa + pagatori + quote; in modifica cancella e reinserisce pagatori e quote), `app.use` in `index.ts`. Se `cambiDel` restituisce `null` → 503 prima di scrivere qualsiasi cosa. **Step 8:** `npm test`, `npm run test:db` → PASS.
- [ ] **Step 9: commit.**

### Task 4: I calcoli sul telefono

**Files:**
- Create: `client/src/lib/valute.ts`, `client/src/lib/spese.ts`, `client/src/lib/spese.test.ts`
- Modify: `client/src/lib/types.ts`

**Interfaces:**
- Produces in `types.ts`: `Spesa`, `Rimborso`, `PersonaSpese`, `SpeseViaggio` con la forma di `leggiSpese` (Task 3).
- Produces: `VALUTE: { codice: string; nome: string; decimali: number }[]` in `valute.ts` (stessi codici e decimali del server, nell'ordine dei Global Constraints).
- Produces in `spese.ts`:
  - `saldi(spese: Spesa[], rimborsi: Rimborso[]): Map<string, Map<string, number>>` (valuta → uid → saldo; positivo = deve ricevere; dalle parti salvate, nessuna conversione)
  - `chiDeveAChi(s: Map<string, number>, decimali: number): { da: string; a: string; importo: number }[]` (sotto mezza unità si è pari)
  - `converti(importo: number, da: string, a: string, cambi: Record<string, number>): number`
  - `inValutaDelDebito(importo: number, pagatoIn: string, debitoIn: string, cambiOggi: Record<string, number>): number` (arrotondato ai decimali della valuta del debito)
  - `perCategoria(spese, vista, cambi): { categoria: string; totale: number }[]` (dal più grande) · `perGiorno(spese, vista, cambi, start, end): { giorni: { data: string; totale: number }[]; prima: number; dopo: number }`
  - `partiDi(...)`: la stessa di `server/src/conti.ts`, copiata (serve solo all'anteprima del modulo)
  - `soldi(x: number, valuta: string, centesimi?: boolean): string` (`Intl.NumberFormat("it-IT")`, `currencyDisplay: "narrowSymbol"`, `useGrouping: "always"`)

- [ ] **Step 1: test che falliscono** in `spese.test.ts`:
  - `saldi` con una spesa in € e una in ¥ → due valute separate, ognuna somma a zero
  - un rimborso di B ad A di 45 € chiude il debito: `chiDeveAChi` per `EUR` → `[]`
  - `chiDeveAChi` con A +10, B −10, C 0 → un pagamento solo B→A; con tre debitori e due creditori → al massimo 4 pagamenti, la somma pagata = la somma dei debiti
  - `inValutaDelDebito(20, "EUR", "JPY", { EUR: 1, JPY: 150 })` → 3000; poi un rimborso di 3000 ¥ chiude un debito di 3000 ¥
  - `perGiorno` mette le spese prima della partenza in `prima` e quelle dopo il ritorno in `dopo`
  - `partiDi`: gli stessi tre casi dei centesimi del Task 2
- [ ] **Step 2:** `npm test` (client) → FAIL. **Step 3:** `valute.ts`, `types.ts`, `spese.ts`. **Step 4:** `npm test` → PASS.
- [ ] **Step 5: commit.**

### Task 5: La scheda Spese (lettura)

**Files:**
- Create: `client/src/schede/Spese.tsx`, `client/src/schede/Spese.css`
- Modify: `client/src/App.tsx` (rotta `spese`), `client/src/pages/TripDetailPage.tsx` e `.css` (quinta scheda con icona), `client/src/components/Icona.tsx` (+ `soldi`: `"M17.5 6.5 A7 7 0 1 0 17.5 17.5 M4.5 10 H13 M4.5 14 H13"`)

**Interfaces:**
- Consumes: `GET /api/trips/:id/spese`, tutto `lib/spese.ts`, `Avatar`, `Icona`.

- [ ] **Step 1:** la scheda come il prototipo A e la sezione 3 del design: blocco nero (totale, a testa, al giorno nella valuta di **Vedi in**, ricordata in `localStorage` per viaggio, di partenza `EUR`; sotto la riga a puntini **Devi** / **Ti devono** per valuta, e piccolo "≈ … in tutto" al cambio di oggi), **Chi deve a chi** per valuta (bottone Salda presente ma disattivato fino al Task 7), **Per categoria**, **Giorno per giorno** (+ "Prima di partire" e "Dopo il ritorno" se non zero), **Spese** (6 + "Vedi tutte", data e chi ha pagato in ogni riga, cifra in vista + originale + tua parte; **+ Aggiungi** porta a `nuova`, inattivo fino al Task 6). Se sei solo nel viaggio, niente "Chi deve a chi". Persone uscite: il nome con "non è più nel viaggio". Nessuna spesa: una nota e **+ Aggiungi**.
- [ ] **Step 2:** quinta scheda nella barra: `NavLink` con l'icona `soldi`, `aria-label="Spese"`.
- [ ] **Step 3: verifica.** `npm run build`, `npm test`, `npm run lint` → PASS. Nel browser sul branch, con spese inserite da `salvaSpesa` (uno scriptino nello scratchpad, non nel progetto): la scheda in tema scuro e chiaro, Vedi in cambia i totali ma non i debiti.
- [ ] **Step 4: commit.**

### Task 6: Aggiungere, modificare, eliminare

**Files:**
- Create: `client/src/schede/ModuloSpesa.tsx`, `client/src/schede/ModuloSpesa.css`
- Modify: `client/src/App.tsx` (rotte `spese/nuova` e `spese/:spesaId`), `client/src/schede/Spese.tsx` (righe toccabili, + Aggiungi attivo)

**Interfaces:**
- Consumes: `POST /api/trips/:id/spese`, `PUT`/`DELETE /api/spese/:id`, `partiDi`, `VALUTE`, `invia`, `elimina`.

- [ ] **Step 1:** il modulo del prototipo: valuta + importo grandi (con "≈ … € al cambio del <giorno>" quando i cambi di quel giorno sono già noti, altrimenti niente), cosa, categoria, giorno (di partenza oggi se è dentro il viaggio, altrimenti il primo giorno), chi ha pagato (una persona o **Più persone**), come si divide (Uguale / Importi / % / Quote, con quanto va a ognuno da `partiDi`), la riga "I conti tornano" o cosa manca (gli stessi messaggi del server). Valuta di partenza: quella della spesa più recente del viaggio, altrimenti `EUR`. Solo le persone del viaggio, più quelle già nella spesa che modifichi. Salva → torna a `spese`. In modifica: i campi riempiti e **Elimina** (con conferma).
- [ ] **Step 2: verifica.** build, test, lint → PASS. Nel browser sul branch: una spesa per ogni modo, una con due pagatori, una modifica, un'eliminazione; un errore del server (es. spenta la rete) mostra il messaggio e non perde il modulo.
- [ ] **Step 3: commit.**

### Task 7: Salda, e avviso prima di uscire

**Files:**
- Modify: `client/src/schede/Spese.tsx` (+ `.css`), `client/src/pages/TripDetailPage.tsx` (Esci), `client/src/components/Insieme.tsx` (Togli)

**Interfaces:**
- Consumes: `POST /api/trips/:id/rimborsi`, `DELETE /api/rimborsi/:id`, `saldi`, `chiDeveAChi`, `inValutaDelDebito`.

- [ ] **Step 1: Salda:** sotto la riga del debito si apre una conferma con la cifra (modificabile) e la valuta con cui paghi (di partenza quella del debito); se è un'altra, mostra "= 3.000 ¥ al cambio di oggi" e registra in quella del debito. I pagamenti compaiono nella lista ("Marco ti ha dato 3.000 ¥") e si possono annullare.
- [ ] **Step 2: avviso:** prima di Esci (`TripDetailPage`) e di Togli (`Insieme`), carica le spese; se la persona ha saldi non zero, la conferma dice quali ("Hai ancora 42 € da dare a Marco: vuoi uscire lo stesso?").
- [ ] **Step 3: verifica.** build, test, lint → PASS. Nel browser: saldare in yen e in euro un debito in yen; annullare; l'avviso di uscita.
- [ ] **Step 4: commit.**

### Task 8: Prova, poi online

- [ ] **Step 1: prova sul Mac** (branch): l'utente con Bruno, l'amico finto (script nello scratchpad come per la condivisione), in un viaggio con spese in € e ¥: aggiungere, dividere nei quattro modi, Vedi in, Salda nelle due valute, Bruno che esce con un debito.
- [ ] **Step 2 (con l'ok dell'utente):** `npm run aggiungi-spese` sul database vero (con `DATABASE_URL` preso da `POSTGRES_URL` di `.env`, senza modificarlo), seconda volta senza errori.
- [ ] **Step 3 (utente):** push. Prova online.
