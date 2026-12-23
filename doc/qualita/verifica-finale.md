# Verifica finale prima del rilascio

> **Aggiornamento, 23 dicembre 2026, sera.** I lavori successivi (aggiornamento dell'app, creazione dei viaggi, testo grande, titoli senza rete, privacy) sono in [piano-maestro.md](piano-maestro.md). Dove i due documenti non concordano vale quello.

> **Superata in parte.** Una revisione successiva ha trovato altri dodici problemi: [correzioni-mirate.md](correzioni-mirate.md). I numeri qui sotto sono quelli del codice di allora (`3bab3a5`) e restano come storia. Due cose da leggere in un altro modo:
> «Calcolo» è solo il lavoro del tocco: **54 ms non è il tempo per aprire i Biglietti** (alla fine di tutto sono 356). E il ritorno alla versione di prima **non è ammesso**.

23 dicembre 2026 · ramo locale `quality/kippu-pre-release`, mai pubblicato.
Partenza: `a8f06fb`. Salvaguardia: `164d35b`. Correzioni di questa verifica: `408f064` e `3bab3a5`. **Il codice provato è `3bab3a5`**: i commit successivi toccano solo la documentazione.

## 1. Che cosa ha trovato

Le prove di prima non bastavano. Con app, service worker, server e database veri insieme sono usciti questi difetti, tutti corretti e con una prova che li riproduce. Per controllo, in una copia ho tolto quattro correzioni e le quattro prove sono fallite nel punto giusto; quella delle copie offline è stata fatta fallire allo stesso modo.

| Difetto | Che cosa vedeva la persona | Correzione | Prova |
| --- | --- | --- | --- |
| **Chi aggiornava perdeva le copie offline** | La versione sul sito tiene le copie in una scatola unica, e la nuova la buttava. Al primo avvio dopo l'aggiornamento, senza rete, l'app non si apriva | Le copie passano nella scatola della persona, e l'aggiornamento scarica prima tutto il codice | `passaggio.vero.ts` (2) |
| Viaggio sbagliato dopo una risposta persa | Creavi Parigi, cadeva la rete, creavi Londra: ti tornava Parigi | Il codice contro i doppioni vale per quel modulo o per gli stessi dati | «un'operazione un viaggio, due operazioni due viaggi» |
| Telefono pieno, nessun avviso | Vedevi i dati, ma non sapevi che non erano salvati | Lo dice la striscia in alto, e l'avviso sparisce da solo | «risposta buona ma telefono pieno» |
| Tolto dal viaggio ad app chiusa | Il viaggio spariva dall'elenco, ma le copie restavano sul telefono | Alla riapertura con la rete si tolgono | «404 dell'hosting… Tolto dal viaggio davvero» |
| Viaggio appena creato, modificato e riaperto senza rete | La modifica restava nascosta | Il viaggio si ricostruisce dalle modifiche in attesa | «un viaggio appena creato…» |
| Due copie del database nello stesso minuto | La seconda copriva la prima | Nome al millesimo di secondo, e mai sopra a un'altra | `transizione.mts` |
| Programma più lento | Aprire un'attività costava quasi il doppio | Vedi la parte 5 | `confronto.ts` |
| Cursore perso su dispositivi lenti | «Aggiungi l'indirizzo in giapponese» non andava nel campo | Ci riprova finché il campo è visibile | `giappone.spec.ts` |

**Una prova usciva dal Mac.** Quella delle spese chiedeva il cambio del giorno al servizio pubblico che usa l'app: partiva solo una data, nessun dato tuo. Ora i cambi di prova sono scritti nel database finto.

## 2. Build e prove

Copia pulita da `git archive` di `3bab3a5` con un elenco esplicito di percorsi: niente cronologia, nessun file di configurazione privata. Dipendenze già sul Mac, coerenti con i lockfile (`npm ls --all`, codice 0). Ambiente svuotato, valori Firebase inventati.

macOS (Darwin 25.6.0) · Node 26.8.2 · Chrome di sistema · Playwright 1.66.1.

| Dove | Comando | Codice | Esito |
| --- | --- | ---: | --- |
| client | `npm run build` (quella ordinaria) | 0 | asset, `sw.js` e `pezzi.json` presenti |
| client | `npm run lint` | 0 | pulito |
| client | `npm test` | 0 | 47 su 47 |
| client | `npm run test:browser` | 0 | 110 su 110 |
| client | `npx playwright test --config e2e/ordinaria.config.ts` | 0 | 2 su 2, sulla build ordinaria |
| client | lo stesso con `CARTELLA=<build di prima>` | 0 | 2 su 2, passaggio di versione |
| server | `npm run controlla` | 0 | pulito |
| server | `npm run lint` | 0 | 0 errori, 32 avvisi sul tipo `any` |
| server | `npm test` | 0 | 55 su 55 |
| server | `npm run test:db` | 0 | 63 su 63 |
| server | `npm run prova:transizione` | 0 | nessun errore; lanciata dalla cartella del progetto, perché legge la versione di prima da Git |

Saltate: nessuna. Lint, tipi, build, prove del client, del server, del database e della transizione hanno girato con la rete chiusa dal sistema. Nelle prove col browser è Chrome a non poter raggiungere altri indirizzi.

**Fallite e poi corrette.** Al primo giro in copia pulita, su `408f064`, ne sono fallite due: la spesa che chiedeva i cambi a internet e il cursore perso. Le cause sono state corrette e tutto è stato rilanciato da capo su `3bab3a5`. I numeri qui sopra sono solo di quel giro.

**I conteggi.**

| | Base `a8f06fb` | A metà lavoro | Dichiarati | Ora | Perché |
| --- | ---: | ---: | ---: | ---: | --- |
| Browser | 47 | 92 | 95 | **110** | +15 con il server vero (`vero.spec.ts`) |
| Client | 21 | 47 | 47 | **47** | |
| Server | 55 | 55 | 55 | **55** | |
| Database | 38 | 63 | 63 | **63** | |
| Totale | 161 | 257 | 260 | **275** | più 4 collaudi a parte e la transizione |

Una sola attesa cambiata: «esce una versione nuova mentre scrivi» aspettava 1,5 secondi fissi, ora aspetta che il salvataggio sia finito. Resta il caso ordinario; quelli con il salvataggio in corso sono nuovi.

**Resta da convalidare**: la configurazione vera del sito (Firebase, Vercel, Neon) e gli avvisi di sicurezza sulle dipendenze. Sul Mac non c'è un elenco di avvisi aggiornato e interrogare un servizio avrebbe mandato fuori l'elenco: il controllo è **aperto**.

## 3. Con che cosa è stata fatta ogni prova

| Prove | Dispositivo | App | Service worker | Server | Database | Rete |
| --- | --- | --- | --- | --- | --- | --- |
| 82 `app` | Chrome sul Mac, finestre da telefono e computer | server di sviluppo | **assente** | finto | nessuno | simulata |
| 13 `finale` | Chrome sul Mac | compilata, accesso finto | vero | finto | nessuno | spenta dal server |
| 15 `vero` | Chrome sul Mac, 390 px | compilata, accesso finto | vero | **vero** | Postgres in memoria | spenta, muta o trattenuta a comando |
| 2 `ordinaria` | Chrome sul Mac | **`npm run build`, Firebase vero nel codice**, sessione inventata | vero | vero | Postgres in memoria | spenta dal server |
| 2 `passaggio` | Chrome sul Mac | versione di prima, poi questa | veri, tutti e due | vero (nuovo) | Postgres in memoria | spenta dal server |
| 63 database | Node, **nessun browser** | solo la sincronizzazione | nessuno | vero | Postgres in memoria | simulata |

«Postgres in memoria» è PGlite: il motore è Postgres, ma con una sessione sola. Le gare fra due richieste sono provate, i blocchi fra due collegamenti veri no: quelli si vedono solo su un Postgres completo.

Nessuna prova ha usato l'app **installata** come PWA, un telefono fisico, un simulatore, Safari o Firefox.

**«Due telefoni veri» era sbagliato.** Erano due copie della sincronizzazione dell'app dentro Node, contro il server vero. Nessun telefono e nessun browser. Il testo è corretto. Ora c'è anche una prova con due browser separati, che però non sono due telefoni.

## 4. I casi ambigui, uno per uno

**Aggiornamento durante un salvataggio.** A installata, tre titoli scaricati, risposta trattenuta da una barriera sul server, B disponibile. Cinque ripetizioni per caso, in fila.

| Caso | B aspetta | Dopo | Effetti nel database |
| --- | --- | --- | ---: |
| Richiesta mai arrivata, app chiusa, riaperta con rete | sì | bozza presente, inviata | 1 |
| La stessa, riaperta senza rete | sì | bozza presente, inviata al ritorno | 1 |
| Server che ha già scritto, risposta persa, con rete | sì | riconosciuta | 1 |
| La stessa, senza rete | sì | riconosciuta al ritorno | 1 |
| Pagina ricaricata nell'istante del salvataggio | sì | B entra, niente doppioni | 1 |
| Modulo aperto, e una seconda scheda che si apre | sì | il testo resta, si salva | 1 |
| La versione vecchia aspetta una lettura | sì, anche se le si dice «subito» | B entra appena la risposta arriva | — |

Alla riapertura dopo il salvataggio comanda B, e i titoli ci sono ancora anche senza rete. **Il «blocco» segnalato la volta scorsa era della prova**: interrogava la versione vecchia dieci volte al secondo e non la lasciava mai libera. Senza quelle domande B entra in circa mezzo secondo.

**Copie e accessi**

| Caso | Esito |
| --- | --- |
| Risposta buona, scrittura rifiutata, con e senza copia vecchia | dato fresco sullo schermo, avviso in alto |
| Pagina 404 dell'hosting | le copie restano, l'app si apre |
| Revoca vera, app aperta | si esce dal viaggio, copie tolte, la modifica non entra |
| Revoca vera, app chiusa | tolte alla prima riapertura **con la rete**. Senza rete il telefono non può saperlo |
| Uscita con una risposta ancora in viaggio | arriva tardi e non lascia niente |
| Uscita da una scheda su due (build ordinaria) | si chiude anche l'altra, copie a zero |
| Entra un'altra persona | solo le sue copie |

**File.** Chrome spento e riacceso senza rete: dalla Home si aprono due titoli, confrontati byte per byte; il terzo risulta mancante e lo dice. File sostituito da un compagno: il vecchio sparisce, il nuovo si scarica da solo. Biglietto eliminato e «Annulla» mentre cade la rete: i tre file restano.

**Creare viaggi.** Doppio tocco: uno. Risposta persa e nuovo tentativo: uno. Nome corretto dopo la risposta persa: uno, col nome giusto. Stesso nome voluto due volte: due. Un altro viaggio dopo la risposta persa: due.

**Due persone, due browser.** Ora e luogo cambiati insieme: restano tutti e due. Due orari: il database non cambia finché non si sceglie; «Decidi dopo» sopravvive alla riapertura. Modifica contro eliminazione: si chiede. Ogni volta i due browser e il database coincidono.

## 5. Prestazioni

**Che cosa misuravano i numeri di prima.** Tempo dal tocco al primo fotogramma nuovo, mediana di 20 ripetizioni, viaggio inventato di 90 giorni con 250 prenotazioni e 1000 attività, processore rallentato 4 volte. 176 ms (Biglietti) era la misura della versione iniziale usata nel riepilogo; **191 ms era un'altra sessione**, fatta a metà lavoro sulla versione di quel momento. Non andavano mischiati. Inoltre un cambio di un solo fotogramma vale 16 ms: 32 contro 47 poteva nascere da 2 ms di calcolo.

**Il nuovo confronto** (`client/strumenti/confronto.ts`): le due build nello stesso Chrome, a turno, stessi dati, orologio fermo, service worker spento per tutte e due, 4 giri di riscaldamento e 20 misurati. Tre tempi: *calcolo* (quanto il tocco occupa la pagina), *primo* (primo fotogramma nuovo), *fine* (immagini pronte e animazioni concluse).

**La causa.** L'avviso «Si accavallano» ricalcolava la giornata e il fuso di ogni evento passando ogni volta tutte le prenotazioni. Quando si apriva un'attività mancava il conto unico che il resto della pagina già usa: il calcolo passava da 11 a 21 ms. Tolto il lavoro ripetuto; le regole degli orari sono le stesse e le loro 13 prove passano.

**Viaggio grande** · mediana / 95° percentile / massimo, in millisecondi

| Gesto | Calcolo, prima | Calcolo, ora | Primo fotogramma, prima | ora | Fine, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 22 / 25 / 29 | 22 / 27 / 28 | 45 / 52 / 52 | 46 / 55 / 58 | 323 / 334 / 334 | 320 / 333 / 340 |
| apre un'attività del giorno | 11 / 12 / 13 | 12 / 14 / 14 | 30 / 32 / 42 | 31 / 46 / 46 | 291 / 299 / 300 | 290 / 297 / 298 |
| cambia giorno | 22 / 27 / 28 | 22 / 26 / 26 | 47 / 50 / 54 | 47 / 48 / 48 | 259 / 267 / 272 | 255 / 262 / 264 |
| Mese → Settimana | 4 / 5 / 5 | 5 / 6 / 6 | 31 / 32 / 32 | 31 / 32 / 35 | 257 / 275 / 276 | 252 / 261 / 273 |
| settimana successiva | 19 / 22 / 26 | 19 / 22 / 23 | 47 / 49 / 67 | 47 / 48 / 49 | 263 / 270 / 271 | 259 / 272 / 272 |
| Agenda → Mappa | 17 / 19 / 19 | 16 / 18 / 20 | 47 / 52 / 64 | 47 / 49 / 49 | 323 / 339 / 348 | 336 / 349 / 352 |
| Mappa → Agenda | 19 / 23 / 23 | 21 / 24 / 24 | 47 / 48 / 49 | 47 / 49 / 52 | 329 / 341 / 342 | 326 / 340 / 341 |
| Programma → Biglietti | 175 / 195 / 203 | 54 / 62 / 63 | 208 / 242 / 263 | 79 / 101 / 101 | 497 / 527 / 528 | 356 / 378 / 378 |
| filtro nei Biglietti | 1 / 1 / 1 | 1 / 1 / 1 | 31 / 49 / 49 | 36 / 38 / 39 | 47 / 63 / 63 | 47 / 48 / 48 |
| Biglietti → Home | 45 / 52 / 55 | 30 / 33 / 34 | 65 / 80 / 83 | 61 / 64 / 65 | 344 / 354 / 370 | 336 / 341 / 345 |

**Viaggio normale** · mediana / 95° percentile / massimo, in millisecondi

| Gesto | Calcolo, prima | Calcolo, ora | Primo fotogramma, prima | ora | Fine, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 12 / 16 / 17 | 13 / 16 / 17 | 35 / 46 / 48 | 42 / 46 / 46 | 311 / 324 / 340 | 305 / 337 / 339 |
| apre un'attività del giorno | 7 / 8 / 11 | 8 / 9 / 9 | 31 / 32 / 32 | 31 / 33 / 35 | 291 / 300 / 300 | 292 / 301 / 302 |
| cambia giorno | 13 / 15 / 16 | 15 / 19 / 19 | 32 / 47 / 48 | 47 / 48 / 48 | 255 / 263 / 264 | 257 / 266 / 274 |
| Mese → Settimana | 4 / 5 / 5 | 4 / 5 / 5 | 31 / 32 / 33 | 31 / 32 / 32 | 260 / 273 / 274 | 258 / 271 / 272 |
| settimana successiva | 11 / 12 / 12 | 11 / 12 / 14 | 31 / 32 / 32 | 31 / 32 / 47 | 260 / 271 / 271 | 261 / 271 / 271 |
| Agenda → Mappa | 9 / 10 / 10 | 9 / 11 / 12 | 32 / 35 / 35 | 33 / 36 / 37 | 333 / 342 / 345 | 332 / 341 / 346 |
| Mappa → Agenda | 11 / 13 / 14 | 13 / 15 / 16 | 31 / 37 / 46 | 32 / 47 / 48 | 323 / 330 / 340 | 323 / 330 / 340 |
| Programma → Biglietti | 27 / 30 / 31 | 14 / 18 / 18 | 47 / 63 / 64 | 46 / 48 / 48 | 323 / 339 / 340 | 320 / 327 / 327 |
| filtro nei Biglietti | 0 / 1 / 1 | 0 / 1 / 1 | 32 / 35 / 36 | 32 / 35 / 35 | 48 / 49 / 49 | 47 / 48 / 49 |
| Biglietti → Home | 18 / 20 / 20 | 15 / 18 / 20 | 47 / 48 / 48 | 46 / 48 / 48 | 328 / 339 / 339 | 333 / 339 / 349 |

**Prima della correzione**, stessa prova sul viaggio grande: aprire un'attività 11 → 21 ms di calcolo e 31 → 47 al primo fotogramma; Home → Programma 22 → 24 di calcolo.

**Che cosa resta.** Nel Programma il calcolo è pari o più alto di 1 o 2 ms. Due ms bastano a volte a mancare un fotogramma: nel viaggio normale «cambia giorno» passa da 32 a 47 ms al primo fotogramma, con 2 ms di calcolo in più. È il costo dell'avviso sugli impegni accavallati, che prima non c'era.

| Viaggio grande, durante tutti i gesti | Prima | Ora |
| --- | ---: | ---: |
| Blocchi oltre 50 ms | 23 | 20 |
| Blocchi oltre 100 ms | 20 | 0 |
| Tempo bloccato in tutto | 3668 ms | 1098 ms |
| Scorrimento del Programma, fra due fotogrammi | 16 / 17 / 17 | 16 / 17 / 17 |

Nel viaggio normale nessun blocco oltre 50 ms, né prima né ora. Lo scorrimento è misurato su 180 fotogrammi, tutti entro 20 ms.

Dati completi in `prestazioni/confronto-*.json`. È un **laboratorio**: non dice niente di batteria, telefono vero, uso sul campo o Core Web Vitals.

**Un costo nuovo, voluto.** Quando esce un aggiornamento il telefono scarica subito tutto il codice (circa 500 KB compressi), non solo la pagina: serve perché la prima apertura funzioni senza rete. Prima scaricava le stesse cose all'apertura successiva.

## 6. Migrazione del database

`npm run prova:transizione` (server): versione di prima presa da Git, solo database in memoria.

| App | Database | Esito |
| --- | --- | --- |
| di prima | di prima | punto di partenza: viaggio, invito, attività, prenotazione, file, spesa, due persone, ripresa |
| di prima | **nuovo** | tutto uguale: fra i passi 2 e 3 il sito funziona |
| vecchia PWA contro il server nuovo | nuovo | tutto uguale; le bozze scritte con la vecchia si aprono con la nuova |
| **nuova** | di prima | è l'ordine sbagliato: «Kippu si sta aggiornando: riprova tra qualche minuto». I viaggi si leggono, il database non cambia, la modifica resta nel telefono e parte dopo la migrazione |
| nuova | nuovo | tutto, più l'invito scaduto rifiutato |
| di prima, dopo che la nuova ha scritto | nuovo | legge tutto, scrive, e invia le bozze della nuova |

**Interruzione**: spenta di colpo a un terzo, a due terzi e un istante prima della conferma. Ogni volta schema e righe tornano com'erano. Rilanciata arriva in fondo, si può rifare, e lo schema è identico a quello di un database nuovo.

**Copia e ripristino in un secondo database**: stessi conteggi e stesso contenuto in ogni tabella, stessi vincoli, file identici, chi era nel viaggio entra e chi non c'era no, i numeri nuovi partono dopo i vecchi. Sopra a dei viaggi non ripristina. Anche la copia fatta **prima** della migrazione rientra nello schema nuovo.

**Limite del ritorno alla versione di prima**: non conosce la scadenza degli inviti, quindi accetta anche quelli scaduti. Se succede, cambia il link dei viaggi interessati.

La provenienza dei dati veri e il Postgres di Neon non sono stati provati.
