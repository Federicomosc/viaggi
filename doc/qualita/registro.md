# Registro della revisione di qualità

> **Aggiornamento, 23 dicembre 2026, sera.** I lavori successivi (aggiornamento dell'app, creazione dei viaggi, testo grande, titoli senza rete, privacy) sono in [piano-maestro.md](piano-maestro.md). Dove i due documenti non concordano vale quello.

> **Mappa nuova, 25 dicembre 2026 (solo in locale, non ancora pubblicata).** Sei viste, percorsi veri, posizione dal vivo, Esplora, idee, piano B, ricordi, uso senza rete. I file sono `client/src/kippu/mappa-*.js`, `client/src/lib/giro.ts`, `server/src/percorsi.ts`. Prove: 537 nel browser, 76 dei conti, 81 + 89 del server, tutte su questo Mac. **Non provato**: telefoni veri, GPS vero, trasporti pubblici (Transitous, spenti). Prima di pubblicare serve la tabella `mappa_copie`: `npm run copia:sito` e poi `npm run aggiungi-tabelle:sito`.

> **Mappa 2.0, 26 dicembre 2026 (solo in locale, non pubblicata).** Foto vere dei luoghi, segnaposti a quattro livelli, schede di luogo e città, giornata, Adesso, Esplora, Idee e «La mia mappa» rifatti, pannello regolabile e tutto schermo sul computer. File nuovi: `mappa-foto.js`, `mappa-pezzi.js`, `mappa-schede.js`, `server/src/foto.ts`.
> **Foto**: prima quella scelta da voi, poi Wikidata, Wikipedia e Wikimedia Commons, solo se nome, città, categoria e distanza coincidono; altrimenti l'icona. Autore e licenza sono nella scheda. Sul viaggio di prova: 78 luoghi su 105 con la foto.
> **Prove**: 585 nel browser, 76 dei conti, 89 + 89 del server. Tre revisioni indipendenti: codice, accessibilità, aspetto e uso.
> **Trovato con l'ultimo giro**: le icone dei mezzi restavano in memoria cambiando vista (corretto, con prova); un biglietto cambiato da un compagno mentre Kippu scaricava gli altri non finiva tra quelli senza rete (difetto di prima della mappa, corretto in `main.ts`, provato 14 volte col computer sotto carico); la prova dei viaggi doppi toccava più in fretta della protezione dai doppi tocchi (corretta la prova).
> **Velocità** (processore rallentato 4 volte, prima → dopo): pannello 104 → 116 ms, cartina 331 → 359 ms, 16 ms per fotogramma in entrambe, 34 KB in più all'apertura.
> **Aggiornamento della mappa, 26 dicembre 2026, sera** (preparato da un'altra AI, riletto e provato qui): fino a quattro foto di città nella panoramica, menù a due colonne sul telefono, comandi che si stringono quando c'è poco spazio, orari nel fuso della città, percorso dal vivo che scade. Toccando una città torna la scheda piccola di prima, con i giorni come pulsanti; la guida sta in «Tappa».
> **Non provato**: telefoni veri, GPS, Safari, lettori di schermo. **Limiti**: senza `NOME_PER_I_SERVIZI` Wikimedia accetta 10 domande al minuto e le prime foto arrivano piano; niente voti e prezzi dai servizi gratuiti; con più di 1000 luoghi da tastiera i segnaposti da attraversare sono molti. Prima di pubblicare serve ancora la tabella `mappa_copie`, che adesso tiene anche le foto trovate.

23 dicembre 2026 · base: commit `a8f06fb` (ramo `main`) · codice provato: `cf7f21e`, ramo locale `quality/kippu-correzioni-mirate`.
Specifica: `Kippu-Prompt-Claude-Opus-5.6.md`. Collaudo sui telefoni e rilascio: [collaudo-e-rilascio.md](collaudo-e-rilascio.md). Build, casi ambigui, prestazioni e migrazione: [verifica-finale.md](verifica-finale.md).

**Ambiente**: macOS (Darwin 25.6.0), Node 26.8.2, Chrome di sistema guidato da Playwright. I controlli su GitHub usano Node 24 e non sono ancora girati su queste modifiche.
**Che cosa è finto**: tutte le prove usano dati inventati. Quasi tutte le prove nel browser hanno un server finto; `vero.spec.ts` e le `dbtest` usano il server vero su un Postgres in memoria (PGlite). Quale prova usa che cosa: [verifica-finale.md, parte 3](verifica-finale.md). Firebase, Gemini, notifiche, Neon e Vercel veri non sono mai stati chiamati. `server/.env` non è stato aperto.

## 1. I 47 rilievi

Stati: **CV** corretto e verificato · **GR** già risolto e verificato · **DC** implementato da collaudare (manca una prova che il Mac non può dare).
Dove non c'è cartella: `kippu.js`, `valigia.js`, `salvataggi.js`, `guida.js`, `kippu.css` sono in `client/src/kippu/`; `*.ts` in `client/src/lib/`; `server:` è `server/src/`.

| ID | Com'era | Che cosa è cambiato | Dove | Prova | Stato e limite |
| --- | --- | --- | --- | --- | --- |
| F01 | Il fuso guardava solo i voli, anche in sospeso; senza voli valeva Roma | Una funzione sola sceglie il posto da tappe e trasporti confermati; si può correggere a mano | `tempo.ts:67`, `kippu.js:52` | `tempo.test.ts` (13), «allo scoccare del minuto la Home cambia» | CV |
| F02 | «Indicazioni» apriva sempre una ricerca, e per un treno mostrava l'arrivo | Percorso se il posto è preciso, «Cerca…» se è una città; prima di partire porta alla partenza | `kippu.js:705`, `:719` | «un posto preciso apre un percorso…», «prima di partire le indicazioni…», scenario C | CV |
| F03 | Il prossimo impegno guardava solo l'ora di oggi, separato dai biglietti | Una cronologia unica: adesso, dopo, e domani col giorno scritto | `kippu.js:763`, `:778`, `:792`, `tempo.ts:89` | «07:50, 08:05, 08:20…», «il treno partito resta in cima…» | CV |
| F04 | Lo stato offline c'era solo nel dettaglio, senza controllo del contenuto | Pannello di preparazione, stato file per file, segno verde solo dopo la rilettura, titolo dalla Home con un tocco | `salvataggi.js:136`, `copie.ts:99`, `:115` | «due file su tre…», «non ha spazio…», «dopo una sola visita…» | DC: manca iPhone e Android |
| F05 | L'unione c'era, ma due modifiche nello stesso istante potevano coprirsi | Lettura e scrittura nella stessa transazione; «Decidi dopo» | `server:unione.ts:76`, `salvataggi.js:18`, `sincro.ts:325` | `richiesta.dbtest` «Museo…», «nello stesso istante»; scenario F | CV |
| F06 | Un biglietto comprato mentre guardi un piano restava solo in quel piano | Di base vale per tutti; si può scegliere uno solo | `kippu.js:566`, `piani.ts` | «comprato in un piano…», `piani.test.ts` | CV |
| F07 | Si scopriva di aver bisogno di un invito solo dopo aver compilato tutto | Lo dicono accesso, I miei viaggi e modulo; dall'invito si torna all'invito | `client/src/accesso.ts:28`, `kippu.js:364` | «chi non ha un invito lo sa prima», scenario A | CV |
| F08 | Spostando una tappa non si vedeva che cosa restava fuori | «Sposta con la sua durata», «In giornata», elenco delle conseguenze | `kippu.js:2063`, `:2096`, `server:routes/trips.ts:154` | «una tappa si sposta…», «accorciare il viaggio…», scenario B | CV |
| F09 | I file dei biglietti risultavano privati e mancavano da «Gruppo» | Visibilità e collegamento separati; i nomi di chi vedrà il file prima di condividerlo | `kippu.js:1890` | «Documenti: i filtri…», `richiesta.dbtest` «Ada vede 3 file, Bea 2» | CV |
| F10 | Due hotel nella stessa tappa facevano comparire «senza hotel» | Conto notte per notte | `tempo.ts:105`, `kippu.js:82` | «Kyoto dal 6 al 9: ogni notte per sé» | CV |
| F11 | Le spunte del ritorno usavano il nome: due «Torcia» o tre nomi giapponesi si confondevano | Ogni voce ha la sua chiave; vecchie spunte spostate solo se non c'è dubbio | `valigia.js:132` | «al ritorno una spunta cambia un solo oggetto…» | CV |
| F12 | Previsioni e anno scorso sommati insieme | Separati, con la fonte per ogni città | `valigia.js:57` | «previsioni e anno scorso restano separati» | CV |
| F13 | Chiudendo l'app durante Annulla l'eliminazione partiva subito | Scadenza conservata: si può annullare anche riaprendo | `sincro.ts:143` | «eliminato e poi riaperta l'app…», `sincro.test.ts` | CV |
| F14 | Un errore 500 faceva perdere la bozza | Guasti temporanei riprovati con attese crescenti; una riga guasta non ferma le altre | `sincro.ts:45` | «un guasto su una riga (500)…», «modifica rifiutata resta da parte» | CV |
| F15 | «31 febbraio» diventava una data | Resta testo e viene segnalato | `valigia.js:151` | «le date impossibili restano testo» | CV |
| R01 | Una scatola di copie uguale per tutti gli account | Una scatola per persona, vuotata all'uscita e al cambio di account | `copie.ts:44`, `:69`, `:83`, `client/public/sw.js:51` | «stesso telefono, un'altra persona…», «sessione chiusa…», «due schede…», «esci con una risposta ancora in viaggio…» | CV |
| R02 | Il precaricamento c'era, senza prova | Dimostrato anche con biglietti mai aperti | `client/src/main.ts:652`, `client/public/sw.js:20` | «dopo una sola visita…», «riavvio a freddo senza rete…», `passaggio.vero.ts` | DC: manca l'app installata su telefono |
| R03 | Se la copia non si scriveva, si perdeva anche la risposta buona | La risposta vale comunque, e si dice che la copia manca | `client/public/sw.js:99`, `client/src/main.ts` (`senzaCopia`) | «il file arriva ma il telefono non ha spazio», «risposta buona ma telefono pieno…» | CV |
| R04 | Il database già teneva i file eliminando il biglietto | Staccati nella stessa transazione | `server:routes/booking.ts` | «eliminato il biglietto, i suoi file restano…» | CV |
| R05 | Il codice anti-doppioni non guardava il contenuto e, senza tabella, lasciava passare | Codice, contenuto e scrittura in una transazione; senza tabella non salva | `server:richieste.ts:19`, `server:viaggio.ts:75`, `client/src/main.ts:377` | «mandata due volte (anche insieme)…», «lo stesso viaggio creato due volte…», «un'operazione un viaggio…» | CV |
| R06 | Uscendo, il telefono continuava a ricevere notifiche coi dettagli | L'uscita scollega quel telefono; di base niente dettagli | `scollega.ts:4`, `salvataggi.js:104`, `server:notifiche.ts` | «uscendo si scollega solo quel telefono…» | DC: manca una notifica vera |
| R07 | Inviti senza scadenza; chi usciva da solo teneva il link buono | 30 giorni; il link cambia a ogni uscita; ingresso in transazione | `server:routes/inviti.ts:48`, `server:routes/members.ts:43` | «l'invito scade…», «chi esce da solo…», «entrare mentre il link…» | CV |
| R08 | Un aggiornamento degli altri poteva coprire le modifiche in attesa | Le modifiche in attesa si riportano sul viaggio aggiornato | `sincro.ts:438` | «le modifiche in attesa si riportano…», scenario F | CV |
| R09 | Limiti unici da 15 e 90 secondi | 10 s per leggere, 15 per scrivere, 45 per i file, 65 per Gemini | `api.ts:14` | «una richiesta bloccata si interrompe…» | CV |
| R10 | Qualche data impossibile arrivava al database | Respinta con il motivo | `server:testo.ts:9` | «date, importi e persone impossibili: 400…» | CV |
| R11 | Due file insieme potevano superare i 50 MB; il tipo era quello dichiarato | Blocco del viaggio durante il conto; tipo letto dai byte | `server:routes/allegati.ts:27`, `:42` | «due file insieme con spazio per uno», «conta il contenuto…» | CV |
| R12 | Mappa scaricata da sola dopo 3 secondi | Solo quando serve; controlli una volta al minuto per i viaggi finiti. **Cambiato il 27 dicembre 2026**: si prepara da sola a riposo, mai col risparmio dati ([mappa-veloce.md](mappa-veloce.md)) | `client/src/main.ts:630` | «la mappa si prepara da sola…», «chi risparmia dati non scarica la mappa…», misure sotto | DC: manca la batteria |
| R13 | La versione nuova subentrava a metà lavoro; i pezzi vecchi restavano | Aspetta la riapertura; restano due versioni | `client/public/sw.js:20`, `client/src/main.ts:652`, `:668` | «esce una versione nuova mentre scrivi…», «versione nuova con un salvataggio in volo…» (4), «finché la A aspetta…» | CV |
| R14 | Doppio ramo `idea` già tolto, controlli già estesi all'interfaccia | Aggiunto il controllo del server su GitHub | `client/eslint.config.js`, `.github/workflows/controlli.yml` | `npm run lint`: 0 errori; «Salva, nella guida di una città…» | GR |
| R15 | Tipi del server già puliti | Provate anche risposte malformate di Gemini | `server:leggi.ts` | `npm run controlla`, `leggi.test.ts` | GR |
| R16 | Se Google non rispondeva, l'account restava eliminato a metà | L'eliminazione è segnata e si completa dopo | `server:routes/me.ts:129` | «account: se Google non risponde…» | DC: Firebase vero mai chiamato |
| UI-01 | Il Programma si apriva sempre sul mese | Ricorda vista, giorno e punto; in viaggio, sul telefono, settimana | `kippu.js:122`, `:219` | «nel Programma la prima cosa di oggi…», «il Programma: calendario…» | CV |
| UI-02 | Il timbro faceva aspettare 850 ms prima di salvare | Salva subito, il timbro va in parallelo; due tocchi fanno una cosa sola | `kippu.js:1986` | «due tocchi su Salva…» | CV |
| UI-03 | Rossi vicini e diversi, contrasto incerto | Colore d'azione unico, chiaro e scuro | `kippu.css:5`, `:9` | `misure.spec.ts` (contrasti) | CV |
| UI-04 | «Manca un dato: lo vedi in rosso» | Un messaggio sotto ogni campo, cursore sul primo | `kippu.js:2000` | «gli errori dicono quale campo…» | CV |
| UI-05 | Contorno del focus chiaro e a volte assente | Un contorno unico, visibile su ogni sfondo | `kippu.css:15` | «gli errori dicono…», contrasti | CV |
| UI-06 | Lo stato attivo si vedeva solo dal colore | Detto anche ai lettori di schermo | `kippu.js:1262` | «filtri, viste e tema: lo stato attivo è detto…» | CV. La voce di VoiceOver resta da ascoltare |
| UI-07 | La striscia offline copriva la barra | Occupa il suo posto | `kippu.css:1216` | «la striscia senza rete occupa il suo posto» (3 misure) | CV |
| UI-08 | Etichette della barra tagliate col testo grande | Crescono e restano intere | `kippu.css` (`.tabs`) | `grafica.spec.ts`, 320 px al 200% | CV. Al 200% le cinque voci non crescono |
| UI-09 | Un tocco fuori chiudeva il modulo e perdeva tutto | Chiede se continuare o scartare, solo se hai scritto | `kippu.js:92` | «un modulo toccato non si chiude da solo» | CV |
| UI-10 | «Prenotato?» non si capiva | «Prenotato» o «Da prenotare», sempre leggibile | `kippu.js:464` | «comprato in un piano…» | CV |
| UI-11 | Comandi piccoli sulla mappa e nella Home | Almeno 44 px da toccare | `kippu.css:1796` | «ogni comando risponde su almeno 44×44 px», 7 pagine e 8 finestre | CV |
| UI-12 | «Annulla» spariva al messaggio dopo | Uno per ogni eliminazione, 8 secondi | `salvataggi.js:70` | «due biglietti eliminati…» | CV |
| UI-13 | Scorrimenti animati anche con «riduci movimento» | Immediati | `kippu.js:2941`, `kippu.css:53` | «con meno movimento le frecce…» | CV |
| E-01 | Nella Valigia la cartolina occupava 264 px | 176 px: conteggio e liste salgono | `kippu.css:1430` | foto prima e dopo, 320, 390 e 1440 px | CV |
| E-02 | Biglietti quasi bianchi nel tema scuro | Carta meno abbagliante, contrasto conservato | `kippu.css:9` | contrasti in tema scuro, foto | DC: manca la lettura al buio |
| E-03 | Raggio definito tre volte (19, 16, 15) e rossi ripetuti | Un valore solo per carte e colori | `kippu.css:5` | foto prima e dopo | CV per le carte. Restano raggi scritti a mano nei componenti speciali |

**R13, prova instabile (27-12-2026).** «Q13: esce la B ma…» ogni tanto restava appesa su `page.goto`, con o senza rete. Causa: la pagina appena aperta chiama la versione nuova (`"subito"` → `skipWaiting`) e la prova la riapre proprio mentre il postino cambia; il Chrome guidato da Playwright perde quell'apertura (la richiesta non arriva a nessuno dei due postini). Non riguarda l'app: con la stessa build e lo stesso gesto, 30–100 ms dopo il messaggio, il Chrome normale non si è mai bloccato (0 su 122), quello guidato 9 volte su 65; senza il messaggio, 0 su 96. Provato solo con Chrome su Mac, non sui telefoni. Rimedio in `e2e/banco.ts`, `riapri`: se l'apertura si perde si chiude la scheda e se ne apre un'altra, una volta sola.

**Totale**: 39 corretti e verificati, 2 già risolti e verificati, 6 da collaudare su dispositivi o servizi veri. Nessuno bloccato, nessuno non riprodotto.

### I sei da collaudare

In tutti il codice c'è e le prove automatiche passano. Manca quello che il Mac non può dare: **esito attuale, non provato**.

| ID | Prova che manca | Come farla | Dove |
| --- | --- | --- | --- |
| F04 · pronto senza rete | Pannello e titoli su iPhone e Android, anche col telefono pieno | parte 4, righe 2, 3 e 4 | `salvataggi.js:136`, `copie.ts:99` |
| R02 · primo riavvio senza rete | App **installata**, telefono riavviato, modalità aereo | parte 4, righe 3 e 5 | `client/src/main.ts:652`, `client/public/sw.js:20` |
| R06 · notifiche | Una notifica vera a schermo bloccato, e nessuna dopo l'uscita | parte 4, riga 6 | `scollega.ts:5`, `server:notifiche.ts:16` |
| R12 · batteria e dati | Mezz'ora di uso misurata | parte 4, «con tutti e due» | `client/src/main.ts:630` |
| R16 · account eliminato | Un account di prova su un Firebase di prova | serve un progetto Firebase separato | `server:routes/me.ts:129` |
| E-02 · tema scuro | Una persona che legga un biglietto al buio e al sole | parte 4, «con tutti e due» | `kippu.css:9` |

Il numero è rimasto sei, ma F04, R02 e R03 ora hanno prove più forti: riavvio completo di Chrome, byte confrontati, passaggio dalla versione di prima. Non bastano a chiuderli.

### Dopo la revisione dello ZIP

Una revisione esterna ha trovato altri dodici problemi (Q01–Q12), tutti riprodotti e corretti: [correzioni-mirate.md](correzioni-mirate.md). Tredici rilievi qui sopra erano segnati a posto troppo presto, o sono stati completati. Lo stato della tabella vale **con** queste correzioni.

| ID | Che cosa mancava | Prova nuova |
| --- | --- | --- |
| F04 | Riaperto da Q03 e Q08: ora si controllano anche app, profilo, elenco e mappa | «Q03…» (7), «Q08…» (4) |
| F05 | Riaperto da Q01: togliere e cambiare lo stesso campo | `unione.test.ts`, «Q01…» |
| R01 | Riaperto da Q04: risposte in ritardo dopo l'uscita | «Q04…» (8) |
| R02 | Riaperto da Q03: manca un pezzo dell'app, e si dice | «Q03…» (7) |
| R03 | Riaperto da Q08 e Q03: anche profilo ed elenco | «telefono pieno per il profilo e per l'elenco» |
| R05 | Riaperto da Q02: riprovare solo l'apertura | `creazione.test.ts`, «Q02…» (4) |
| R06 | Riaperto da Q09: «disattivate» solo con una conferma | «Q09…» (2) |
| R07 | Completato da Q06: neanche tornando indietro | `prova:transizione` |
| R08 | Completato da Q08 | «Q08…» (4) |
| UI-08 | Riaperto da Q11: 320 px al 200% prima **non era provato**; le cinque voci non crescono | `grafica.spec.ts` |
| UI-11 | Riaperto da Q11: si accettavano 41,5 e 43 px | `grafica.spec.ts`, 320 comandi |
| UI-13 | Riaperto da Q11: il test passava anche senza gesti | «con meno movimento…», 350 px osservati |
| E-02 | Completato da Q11: anche il biglietto della Home | contrasti, foto |

Gli altri 34 non cambiano. I sei DC restano aperti.

## 2. Problemi trovati lungo la strada

- Due richieste identiche nello stesso istante creavano **due viaggi**. Corretto e provato.
- Una pagina d'errore dell'hosting al posto dei dati **cancellava le copie offline**. Corretto e provato.
- Un cambio valuta mancante contava **1 a 1**. Ora la spesa resta fuori dai totali e la pagina lo dice.
- Con il testo al 200% alcuni pulsanti uscivano dallo schermo. Corretto.
- Otto difetti trovati nella verifica finale, tra cui la perdita delle copie offline di chi aggiorna: sono in [verifica-finale.md, parte 1](verifica-finale.md).
- Le schermate della guida non partivano più senza la configurazione privata. Ora usano valori finti.

**Comportamenti cambiati di proposito**, con prove e guida aggiornate: testi di errore e di stato, Annulla da 5 a 8 secondi, acquisti in tutti i piani, inviti di 30 giorni, notifiche senza dettagli, mappa non più scaricata da sola.

## 3. Comandi e risultati

| Dove | Comando | Prima | Alla fine |
| --- | --- | --- | --- |
| client | `npx eslint .` | pulito | pulito |
| client | `npx tsc -b --force` | pulito | pulito |
| client | `npm test` | 21 su 21 | 50 su 50 |
| client | `npx playwright test` | 47 su 47 | 149 su 149 (90 app, 13 versione finale, 46 con il server vero) |
| client | `npm run test:ordinaria`, `npm run test:passaggio` | — | 2 su 2, 3 su 3 |
| server | `npm run controlla` | pulito | pulito |
| server | `npm run lint` | — | 0 errori, 35 avvisi sul tipo `any` |
| server | `npm test` | 55 su 55 | 57 su 57 |
| server | `npm run test:db` | 38 su 38 | 72 su 72 |
| server | `npm run prova:transizione` | — | 106 verifiche, tutto a posto |
| server | `npm run test:postgres` | — | **non eseguito**: manca un PostgreSQL completo |

Nessuna saltata. Ogni differenza nei conteggi è spiegata in [correzioni-mirate.md, parte 2](correzioni-mirate.md).

**Non eseguiti**: `npm audit` (manda fuori l'elenco delle dipendenze) e i controlli su GitHub. La build ordinaria è stata fatta con valori inventati, non con la configurazione del sito.

**Copia e ripristino**: copia, svuota, ripristina danno lo stesso contenuto, file compresi. L'aggiornamento del database si può rifare, non perde righe, e l'app di prima continua a scrivere (`copia.dbtest.ts`, `aggiornamento.dbtest.ts`).

## 4. I sette scenari

| Scenario | Azioni | Obiettivo | Esito |
| --- | ---: | ---: | --- |
| A. Dal link d'invito al viaggio, account nuovo | 6 | 6 | superato |
| B. Nara in giornata, poi spostata | 9 | 9 | superato |
| B. Una visita a un altro giorno | 3 | 6 | superato |
| C. In stazione: prossimo treno, indicazioni, titolo | 0, 1, 1 | — | superato a 360 e 390 px |
| D. Titolo senza rete dalla Home | 1 | 3 | superato nella versione finale su Chrome |
| E. Cambio di programma, una visita | 3 | 5 | superato |
| E. Treno saltato e due visite spostate | 5 | meno di 15 | superato |
| F. Due persone insieme | — | niente perso | superato con due browser e il server vero su database in memoria; non con due telefoni |
| G. Telefono perso e sostituito | — | si sa che cosa manca | superato con la sincronizzazione in Node, senza browser |

Sono percorsi automatici: dicono quante azioni servono, non se una persona le trova da sola.

## 5. Prestazioni

Il confronto valido, con gli scorrimenti, è in [correzioni-mirate.md, parte 4](correzioni-mirate.md): veloce come prima. Il confronto con la versione sul sito è in [verifica-finale.md, parte 5](verifica-finale.md). Il peggioramento del Programma segnalato prima è stato spiegato e tolto.

Dalle misure precedenti (`prestazioni/prima-*.json`, `dopo-*.json`), non rifatte:

| Misura | Viaggio normale, prima | dopo | Viaggio grande, prima | dopo |
| --- | ---: | ---: | ---: | ---: |
| Apertura, ms | 115 / 123 | 100 / 108 | 100 / 103 | 101 / 120 |
| KB all'apertura | 758 | 782 | 1010 | 1034 |
| KB dopo 4,5 secondi | 1537 | 915 | 1789 | 1168 |

L'apertura pesa 24 KB in più. In cambio la mappa non si scarica più da sola: 622 KB in meno.

## 6. Galleria

28 foto prima e 28 dopo: sette sezioni a 390 e 1440 px, tema chiaro e scuro, stesso viaggio inventato e stesso orologio. Tolte il 28 dicembre 2026, restano nella storia di Git (commit `8c0b607`, `doc/qualita/prima` e `dopo`).

**Dettagli estetici secondari**, non corretti: raggi da 7 a 17 px scritti a mano nei componenti speciali; la cartina resta chiara nel tema scuro.

## 7. Revisione critica con la griglia della sezione 14

La revisione è di **chi ha scritto il codice**: non vale come revisione indipendente, e i criteri che la chiedono sono NV.
2 = prova completa · 1 = parziale · NV = manca la prova. Nessun criterio ha 0. Tutte le prove citate sono **automatiche, sul Mac**; prove fisiche: nessuna.

| Area | # | Criterio | Punti | Prova, e che cosa manca |
| --- | ---: | --- | ---: | --- |
| Estetica | 1 | Colori, caratteri, spazi e bordi coerenti | 2 | foto prima e dopo di 7 sezioni, 2 misure, 2 temi; `misure.spec.ts` |
|  | 2 | Gerarchia di prossimo impegno, titolo e Valigia | 2 | scenario C, E-01, foto a 320, 390 e 1440 px |
|  | 3 | Chiaro, scuro, automatico, anche al sole e al buio | 1 | contrasti calcolati nei due temi. Manca la lettura vera (E-02) |
|  | 4 | Niente testo tagliato o sovrapposto | 2 | dieci misure, 320 px al 200%, finestre aperte |
|  | 5 | Una persona guarda le schermate nell'uso | NV | serve una persona |
| UX | 1 | Primo accesso comprensibile da solo | 1 | scenario A, «chi non ha un invito lo sa prima». Mai provato da una persona nuova |
|  | 2 | Prossimo evento e titolo entro gli obiettivi | 2 | scenari C e D |
|  | 3 | Errori, conferme, annullamento e ripresa | 2 | «gli errori dicono quale campo…», «modulo toccato…», «eliminato e poi riaperta…», conflitto rinviato |
|  | 4 | Tastiera, una mano, voce, movimento ridotto | 1 | 44 px, focus, stati detti ai lettori. VoiceOver e TalkBack mai ascoltati |
|  | 5 | Sette scenari e osservazioni di persone | 1 | sette percorsi automatici. Nessuna osservazione umana |
| Funzionalità | 1 | Nessuna funzione persa, ogni promessa tracciata | 1 | 90 prove dell'interfaccia. Le promesse della guida non sono tracciate una per una |
|  | 2 | Date, fusi, mezzi e notti coerenti | 2 | `tempo.test.ts` (13), «07:50, 08:05…», «ogni notte per sé» |
|  | 3 | Spostamenti, piani, idee e file restano collegati | 2 | «una tappa si sposta…», `piani.test.ts`, file dopo eliminazione e «Annulla» |
|  | 4 | Conti, valigia, scadenze, meteo | 2 | `conti.test.ts`, `spese.dbtest.ts`, F11, F12 |
|  | 5 | Importazione, notifiche, PDF, calendario | 1 | formati provati in locale. Gemini, notifiche e calendari veri no |
| Prestazioni | 1 | Misure prima e dopo ripetibili, build confrontabili | 2 | `confronto.ts`: due build, 20 ripetizioni a turno, due viaggi |
|  | 2 | Core Web Vitals sul campo | NV | servono visite vere |
|  | 3 | Gesti e scorrimento fluidi | 1 | scorrimenti veri con dito sintetico, processore rallentato 4 volte. Non su un telefono |
|  | 4 | Caricamento differito, dati, thread principale | 1 | KB misurati, blocchi contati, causa del rallentamento dimostrata. Mancano tracce lunghe |
|  | 5 | Memoria e batteria nel tempo | 1 | memoria stabile dopo 20 giri. Batteria mai misurata |
| Sicurezza e privacy | 1 | Accesso e ruoli su ogni percorso | 2 | `viaggio.dbtest.ts`, `richiesta.dbtest.ts`, permessi dopo il ripristino |
|  | 2 | File, copie, uscita, cambio utente | 2 | «stesso telefono…», due schede, risposta in ritardo, revoca ad app aperta e chiusa |
|  | 3 | Revoca, notifiche, recupero e cancellazione dopo un guasto | 1 | provati con guasti simulati. Firebase vero mai chiamato (R06, R16) |
|  | 4 | Validazione, protezioni, dipendenze, limiti | 1 | input e limiti provati. Avvisi sulle dipendenze **aperti** |
|  | 5 | Revisione indipendente e configurazioni | NV | serve un'altra persona e la configurazione del sito |
| Affidabilità offline | 1 | Riavvio a freddo su tutti e due i telefoni | NV | provato solo su Chrome per Mac, spento e riacceso |
|  | 2 | I documenti pronti si aprono davvero | 2 | byte confrontati, file mancante detto prima, file sostituito, telefono pieno |
|  | 3 | Modifiche salve dopo chiusura, spazio finito, attese e aggiornamento | 2 | `vero.spec.ts`, `passaggio.vero.ts`, `sincro.test.ts` |
|  | 4 | Concorrenza, doppioni, annullamento, accordo fra dispositivi | 2 | due browser e il database confrontati; `richiesta.dbtest.ts` |
|  | 5 | Profili separati, revoca, recupero dalla copia | 1 | ripristino in un secondo database in memoria. Non su un Postgres completo |

| Area | Implementazione | Punti dimostrati | Ancora verificabili | Prova fisica | Revisione indipendente |
| --- | --- | ---: | ---: | --- | --- |
| Estetica | completa | 7 | 3 | nessuna | nessuna |
| UX | completa | 7 | 3 | nessuna | nessuna |
| Funzionalità | completa | 8 | 2 | nessuna | nessuna |
| Prestazioni | completa | 5 | 5 | nessuna | nessuna |
| Sicurezza e privacy | completa | 6 | 4 | nessuna | nessuna |
| Affidabilità offline | completa | 7 | 3 | nessuna | nessuna |

I punti dimostrati **non sono un voto**: dicono quanto è provato oggi. Nessuna area può avere 10.

**Condizioni che impediscono il massimo**: nessuna perdita di dati, accesso indebito, falso «pronto» o build fallita nota. Restano aperti i sei DC e tutti gli NV.

## 8. Rischi residui

- Il sito va aggiornato **prima nel database, poi nel codice**. Al contrario risponde «Kippu si sta aggiornando» e non salva; le modifiche restano nel telefono.
- La versione di prima **non va ripubblicata così com'è**: fa entrare dai link scaduti e perde le modifiche non inviate. C'è un ritorno compatibile ([collaudo-e-rilascio.md, parte 3](collaudo-e-rilascio.md)).
- Il telefono può cancellare le copie offline se manca spazio: il pannello lo mostra, ma non può impedirlo.
- Le modifiche mai arrivate al gruppo si perdono con il telefono.
- Chi ha il link d'invito può entrare finché vale.
- Le scorciatoie volute sono segnate nel codice con `shortcut:`.
