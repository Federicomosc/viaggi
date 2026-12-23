# Registro del Piano Maestro

23 dicembre 2026 · ramo locale `quality/kippu-piano-maestro`, partito da `ab1ae0a` · **niente è stato pubblicato**.
Specifica: `Kippu-Piano-Maestro.md`. Lavori precedenti: [registro.md](registro.md), [verifica-finale.md](verifica-finale.md), [correzioni-mirate.md](correzioni-mirate.md). Telefoni e rilascio: [collaudo-e-rilascio.md](collaudo-e-rilascio.md).

Per riprendere in una sessione nuova basta la [parte 9](#9-per-riprendere).

**Regole seguite.** `server/.env` e gli altri file di ambiente non sono stati aperti, le prove usano solo dati inventati, nessun servizio vero è stato chiamato. Le build di prova non leggono i file `.env` (`envDir: false`).

**Parole.** *Provato* = una prova automatica o guidata sul Mac lo dimostra. *NV* = non verificabile qui, e perché.

## 1. Che cosa è cambiato

| ID | Prima | Ora | Dove | Prova |
| --- | --- | --- | --- | --- |
| Q13 | Un aggiornamento interrotto a metà poteva lasciare l'app senza rete con una pagina nuova e pezzi vecchi | Si apre sempre una versione intera, o quella di prima o la nuova. La pagina cambia per ultima, quando i suoi pezzi sono stati riletti | `client/public/sw.js:32`, `client/strumenti/pezzi.ts`, `client/src/lib/pronto.ts` | `versioni.vero.spec.ts`, 18 prove |
| Q14 | Con la memoria del telefono piena, creare un viaggio poteva mandare una richiesta che non si riusciva a segnare: riprovando ne nasceva un altro | Se non si può segnare, non parte, e Kippu lo dice. Un viaggio creato ma non aperto si riapre, non si ricrea. Due schede insieme fanno un viaggio solo | `client/src/lib/creazione.ts`, `client/src/lib/ricorda.ts`, `client/src/main.ts:519` | `creazione.vero.spec.ts`, 7 prove, ripetute 3 volte |
| UI-08 | Col testo al 200% le cinque parole della barra in basso non crescevano | Crescono. Se non ci stanno, la barra va su due righe. Crescono anche le città del calendario | `client/src/kippu/kippu.css:397` | `grafica.spec.ts`: col CSS di prima fallisce (15 px invece di 25) |
| Titoli | Senza rete si scopriva solo toccandolo che un titolo mancava, e l'avviso restava nascosto dietro la finestra | L'elenco lo dice prima, e i messaggi stanno sopra le finestre | `client/src/kippu/kippu.js:44` | `vero.spec.ts`: col codice di prima fallisce |
| Conto dei giorni | Home, Valigia ed elenco potevano dire un numero diverso (9 invece di 10) | Lo stesso numero ovunque | `client/src/lib/tempo.ts:67` | `tempo.test.ts`, `scenari.spec.ts`: col codice di prima falliscono |
| Mail e biglietti a Gemini | L'interfaccia di Google usata **conserva** le richieste se non glielo si vieta | Ogni richiesta chiede di non conservare | `server/src/leggi.ts:109` | `leggi.test.ts`. Con una chiave vera: NV |
| Dove vanno i dati | Nell'app non c'era scritto | Impostazioni → Il mio profilo → «Dove vanno i tuoi dati» | `client/src/kippu/salvataggi.js:116` | dieci misure dello schermo |

## 2. Prove

Tutte rifatte alla fine in una **copia pulita**, senza file di ambiente e con valori di Firebase inventati. macOS, Node 26.8.2, Chrome di sistema. Le prove nel browser sono su `fa3cdcb`, le altre su `1561110`: fra i due cambia solo un file di prove.

| Prova | Esito | Con che cosa |
| --- | --- | --- |
| Regole dell'app, `npm test` (client) | 53 su 53 | solo codice |
| Conti, letture, cambi, `npm test` (server) | 58 su 58 | solo codice |
| Server e database, `test:db` | 72 su 72 | server vero, Postgres in memoria (PGlite) |
| Browser, `test:browser` | 208 su 208 | Chrome. Server finto, oppure server vero su PGlite nei file `*.vero` e `vero` |
| Build ordinaria, `test:ordinaria` | 2 su 2 | la build che va sul sito, con valori finti |
| Da una versione all'altra, `test:passaggio` | 3 su 3 | versione sul sito, versione nuova, ritorno compatibile |
| Migrazione e combinazioni, `prova:transizione` | 106 controlli, 0 errori | in memoria. Verdetto: **ammesso solo il ritorno compatibile**; `a8f06fb` così com'era non si ripubblica |
| Tipi, regole di scrittura, build | puliti | restano 35 avvisi sul tipo `any` nel server, nessun errore |

Il file di prove più lungo ora gira diviso su due server, senza togliere niente. La prova di tutti i comandi ne aggiunge 33: da 175 a 208.

## 3. Safari

Simulatore iPhone 17 Pro Max, iOS 26.5, server vero su database in memoria, dati inventati. **Non è un telefono**, e Kippu non era installato sulla schermata Home.

| Prova | Esito |
| --- | --- |
| Preparare un viaggio con tre titoli | app, profilo, elenco e viaggio pronti, 3 titoli su 3; la mappa di riserva risulta mancante, e lo dice |
| Spegnere il server, chiudere Safari, riaprire | si apre con «Offline · dati…»; il PDF si apre in 2 tocchi dalla Home |
| Un titolo mancante | segnalato prima del tocco; il messaggio si legge sopra la finestra |
| Aggiornare dalla versione di prima, poi riaprire senza rete | si apre intera |
| 33 modifiche alla Valigia senza rete, poi chiusura forzata | arrivate come 33 righe distinte, una richiesta ciascuna |

Visto e non corretto: toccando senza rete un titolo mancante si apre e si chiude per un attimo una scheda vuota; nelle impostazioni la «×» accanto a un compagno non è allineata al bordo destro.

## 4. Fluidità

**Risultato: veloce come prima.** Nessuno scorrimento ha un fotogramma oltre 50 ms o un salto visibile. Nessuna ottimizzazione è stata fatta: i numeri non ne indicano una.

`ab1ae0a` (prima) contro `a92dc8b` (ora): stesso Chrome, a turno, 4 giri di riscaldamento e 20 misurati, processore rallentato 4 volte, service worker spento. Mediana / 95° percentile / massimo, in millisecondi. Dopo la misura sono cambiate solo prove e guida.

**Un limite.** I due viaggi sono stati misurati insieme, non uno alla volta come chiedeva il piano. Il confronto fra prima e ora resta alla pari, i tempi assoluti possono essere un po' più alti: i fotogrammi lenti sono più della misura precedente **in tutte e due le versioni**. Non si confrontano con le tabelle di [correzioni-mirate.md](correzioni-mirate.md).

**Viaggio grande**

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 20 / 23 / 24 | 20 / 25 / 25 | 46 / 51 / 54 | 47 / 55 / 57 | 323 / 334 / 342 | 325 / 336 / 338 |
| apre un'attività del giorno | 11 / 12 / 13 | 11 / 12 / 13 | 31 / 32 / 34 | 31 / 32 / 33 | 275 / 299 / 305 | 269 / 297 / 301 |
| cambia giorno | 20 / 23 / 26 | 20 / 22 / 23 | 47 / 48 / 50 | 47 / 48 / 48 | 258 / 263 / 263 | 256 / 265 / 267 |
| Mese → Settimana | 4 / 5 / 5 | 4 / 5 / 5 | 31 / 32 / 32 | 32 / 32 / 32 | 242 / 258 / 260 | 237 / 257 / 275 |
| settimana successiva | 17 / 19 / 20 | 17 / 19 / 19 | 47 / 48 / 48 | 47 / 47 / 48 | 256 / 269 / 272 | 252 / 270 / 272 |
| Agenda → Mappa | 15 / 16 / 16 | 15 / 16 / 17 | 48 / 56 / 64 | 49 / 56 / 69 | 315 / 338 / 347 | 316 / 348 / 350 |
| Mappa → Agenda | 22 / 24 / 25 | 23 / 25 / 28 | 47 / 48 / 48 | 47 / 48 / 51 | 333 / 341 / 344 | 337 / 343 / 344 |
| Programma → Biglietti | 50 / 53 / 56 | 50 / 55 / 55 | 79 / 85 / 86 | 80 / 86 / 86 | 360 / 376 / 376 | 364 / 381 / 381 |
| filtro nei Biglietti | 1 / 1 / 1 | 0 / 1 / 1 | 32 / 37 / 37 | 31 / 38 / 38 | 47 / 49 / 49 | 47 / 48 / 49 |
| Biglietti → Home | 27 / 29 / 30 | 27 / 29 / 29 | 47 / 49 / 50 | 47 / 49 / 49 | 340 / 357 / 358 | 340 / 350 / 358 |

| Scorrimento | Fotogrammi lenti (oltre 20 ms), prima | ora | Oltre 50 ms, prima | ora | Salti visibili, prima | ora | Torna all'inizio, prima | ora | Valida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Biglietti, schede | 2% | 2% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Biglietti, elenco | 1,5% | 2% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Programma | 2,8% | 1,9% | 0 | 0 | 0 | 0 | 20 su 20 | 17 su 20 | sì |
| Mappa, elenco dei luoghi | 3,2% | 4,4% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Mappa, trascinata | 6,8% | 7,5% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |

**Viaggio normale**

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 11 / 14 / 15 | 12 / 15 / 16 | 34 / 45 / 45 | 31 / 45 / 46 | 313 / 325 / 339 | 315 / 337 / 343 |
| apre un'attività del giorno | 6 / 7 / 8 | 6 / 7 / 8 | 31 / 33 / 33 | 31 / 32 / 34 | 271 / 293 / 299 | 272 / 295 / 299 |
| cambia giorno | 12 / 14 / 16 | 12 / 13 / 15 | 31 / 33 / 47 | 31 / 35 / 47 | 249 / 262 / 263 | 246 / 260 / 263 |
| Mese → Settimana | 4 / 4 / 4 | 4 / 5 / 5 | 31 / 32 / 33 | 31 / 32 / 32 | 243 / 265 / 269 | 241 / 255 / 271 |
| settimana successiva | 10 / 10 / 11 | 10 / 11 / 11 | 31 / 32 / 33 | 31 / 32 / 32 | 254 / 268 / 270 | 246 / 270 / 272 |
| Agenda → Mappa | 8 / 9 / 9 | 9 / 9 / 9 | 38 / 41 / 43 | 39 / 44 / 46 | 318 / 343 / 344 | 312 / 340 / 343 |
| Mappa → Agenda | 15 / 17 / 17 | 15 / 19 / 19 | 47 / 48 / 48 | 47 / 63 / 63 | 323 / 335 / 337 | 322 / 348 / 349 |
| Programma → Biglietti | 13 / 14 / 14 | 13 / 14 / 15 | 31 / 45 / 47 | 31 / 46 / 47 | 326 / 337 / 338 | 325 / 339 / 341 |
| filtro nei Biglietti | 0 / 1 / 1 | 0 / 1 / 1 | 31 / 34 / 34 | 31 / 33 / 36 | 47 / 48 / 48 | 47 / 48 / 48 |
| Biglietti → Home | 14 / 15 / 15 | 14 / 16 / 16 | 32 / 47 / 48 | 32 / 48 / 48 | 310 / 332 / 333 | 320 / 336 / 346 |

| Scorrimento | Fotogrammi lenti (oltre 20 ms), prima | ora | Oltre 50 ms, prima | ora | Salti visibili, prima | ora | Torna all'inizio, prima | ora | Valida |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Biglietti, schede | 1,6% | 1,6% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Biglietti, elenco | 1,6% | 1,3% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |
| Programma | 6,7% | 6,3% | 0 | 0 | 0 | 0 | 20 su 20 | 19 su 20 | sì |
| Mappa, elenco dei luoghi | – | – | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | non misurato: c'è troppo poco da scorrere |
| Mappa, trascinata | 7% | 7,4% | 0 | 0 | 0 | 0 | 20 su 20 | 20 su 20 | sì |

Blocchi oltre 50 ms durante i tocchi, viaggio grande: 13 prima e 13 ora, nessuno oltre 100. Viaggio normale: nessuno.
Nel Programma la versione nuova si è fermata 3 volte su 20 (grande) e 1 su 20 (normale) a più di 10 px dall'inizio, la vecchia mai. Nella sessione precedente lo facevano tutte e due, e la causa non è dimostrata: da guardare con un dito vero.
Dati completi: `prestazioni/maestro-*.json`. È un laboratorio, non un telefono.

## 5. Comandi della guida

`comandi.spec.ts` parte da ogni sezione, dalle impostazioni e da una tappa, e preme davvero quello che si vede, poi quello che si è aperto. Controlla che il comando si raggiunga, faccia qualcosa e non dia errori. **Non dice che il risultato sia giusto**: di quello si occupano le altre prove.

| | Comandi |
| --- | ---: |
| Nel codice | 184 |
| Premuti dal giro completo (`TUTTI_I_COMANDI=1`), senza errori | 143 |
| Compaiono solo in una situazione precisa (un debito, una mail letta, un rifiuto del server…), premuti nelle altre prove | 38 |
| Provati premendo il pulsante per nome: scartare o continuare un modulo a metà | 2 |
| **Mai premuto**: aggiungere un consiglio della guida al viaggio (`idea`), serve Wikivoyage | 1 |

Dei 186 comandi elencati nel piano tre non esistono più: `restorebook`, `suggest`, `addat`. Che cosa li abbia sostituiti non è stato ricostruito. Nuovo: `dati`.
I 57 gruppi della guida (G001–G057) **non sono stati riletti frase per frase**.

## 6. Scenari

| Scenario | Azioni | Obiettivo | Prova |
| --- | ---: | ---: | --- |
| A. Dal link d'invito al viaggio, account nuovo | 6 | 6 | `finale.spec.ts`. Mai provato da una persona nuova |
| B. Nara in giornata, poi spostata | 9 | 9 | `scenari.spec.ts` |
| B. Una visita a un altro giorno | 3 | 6 | `scenari.spec.ts` |
| C. In stazione: leggere, indicazioni, titolo | 0, 1, 1 | 0, 1, 1 | `scenari.spec.ts`, a 360 e 390 px |
| D. Titolo senza rete dalla Home | 1 | 3 | `finale.spec.ts`. In Safari simulato 2 |
| E. Pioggia, una visita | 3 | 5 | `scenari.spec.ts` |
| E. Treno saltato e due visite | 5 | meno di 15 | `scenari.spec.ts` |
| F. Due persone insieme | – | niente perso | due browser e il server vero su database in memoria. Due telefoni: NV |
| G. Telefono perso | – | si sa che cosa manca | sincronizzazione in Node. Su un telefono vero: NV |

## 7. Servizi, costi e limiti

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
| Hot Pepper | ristoranti in Giappone | la zona | – | niente ristoranti |
| jsDelivr | cambi | niente di personale | – | cambi già salvati |

**Gemini.** Secondo le condizioni di Google (lette il 23 dicembre 2026), con il piano gratuito quello che si manda può servire a migliorare i loro prodotti ed essere letto da persone; con quello a pagamento no, e nell'Unione Europea valgono comunque le regole del piano a pagamento. Quale piano ha la chiave del sito: NV. Anche chiedendo di non conservare, Google tiene per un tempo limitato dei registri contro gli abusi.

**Dipendenze.** App: `firebase`, `ics`, `idb-keyval`, `maplibre-gl`. Server: `express`, `firebase-admin`, `pg`. Nessuna aggiunta in questi lavori. `npm audit` non è stato lanciato: manda fuori l'elenco dei pacchetti. Gli avvisi già noti restano aperti.

**GitHub.** I controlli usano Node 24, sul Mac c'è solo Node 26.8.2. Non sono mai girati su queste modifiche: serve un push.

## 8. Che cosa manca

| Che cosa | Perché non si può fare qui | Chi |
| --- | --- | --- |
| iPhone e Android veri, installati sulla schermata Home, con aereo e riavvio | servono i telefoni e un indirizzo di prova in https | Federico, [parte 4 del collaudo](collaudo-e-rilascio.md) |
| VoiceOver e TalkBack, lettura al sole e al buio, batteria | serve una persona | Federico |
| Due richieste nello stesso istante su PostgreSQL vero | sul Mac non c'è; il database in memoria ha una connessione sola. La prova è scritta (`npm run test:postgres`), serve scaricare l'immagine di Docker | permesso di Federico, oppure GitHub dopo il push |
| Notifiche, Gemini e accesso veri | servono chiavi vere e un invio vero | Federico, su «Prova rilascio» |
| Controlli su GitHub e Node 24 | serve un push | Federico |
| Una persona che usa Kippu senza aiuto, e una che rivede il codice | non può farlo chi l'ha scritto | altri |
| Velocità con visite vere | serve il sito pubblicato | dopo il rilascio |

### Le sei aree

Nessun voto: le prove che mancano non si possono fare qui, e chi ha scritto il codice non può fare la revisione indipendente.

| Area | Aggiunto con questi lavori | Che cosa impedisce di dichiararla al massimo |
| --- | --- | --- |
| Estetica | testo al 200% anche nella barra e nel calendario | nessuna persona ha guardato le schermate; lettura al sole e al buio |
| UX | titoli mancanti detti prima, messaggi visibili sopra le finestre, giorni coerenti | nessuna persona nuova l'ha provata; VoiceOver e TalkBack |
| Funzionalità | 183 comandi su 184 con una prova | consigli della guida, Gemini, notifiche e calendari veri |
| Prestazioni | nuova misura, nessun peggioramento | telefoni veri, batteria, visite vere |
| Sicurezza e privacy | richiesta a Google di non conservare, pagina «Dove vanno i tuoi dati» | revisione indipendente, avvisi sulle dipendenze, configurazione del sito |
| Affidabilità offline | aggiornamento sempre intero, creazione senza doppioni, giro completo in Safari simulato | riavvio a freddo su iPhone e Android veri; PostgreSQL con due connessioni |

## 9. Per riprendere

- **Data**: 23 dicembre 2026, sera, ora italiana.
- **Ramo e codice provato**: `quality/kippu-piano-maestro`, `fa3cdcb`. Il commit dopo contiene solo questi documenti.
- **Ultimo lotto concluso**: prova di tutti i comandi, guida, prova finale in copia pulita (parte 2).
- **Lotto aperto**: nessuno sul Mac.
- **File di Federico da non toccare**, non tracciati nella cartella principale: `Kippu-2.4.4.zip`, `Kippu-Claude-Correzioni-Mirate.md`, `Kippu-Claude-Verifica-Finale.md`, `Kippu-Piano-Maestro.md`, `Kippu-Prompt-Claude-Opus-5.6.md`, `Kippu-correzioni-mirate-completo.zip`, `Kippu-correzioni-mirate.zip`, `Kippu-verifica-finale.zip`.
- **Prossima azione**: `npm run test:postgres` da `server/`, con un PostgreSQL vuoto su questo computer indicato in `POSTGRES_PROVA`. Deve passare tutto. Se fallisce non si pubblica: due richieste insieme non si aspettano come dovrebbero.
- **Fluidità (Q12)**: `prestazioni/maestro-normale.json` e `maestro-grande.json`, valide, con il limite scritto nella parte 4.
- **Bloccanti**: quelli della parte 8.
- **Pubblicazione**: niente è stato pubblicato. Ordine obbligato: copia del database, colonne nuove, poi il codice ([collaudo-e-rilascio.md](collaudo-e-rilascio.md)).
- **Decisioni per Federico**: scaricare o no l'immagine di PostgreSQL; quando provare i telefoni; quando pubblicare.
