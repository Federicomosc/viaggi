# Registro del Piano Maestro

24 dicembre 2026 · ramo `quality/kippu-piano-maestro`, partito da `ab1ae0a` e unito in `main` sul Mac il 24 dicembre · **niente è stato pubblicato**.
Specifica: `Kippu-Piano-Maestro.md`. Lavori precedenti: [registro.md](registro.md), [verifica-finale.md](verifica-finale.md), [correzioni-mirate.md](correzioni-mirate.md). Telefoni e rilascio: [collaudo-e-rilascio.md](collaudo-e-rilascio.md). Promesse della guida: [promesse-guida.md](promesse-guida.md).

Per riprendere in una sessione nuova basta la [parte 11](#11-per-riprendere).

**Regole seguite.** `server/.env` e gli altri file di ambiente non sono stati aperti, le prove usano solo dati inventati, nessun servizio vero è stato chiamato. Le build di prova non leggono i file `.env` (`envDir: false`).

**Parole.** *Provato* = una prova automatica o guidata sul Mac lo dimostra. *NV* = non verificabile qui, e perché.

## 1. Che cosa è cambiato

### Il 23 dicembre

| ID | Prima | Ora | Dove | Prova |
| --- | --- | --- | --- | --- |
| Q13 | Un aggiornamento interrotto a metà poteva lasciare l'app senza rete con una pagina nuova e pezzi vecchi | Si apre sempre una versione intera, o quella di prima o la nuova | `client/public/sw.js`, `client/strumenti/pezzi.ts`, `client/src/lib/pronto.ts` | `versioni.vero.spec.ts`, 18 prove |
| Q14 | Con la memoria del telefono piena, creare un viaggio poteva mandare una richiesta che non si riusciva a segnare: riprovando ne nasceva un altro | Se non si può segnare, non parte, e Kippu lo dice. Un viaggio creato ma non aperto si riapre, non si ricrea | `client/src/lib/creazione.ts`, `client/src/lib/ricorda.ts`, `client/src/main.ts` | `creazione.vero.spec.ts`, 7 prove |
| UI-08 | Col testo al 200% le parole della barra in basso non crescevano | Crescono. Se non ci stanno, la barra va su due righe | `client/src/kippu/kippu.css` | `grafica.spec.ts` |
| Titoli | Senza rete si scopriva solo toccandolo che un titolo mancava, e l'avviso restava dietro la finestra | L'elenco lo dice prima, e i messaggi stanno sopra le finestre | `client/src/kippu/kippu.js` | `vero.spec.ts` |
| Conto dei giorni | Home, Valigia ed elenco potevano dire un numero diverso | Lo stesso numero ovunque | `client/src/lib/tempo.ts` | `tempo.test.ts`, `scenari.spec.ts` |
| Dove vanno i dati | Nell'app non c'era scritto | Impostazioni → Il mio profilo → «Dove vanno i tuoi dati» | `client/src/kippu/salvataggi.js` | `grafica.spec.ts` |

### Il 24 dicembre

| Che cosa | Prima | Ora | Dove | Prova |
| --- | --- | --- | --- | --- |
| **Eliminare l'account mentre un compagno esce, entra o elimina il suo** | In 7 corse su 12, con PostgreSQL vero, restavano viaggi e dati di chi non c'era più | Prima si fermano i viaggi, in ordine, poi la persona; il creatore si rilegge a viaggio fermo | `server/src/routes/me.ts`, `inviti.ts`, `trips.ts`, `viaggio.ts` | `due-connessioni.pgtest.ts` |
| **Categorie della mappa** | Toccando «Da vedere», «Mangiare»… mentre la mappa si apriva, il tocco si perdeva (15 volte su 16) | Cerca intorno al primo posto del viaggio, oppure dice di riprovare | `client/src/kippu/kippu.js`, `explore` | `esiti.spec.ts`; col codice di prima fallisce |
| **Biglietti, viaggio grande** | Entrando si scrivevano subito tutti i 250 biglietti; «Da sistemare» faceva 22.500 confronti a ogni pagina | Subito gli 8 che si vedono, gli altri 20 a fotogramma; i confronti si fanno una volta. Il risultato finale è identico in 4 viaggi | `client/src/kippu/kippu.js`, `riempiGusci`, `daSistemare` | `qualita.spec.ts`, parte 5 |
| **I registri del server** | Un errore del database o di una richiesta scritta male poteva portare nei registri di Vercel titoli e codici di prenotazione | Si scrive dove e che cosa, mai il contenuto | `server/src/guasto.ts` | `rotte.dbtest.ts` |
| Titolo mancante in Safari | Senza rete si apriva e si chiudeva una scheda vuota | Solo il messaggio | `client/src/kippu/kippu.js`, `apriFile` | `vero.spec.ts`; ripresa video nel simulatore |
| «×» dei compagni | Non era allineata al bordo, anche in Chrome | Al bordo della riga | `client/src/kippu/kippu.css` | `grafica.spec.ts`; simulatore |
| Viaggi a cavallo di due anni | «15 lug – 14 lug 2028» non diceva che si parte nel 2027 | «15 lug 2027 – 14 lug 2028» | `client/src/kippu/kippu.js`, `range` | `grafica.spec.ts`, foto |
| Timbro sulla copertina a 320 px | Toccava le foto dei compagni | Staccato | `client/src/kippu/kippu.css` | `grafica.spec.ts`: prima fallisce |
| Mail e biglietti a Gemini | Si diceva solo «Kippu chiede di non conservarli» | Si dice anche che Google può tenerne una copia per 55 giorni contro gli abusi | `client/src/kippu/salvataggi.js`, guida cap. 11 | parte 8 |
| Tipi del server | 35 avvisi sul tipo `any` | Nessuno, e un `any` nuovo adesso è un errore | 21 file in `server/src` | `npm run controlla`, `npm run lint` |

## 2. Prove

Tutte sulla versione definitiva `8a45898`, in una copia pulita: clone locale, senza il file di ambiente del client, solo valori inventati. I registri completi sono nello ZIP, cartella `risultati/`.

| Prova | Esito | Prima (`ab1ae0a`) |
| --- | --- | --- |
| Tipi e regole di scrittura, client e server | puliti, **0 avvisi** | 35 avvisi |
| Client, regole dell'app | **53 su 53** | 50 |
| Server, unità | **58 su 58** | 57 |
| Server su database in memoria (`test:db`) | **75 su 75** | 72 |
| PostgreSQL 17.12 con due connessioni vere | **93 su 93, in 3 giri su 3** (75 di prima più 18 fatte solo per questo) | mai eseguite |
| Browser (`test:browser`), Chrome | **380 su 380**, nessuna ripetuta | 149 |
| Build ordinaria con service worker vero | 2 su 2 | 2 su 2 |
| Passaggio dalla versione del sito a questa, ritorno compatibile, rientro | 3 su 3 | 3 su 3 |
| Migrazione del database e ritorno indietro (`prova:transizione`) | tutto a posto; ammesso **solo** il ritorno compatibile | uguale |
| Build di produzione, valori inventati | riesce | riesce |
| Guida contro codice (`controlla.mjs`) | dicono le stesse cose | non c'era |

Le 380 nel browser: 296 con il server finto, 13 senza rete, 53 con il server vero su un database in memoria, 18 sugli aggiornamenti interrotti.

## 3. PostgreSQL vero, due connessioni

PostgreSQL 17.12 in Docker, vuoto, su questo Mac. **90 prove su 90, in 12 giri su 12, nessun blocco incrociato** (sulla versione definitiva 93 su 93, in 3 giri su 3). Le due richieste partono da due connessioni diverse, si fermano sullo stesso viaggio e solo allora si lasciano andare: se una prova non riesce a farle aspettare davvero, fallisce.

Coperte: stesso campo cambiato da due persone; ora tolta contro ora cambiata; stessa creazione ripetuta; ingresso mentre cambia il link; due file con posto per uno; account eliminato mentre un compagno esce, entra, crea, aggiunge una spesa o elimina il suo; quaranta modifiche alla rinfusa senza perdite.

Per rifarla, con Docker aperto:

```bash
docker run -d --rm --name kippu-prova-pg --tmpfs /var/lib/postgresql/data -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=prova -e POSTGRES_DB=prova1 postgres:17
```

Poi, da `server/`:

```bash
POSTGRES_PROVA=postgresql://postgres:prova@127.0.0.1:55432/prova1 npm run test:postgres
```

Il database deve essere vuoto: per ripeterla si riaccende il contenitore. Neon, il database del sito, non è stato toccato: NV.

## 4. Safari

Simulatore iPhone 17 Pro Max, iOS 26.5, server vero su database in memoria, dati inventati. **Non è un telefono**, e Kippu non era installato sulla schermata Home.

| Prova | Esito |
| --- | --- |
| Preparare un viaggio con tre titoli | app, profilo, elenco e viaggio pronti, 3 titoli su 3; la mappa di riserva risulta mancante, e lo dice |
| Spegnere il server, chiudere Safari, riaprire | si apre con «Offline · dati…»; il PDF si apre in 2 tocchi dalla Home |
| Un titolo mancante, con la striscia «Offline» | ripreso in video fotogramma per fotogramma: solo il messaggio, nessuna scheda vuota |
| Un titolo mancante, se la rete è appena caduta e Kippu non lo sa ancora | per circa 0,2 secondi si vede la pagina «Apro il file…», poi il messaggio. È voluto: iOS lascia aprire una scheda solo nell'istante del tocco |
| Aggiornare dalla versione di prima, poi riaprire senza rete | si apre intera |
| 33 modifiche alla Valigia senza rete, poi chiusura forzata | arrivate come 33 righe distinte, una richiesta ciascuna |

## 5. Fluidità

**Risultato: più veloce dove era lenta, uguale altrove.** Con 250 prenotazioni, aprire i Biglietti impegna il processore 15 ms invece di 49, la prima risposta arriva in 50 ms invece di 79 e tutto si ferma in 336 invece di 363. I blocchi oltre 50 ms passano da 8 a zero. Nessuno scorrimento ha un fotogramma oltre 50 ms o un salto visibile.

`ab1ae0a` (prima) contro la versione definitiva (ora), Chrome sul Mac, a turno, 4 giri di riscaldamento e 20 misurati, processore rallentato 4 volte, service worker spento. **I due viaggi sono stati misurati uno alla volta, senza altre prove in corso.** Mediana / 95° percentile / massimo, in millisecondi. È un laboratorio, non un telefono.

**Viaggio grande**

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 19 / 23 / 23 | 17 / 22 / 24 | 45 / 46 / 50 | 47 / 53 / 55 | 326 / 345 / 351 | 329 / 344 / 348 |
| apre un'attività del giorno | 10 / 12 / 13 | 11 / 13 / 14 | 31 / 32 / 33 | 31 / 34 / 34 | 263 / 274 / 283 | 266 / 281 / 281 |
| cambia giorno | 19 / 22 / 22 | 18 / 20 / 25 | 47 / 48 / 50 | 47 / 48 / 49 | 255 / 267 / 270 | 257 / 264 / 267 |
| Mese → Settimana | 4 / 5 / 6 | 4 / 5 / 6 | 31 / 32 / 32 | 31 / 32 / 33 | 232 / 241 / 241 | 231 / 248 / 249 |
| settimana successiva | 17 / 19 / 22 | 15 / 17 / 17 | 47 / 48 / 48 | 47 / 48 / 48 | 248 / 267 / 274 | 247 / 257 / 266 |
| Agenda → Mappa | 14 / 16 / 17 | 12 / 14 / 14 | 43 / 52 / 52 | 41 / 46 / 49 | 314 / 316 / 319 | 314 / 316 / 320 |
| Mappa → Agenda | 21 / 24 / 26 | 20 / 24 / 24 | 47 / 49 / 52 | 47 / 48 / 49 | 338 / 355 / 355 | 338 / 339 / 341 |
| Programma → Biglietti | 49 / 56 / 56 | 15 / 16 / 16 | 79 / 86 / 97 | 50 / 57 / 66 | 363 / 366 / 379 | 336 / 337 / 337 |
| filtro nei Biglietti | 1 / 1 / 2 | 1 / 1 / 1 | 31 / 32 / 32 | 32 / 33 / 36 | 46 / 47 / 47 | 48 / 49 / 49 |
| Biglietti → Home | 27 / 30 / 32 | 21 / 23 / 24 | 47 / 62 / 63 | 47 / 48 / 48 | 339 / 355 / 356 | 336 / 354 / 355 |

| Scorrimento | Fotogrammi lenti (oltre 20 ms), prima | ora | Oltre 50 ms, prima | ora | Salti visibili, prima | ora | Torna all'inizio, prima | ora | Valida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Biglietti, schede | 1,1% | 0,9% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Biglietti, elenco | 0,5% | 0,7% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Programma | 1,5% | 1,5% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Mappa, elenco dei luoghi | 2,8% | 1,3% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Mappa, trascinata | 2,7% | 2,2% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |

**Viaggio normale**

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 11 / 13 / 15 | 10 / 12 / 13 | 33 / 44 / 45 | 31 / 41 / 46 | 317 / 336 / 338 | 316 / 324 / 325 |
| apre un'attività del giorno | 6 / 7 / 7 | 6 / 7 / 8 | 31 / 33 / 33 | 31 / 32 / 32 | 270 / 277 / 279 | 268 / 274 / 279 |
| cambia giorno | 11 / 12 / 13 | 11 / 12 / 15 | 31 / 32 / 32 | 31 / 34 / 48 | 246 / 253 / 254 | 246 / 254 / 259 |
| Mese → Settimana | 3 / 4 / 4 | 3 / 4 / 4 | 31 / 32 / 33 | 31 / 32 / 32 | 240 / 246 / 246 | 239 / 245 / 248 |
| settimana successiva | 9 / 10 / 10 | 9 / 10 / 12 | 31 / 32 / 33 | 31 / 32 / 33 | 246 / 259 / 259 | 244 / 256 / 257 |
| Agenda → Mappa | 8 / 8 / 9 | 8 / 9 / 9 | 38 / 43 / 44 | 38 / 41 / 43 | 313 / 322 / 332 | 311 / 319 / 319 |
| Mappa → Agenda | 14 / 15 / 17 | 14 / 15 / 15 | 37 / 48 / 48 | 36 / 48 / 62 | 320 / 336 / 345 | 326 / 346 / 347 |
| Programma → Biglietti | 12 / 13 / 14 | 10 / 10 / 11 | 31 / 39 / 47 | 31 / 35 / 36 | 329 / 341 / 342 | 323 / 333 / 335 |
| filtro nei Biglietti | 0 / 1 / 1 | 0 / 1 / 1 | 31 / 32 / 33 | 31 / 32 / 33 | 47 / 48 / 48 | 47 / 48 / 48 |
| Biglietti → Home | 13 / 14 / 14 | 12 / 13 / 15 | 31 / 34 / 36 | 31 / 33 / 33 | 320 / 347 / 348 | 316 / 335 / 348 |

| Scorrimento | Fotogrammi lenti (oltre 20 ms), prima | ora | Oltre 50 ms, prima | ora | Salti visibili, prima | ora | Torna all'inizio, prima | ora | Valida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Biglietti, schede | 0,5% | 0,9% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Biglietti, elenco | 0,9% | 0,7% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Programma | 2,1% | 1,7% | 0 | 0 | 0 | 0 | 20 su 20 | 19 su 20 | sì |
| Mappa, elenco dei luoghi | – | – | – | – | – | – | – | – | non misurato: c'è troppo poco da scorrere |
| Mappa, trascinata | 2,8% | 2,7% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |

**I micro-scatti.** Con lo stesso strumento una pagina vuota ha lo 0% di fotogrammi lenti, Kippu fra lo 0,7 e il 2,7%. Guardati uno per uno, quasi tutti cadono quando la pagina è già ferma, nell'istante in cui il dito finto si stacca. Mentre si muove davvero:

| Fotogrammi lenti mentre si muove | Grande, prima | ora | Normale, prima | ora |
| --- | ---: | ---: | ---: | ---: |
| Biglietti, schede | 0,4% | 0,4% | 0,1% | 0,2% |
| Biglietti, elenco | 0,1% | 0,1% | 0% | 0% |
| Programma | 0,1% | 0% | 0% | 0% |
| Mappa, elenco dei luoghi | 0% | 0% | – | – |
| Mappa, trascinata | 0,1% | 0% | 0% | 0% |

Con il processore rallentato 4 volte nessun lavoro dell'app supera 8 ms mentre si scorre: lì non resta niente da togliere che questi strumenti vedano. Il «non torna all'inizio» delle misure del 23 dicembre era lo strumento, che si fermava prima degli ultimi pixel. Resta un caso su 20 nel Programma del viaggio normale.

**Apertura** (5 aperture a freddo, processore rallentato 4 volte, server finto sullo stesso Mac):

| | Grande, prima | ora | Normale, prima | ora |
| --- | ---: | ---: | ---: | ---: |
| Barra in basso visibile, ms | 117 | 114 | 106 | 108 |
| LCP, ms | 320 | 316 | 264 | 260 |
| CLS | 0,006 | 0,006 | 0,006 | 0,006 |
| KB all'apertura | 1041 | 1044 | 789 | 792 |
| KB dopo 4,5 s | 1175 | 1178 | 922 | 925 |
| Memoria prima e dopo 20 giri, MB | 5,9 → 6 | 5,9 → 6,1 | 5,2 → 5,3 | 5,2 → 5,4 |

I 3 KB in più sono il codice nuovo. LCP e CLS qui sono di laboratorio: quelli delle visite vere sono NV.

Dati completi e campioni grezzi: `prestazioni/definitiva-*.json`.

## 6. Comandi e promesse della guida

| | |
| --- | --- |
| Comandi nel codice | 184 |
| Con un risultato atteso scritto e controllato premendo il pulsante | **184** |
| Promesse della guida (G001–G057) confrontate una per una | **57**: 52 provate, 5 in parte, nessuna falsa |

`esiti.spec.ts` legge i comandi dal codice: uno nuovo senza risultato atteso fa fallire la prova. Le 5 promesse provate in parte (G004, G006, G031, G047, G048) richiedono un telefono, Google o Gemini veri. Quattro sono state corrette: due nell'app e nel server, due nella guida. `node doc/guida-kippu/controlla.mjs` confronta guida e codice.

I tre comandi del piano che non esistono più: `restorebook` («Annulla» dopo aver eliminato un biglietto) è diventato `annulla`, uno per ogni eliminazione. `suggest` (un'attività già scritta per la città) è diventato `idea`, dai consigli della guida. `addat` (aggiungi al mattino, al pomeriggio o alla sera) è stato tolto: si usa `newact` e si sceglie l'ora.

## 7. Scenari

| Scenario | Azioni | Obiettivo | Prova |
| --- | ---: | ---: | --- |
| A. Dal link d'invito al viaggio, account nuovo | 6 | 6 | `finale.spec.ts`. Mai provato da una persona nuova |
| B. Nara in giornata, poi spostata | 9 | 9 | `scenari.spec.ts` |
| B. Una visita a un altro giorno | 3 | 6 | `scenari.spec.ts` |
| C. In stazione: leggere, indicazioni, titolo | 0, 1, 1 | 0, 1, 1 | `scenari.spec.ts`, a 360 e 390 px |
| D. Titolo senza rete dalla Home | 1 | 3 | `finale.spec.ts`. In Safari simulato 2 |
| E. Pioggia, una visita | 3 | 5 | `scenari.spec.ts` |
| E. Treno saltato e due visite | 5 | meno di 15 | `scenari.spec.ts` |
| F. Due persone insieme | – | niente perso | due browser e il server vero; PostgreSQL con due connessioni. Due telefoni: NV |
| G. Telefono perso | – | si sa che cosa manca | sincronizzazione in Node. Su un telefono vero: NV |

## 8. Servizi, costi e limiti

I prezzi e i piani attivi **non sono stati controllati**: servirebbe entrare negli account. Il responsabile di tutti gli account è Federico.

| Servizio | A che serve | Che cosa riceve | Limite in Kippu | Se manca |
| --- | --- | --- | --- | --- |
| Vercel | app e server | tutto il traffico | file da 4 MB | l'app già aperta una volta parte dalla copia |
| Neon (Postgres) | dati e file | i dati dei viaggi | 50 MB a viaggio | si legge la copia, le modifiche restano in attesa |
| Firebase (Google) | accesso e notifiche | email, codice del dispositivo | – | non si entra da capo; chi è già entrato legge la copia |
| Gemini (Google) | leggere mail, biglietti, video | solo quello che mandi toccando «Leggi» o «Trova i posti» | 20 letture al giorno a persona, 20 in tutto | si compila a mano |
| Photon, Nominatim | cercare un luogo | il testo cercato, la zona | una domanda al secondo (Nominatim) | si cerca fra i luoghi già salvati |
| OpenFreeMap | disegno della mappa | la zona guardata | – | mappa di riserva |
| Open-Meteo | meteo | zona arrotondata e date | – | niente meteo |
| Wikipedia, Wikivoyage, Wikidata, Wikimedia | guide e foto | nomi di città e luoghi | – | niente consigli e foto |
| Hot Pepper | ristoranti in Giappone, per la versione vecchia dell'app | la zona | – | niente |
| jsDelivr | cambi | niente di personale | – | cambi già salvati |

**Gemini, riletto alla fonte il 24 dicembre 2026** ([condizioni](https://ai.google.dev/gemini-api/terms), [interfaccia usata](https://ai.google.dev/gemini-api/docs/interactions), [controlli sugli abusi](https://ai.google.dev/gemini-api/docs/usage-policies), [conservazione](https://ai.google.dev/gemini-api/docs/zdr)):

| Che cosa fa Kippu | Che cosa garantisce Google |
| --- | --- |
| Manda `store: false` a ogni richiesta | La richiesta non viene conservata per riprenderla dopo (altrimenti 55 giorni a pagamento, 1 gratis) |
| – | **Non basta a non lasciare tracce**: per i controlli contro gli abusi Google tiene comunque domande e risposte per 55 giorni. Se segnalate, può leggerle una persona. Non si può spegnere da qui |
| – | A pagamento i dati non servono a migliorare i prodotti. In Europa vale anche senza pagare |
| – | **Per le app usate da persone in Europa sono ammessi solo i servizi a pagamento.** Se la chiave del sito ha la fatturazione attiva: NV, lo può vedere solo Federico |

L'app e la guida adesso dicono le prime due cose. Con una chiave vera non è stato provato niente.

**Dipendenze.** App: `firebase`, `ics`, `idb-keyval`, `maplibre-gl`. Server: `express`, `firebase-admin`, `pg`. Nessuna aggiunta. `npm audit` del 24 dicembre: **0 vulnerabilità note** in tutti e due. Ci sono aggiornamenti minori (vite, eslint, ics, firebase-admin, tsx) e uno grande (TypeScript 7): non installati, serve il permesso, e nessuno chiude una falla.

**GitHub.** I controlli usano Node 24, sul Mac c'è solo Node 26.8.2. Non sono mai girati su queste modifiche: serve un push.

## 9. Il piano, riletto da capo

Tutte le 1494 righe. Quello che mancava e si poteva fare qui è nella parte 1. In più sono nate queste prove:

| Requisito del piano | Prova nuova |
| --- | --- |
| Permessi su tutte le operazioni (14.1, T001–T057) | `rotte.dbtest.ts` legge le rotte dal codice: senza accesso 401 su tutte e 57; da fuori del viaggio 404 su tutte quelle che parlano di un viaggio, e il database resta identico |
| Diagnostica senza dati di viaggio (9.3, 12.8) | `rotte.dbtest.ts`: un errore vero di Postgres e una richiesta scritta male |
| Viaggio vuoto e di 366 giorni (12.7.3) | `grafica.spec.ts`: 7 pagine a 320, 390 e 1440 px |
| Misure di laboratorio di apertura e stabilità (6.2, 10) | `strumenti/prestazioni.ts` |

Restano aperti solo i punti della parte 10.

## 10. Che cosa manca

| Che cosa | Perché non si può fare qui | Chi |
| --- | --- | --- |
| iPhone e Android veri, installati sulla schermata Home, con aereo e riavvio | servono i telefoni e un indirizzo di prova in https | Federico, [parte 4 del collaudo](collaudo-e-rilascio.md) |
| VoiceOver e TalkBack, lettura al sole e al buio, batteria | serve una persona con un telefono | Federico |
| Fatturazione della chiave di Gemini, registri di AI Studio spenti | si vede solo entrando nell'account | Federico, [parte 2 del collaudo](collaudo-e-rilascio.md) |
| Notifiche, Gemini, accesso con Google, calendari Apple e Google veri | servono chiavi vere e un invio vero | Federico, su «Prova rilascio» |
| Ripristino della copia su Neon | serve un ramo di prova nell'account | Federico |
| Controlli su GitHub e Node 24 | serve un push | Federico |
| Una persona che usa Kippu senza aiuto, e una che rivede il codice | non può farlo chi l'ha scritto | altri |
| Velocità con visite vere (LCP, INP, CLS) | serve il sito pubblicato | dopo il rilascio |

### Le sei aree, con la griglia del piano

2 = prova completa e ripetibile, 1 = prova in parte, NV = nessuna prova possibile qui. **Sono punti di copertura dati da chi ha scritto il codice, non un voto**: il voto lo dà la revisione indipendente.

| Area | 1 | 2 | 3 | 4 | 5 | Coperti | Per arrivare a 10 |
| --- | :-: | :-: | :-: | :-: | :-: | ---: | --- |
| Estetica | 2 | 2 | 1 | 2 | NV | 7 su 10 | leggere le schermate al sole e al buio; il giudizio di una persona |
| UX | 1 | 2 | 2 | 1 | 1 | 7 su 10 | primo accesso e sette scenari fatti da qualcuno senza guida; VoiceOver e TalkBack; uso con una mano |
| Funzionalità | 2 | 2 | 2 | 2 | 1 | 9 su 10 | una lettura vera di Gemini, una notifica vera, il file del calendario in Apple e Google |
| Prestazioni | 2 | NV | 1 | 2 | 1 | 6 su 10 | dati di visite vere dopo il rilascio; scorrimento con un dito vero; batteria e memoria sul telefono |
| Sicurezza e privacy | 2 | 2 | 1 | 2 | 1 | 8 su 10 | revoca e notifiche con Firebase vero; revisione indipendente; configurazioni di Vercel, Neon, Firebase e Gemini |
| Affidabilità offline | 1 | 1 | 2 | 2 | 1 | 7 su 10 | riavvio a freddo su iPhone e Android installati; titoli aperti lì; ripristino su Neon |

I cinque criteri di ogni area sono nel capitolo 10 del piano, nello stesso ordine.

## 11. Per riprendere

- **Data**: 24 dicembre 2026, notte, ora italiana.
- **Ramo e codice provato**: `quality/kippu-piano-maestro`, `8a45898`. I commit dopo contengono solo documenti.
- **Unione e pubblicazione**: tutto è in `main`, pubblicato da Federico il 24 dicembre (`52fd3b2`). Federico ha scelto di non fare la prova su un indirizzo separato: i telefoni si provano dopo la pubblicazione, su un viaggio inventato.
- **Ultimo lotto concluso**: i dodici interventi del 24 dicembre. Sul Mac non resta niente di aperto.
- **File di Federico da non toccare**, non tracciati nella cartella principale: `Kippu-2.4.4.zip`, `Kippu-Claude-Correzioni-Mirate.md`, `Kippu-Claude-Verifica-Finale.md`, `Kippu-Piano-Maestro.md`, `Kippu-Prompt-Claude-Opus-5.6.md`, `Kippu-correzioni-mirate-completo.zip`, `Kippu-correzioni-mirate.zip`, `Kippu-verifica-finale.zip`.
- **Per la revisione**: `Kippu-piano-maestro-completo.zip`, nella cartella principale, non tracciato.
- **Prossima azione**: i telefoni, [parte 4 del collaudo](collaudo-e-rilascio.md). Se fallisce una riga offline, non si pubblica.
- **Fluidità (Q12)**: `prestazioni/definitiva-*.json`, valide. Le `maestro-*.json` del 23 dicembre sono superate: i due viaggi erano stati misurati insieme.
- **Docker**: contenitore, rete e immagine di PostgreSQL sono stati tolti. Per rifare la prova va riscaricata l'immagine.
- **Prossime pubblicazioni**, ordine obbligato: copia del database, colonne nuove, poi il codice ([collaudo-e-rilascio.md](collaudo-e-rilascio.md)).
- **Decisioni per Federico**: quando provare i telefoni; se aggiornare le librerie.

### Dopo la pubblicazione: tre ritocchi chiesti da Federico

Uniti in `main` e pubblicati da Federico il 24 dicembre (`cb50573`). Non toccano il server né il database.

- **Emergenze**: sul computer non sta più nella barra laterale, è l'icona rossa in alto. Sul telefono resta in Altro.
- **Mappa, telefono**: la scheda è quella di prima (il luogo coi suoi bottoni, poi i giorni). Il pannello è più alto, 304 px, così i giorni restano interi e staccati dalla barra. Sugli schermi bassi i tre bottoni della cartina stanno in fila. Provata e scartata da Federico: i giorni sopra e il luogo su una riga.
- **Biglietti**: tolta la vista Elenco e il suo comando `style`; casella e filtri si aprono dai cursori vicino a Nuovo (`cercabiglietti`). L'icona per importare è rimasta in Aggiungi, in Nuovo e in fondo alla pagina.
- **Prove**: unità 53 su 53, browser 386 su 386, build ordinaria 2 su 2. Nuove: i giorni interi a 320×568, 360×640, 390×664, 390×844 e 412×915; il primo biglietto nel primo 30% dello schermo.

Aperto, su GitHub (giro 51568278149): due prove del browser rosse (`comandi` impostazioni, `vero` due persone sulla stessa visita). `test:ordinaria` vuole una build con i valori finti di Firebase (`VITE_FIREBASE_API_KEY=finta`…): con `npm run build` da solo fallisce, qui e quando ci arriverà anche GitHub.

### Apertura immediata (24 dicembre, dopo la pubblicazione di `cb50573`)

Pubblicata da Federico il 24 dicembre (`8b3af87`): il sito serve la versione nuova, senza accesso l'elenco risponde 401. Non cambia il database. Del server cambia solo lo strumento di prova (`ritardo` in `prova-vera.mts`).

**Il difetto.** Anche col viaggio già sul telefono, Kippu aspettava in fila quattro risposte prima di mostrarlo: la pagina, Firebase, profilo ed elenco, il viaggio. Le misure di prima non lo vedevano, perché il server finto risponde subito.

| Rete | Prima | Ora |
| --- | ---: | ---: |
| buona, 50 ms a risposta | 273 ms | 153 ms |
| debole, 800 ms | 3327 ms | 1371 ms |
| molto debole, 2500 ms | 10 129 ms | 1578 ms |
| agganciata ma non risponde | 42 111 ms | 1579 ms |

Mediana di 5 (di 2 nell'ultima riga), `strumenti/apertura.ts`: Chrome sul Mac, build con postino e libreria di Firebase veri, risposte di Firebase finte. Non è un telefono.

**Come funziona.** La pagina si aspetta 1 secondo e Firebase mezzo; poi si apre con la copia. Subito dopo si riprendono profilo, elenco e viaggio intero, e si aggiorna solo quello che è diverso. Entro 4 secondi senza risposta la striscia dice di quando sono i dati, come prima. Fino alla conferma del server lo stato non è «Sincronizzato».

**Si aspetta ancora il server** se ci sono modifiche da inviare, un viaggio appena creato, un invito, o un indirizzo che il telefono non conosce.

**Limiti.** Con la rete lenta una versione nuova dell'app si vede alla seconda apertura. Se la sessione è stata chiusa da un altro dispositivo e Firebase tarda più di mezzo secondo, il viaggio in copia si vede finché Firebase non risponde: senza rete era già così.

**Prove**: unità 53 su 53; browser 394 su 394 (393 nel giro intero, più una prova scritta male, corretta e ripassata 3 volte); build ordinaria 3 su 3. Nuove: `apertura.vero.spec.ts` (8) e, in `ordinaria.vero.ts`, Firebase lento con la sessione finita. Le prove vecchie hanno fermato una prima versione che si fidava della sola data di modifica: nomi dei compagni e cambi non la spostano.

**Passaggio di versione**: da `cb50573`, quella sul sito, 2 su 2; da `a8f06fb` col ritorno compatibile 3 su 3. Lo strumento ora accetta la versione di partenza: `node strumenti/passaggio.mts cb50573`. Ogni tanto il server di prova scrive un errore 26000 (istruzione preparata che non c'è più). Causa probabile, non dimostrata: il database in memoria ha una sola sessione per più connessioni. L'app riprova e la prova passa.

Il voto delle prestazioni resta 6 su 10: i 4 punti che mancano chiedono telefoni e visite vere.

### Le tue città (24 dicembre)

Unita in `main` sul Mac il 24 dicembre, da pubblicare. Non tocca il server né il database. Chiesta da Federico: «Cosa fare» sembrava sconnessa dal resto della Home.

- **Una sezione sola** al posto di «Guide delle città» e «Cosa fare»: la foto scelta apre il riquadro con le sue idee. A viaggio finito resta «Guide delle città» e la foto apre la guida.
- **Il giorno proposto** (`guGiorno` in `guida.js`): quello della cosa in programma più vicina entro 2,5 km in linea d'aria; se non c'è, quello con meno attività, voli e treni. Non conosce gli orari di apertura.
- **Doppioni**: un posto già in programma non si ripropone, anche se la guida lo chiama in un modo più lungo.
- **Wikipedia lenta**: finché arrivano altre idee, in coda restano tre schede vuote.
- **Tocchi**: la guida ne vuole uno in più se la città non è quella aperta; spostare una tappa ne vuole quanti prima, grazie alla matita.
- **Senza tappe**: stesso riquadro per le città consigliate, senza un giorno.
- **Prove**: unità 53 su 53, browser 402 su 402, build ordinaria 3 su 3. Nuove: `idee.spec.ts` (7) e il giorno proposto in `kippu.test.ts`. La serie ha trovato da sola due difetti, corretti: bottoni sovrapposti col testo al 200% e un tocco in più per spostare una tappa.

### SideQuest (24 dicembre)

Unita in `main` sul Mac il 24 dicembre, da pubblicare. Approvata da Federico dopo due prove. **Usa due tabelle nuove**: prima della pubblicazione servono `copia:sito` e `aggiungi-tabelle:sito`.

- **Dove si apre**: da Altro (riquadro grande in cima) e dal menu del computer. Non sta nella Home, come chiesto.
- **Chi comanda è il server** (`quest.ts`, `routes/quest.ts`): mazzo, punti, abilità. Il telefono manda solo la mossa. Riceve la propria missione e quelle già compiute; delle altre in corso sa solo che ci sono, delle coperte solo quante sono. Ogni mossa ha il viaggio bloccato: due tocchi insieme danno una carta sola.
- **Missioni segrete (24 dicembre, unite in `main` sul Mac, da pubblicare)**: provata l'app, Federico ha bocciato i turni e la domanda «chi l'ha vista?». Ora ognuno pesca quando vuole, vede solo la sua missione e tocca «Fatta!»: punti pieni, e da lì la vedono tutti. Tolti turni, testimoni e il passaggio dopo tre ore. «Passa la palla» la dà di nascosto a chi si sceglie; «In due» la mostra anche all'altra persona. Riscritte 32 missioni, quasi tutte pensate per tutto il gruppo: un test impedisce che ne tornino. Le partite già iniziate si aprono: i punti restano, la carta che era in mano torna nel mazzo. Prove dopo il cambio: server 74 e database 78, client 53, browser 429 su 429. Nel giro precedente erano rosse due prove estranee al gioco (`vero.spec` riavvio a freddo, `apertura.vero` tolti dal viaggio): da sole sono passate tre volte su tre e nella serie intera successiva anche. Causa non trovata.
- **Missioni** (`missioni.ts`): 52 per Osaka, Kyoto e Tokyo, 30 per tutto il Giappone, 30 per tutto il mondo, e quelle nate da visite e pasti del programma. I codici delle missioni restano nelle partite: non si riusano.
- **Altre città**: Gemini ne scrive circa 60, solo se si tocca «Scrivi». Riceve nome della città e posizione al grado. La lista vale per tutti i viaggi (tabella `missioni`); sotto le 40 valide non si conserva. Conta nel tetto delle 20 letture al giorno.
- **Aggiunto rispetto alla prova**: ognuno gioca dal suo telefono; «La faccio dopo» (due al massimo); notifica a chi riceve una missione o è scelto per farla in due, senza dire quale; chi inventa una missione non la pesca.
- **Luoghi**: ricontrollati sul web quelli più incerti (ruota di Umeda, Rainbow Bridge, Godzilla, Sanjusangendo, Sumiyoshi, Kawai). Il gatto 3D di Shinjuku non è confermato per il 2026: il testo ora parla dello schermo. Gli altri sono scritti a memoria e **non verificati uno per uno**.
- **Difetto trovato dalla serie intera e corretto**: se `quest.js` finiva di scaricarsi prima delle icone l'app non partiva. Ora non usa niente degli altri file mentre si carica, e `kippu.test.ts` lo carica sempre per primo.
- **Prove**: server 74 su 74 e database 78 su 78 (in memoria); client: unità 53 su 53, browser 429 su 429, build ordinaria 3 su 3. Nuove: `quest.test.ts`, `quest.dbtest.ts`, `quest.spec.ts` (18) e due telefoni sul server vero in `vero.spec.ts`. Il server finto delle prove usa le regole vere del gioco.
- **Non provato**: Gemini vero (la chiave è in `.env`), la notifica sul telefono, la pronuncia sui telefoni, e la serie su PostgreSQL 17: Docker risponde con un errore 500.

Dopo: il passaporto di viaggio come gioco, se serve ancora accanto ai timbri di SideQuest.
