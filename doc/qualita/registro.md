# Registro della revisione di qualità

23 dicembre 2026 · base: commit `a8f06fb` (ramo `main`) più le modifiche locali non ancora salvate in un commit.
Specifica: `Kippu-Prompt-Claude-Opus-5.6.md`. Collaudo sui telefoni e rilascio: [collaudo-e-rilascio.md](collaudo-e-rilascio.md).

**Ambiente**: macOS (Darwin 25.6.0), Node 26.8.2, Chrome di sistema guidato da Playwright. I controlli su GitHub usano Node 24 e non sono ancora girati su queste modifiche.
**Che cosa è finto**: tutte le prove usano dati inventati. Le prove nel browser hanno un server finto; quelle `dbtest` usano il server vero su un Postgres in memoria (PGlite). Firebase, Gemini, notifiche, Neon e Vercel veri non sono mai stati chiamati. `server/.env` non è stato aperto.

## 1. I 47 rilievi

Stati: **CV** corretto e verificato · **GR** già risolto e verificato · **DC** implementato da collaudare (manca una prova che il Mac non può dare).
Dove non c'è cartella: `kippu.js`, `valigia.js`, `salvataggi.js`, `guida.js`, `kippu.css` sono in `client/src/kippu/`; `*.ts` in `client/src/lib/`; `server:` è `server/src/`.

| ID | Com'era | Che cosa è cambiato | Dove | Prova | Stato e limite |
| --- | --- | --- | --- | --- | --- |
| F01 | Il fuso guardava solo i voli, anche in sospeso; senza voli valeva Roma | Una funzione sola sceglie il posto da tappe e trasporti confermati; si può correggere a mano | `tempo.ts:67`, `kippu.js:50` | `tempo.test.ts` (13), «allo scoccare del minuto la Home cambia» | CV |
| F02 | «Indicazioni» apriva sempre una ricerca, e per un treno mostrava l'arrivo | Percorso se il posto è preciso, «Cerca…» se è una città; prima di partire porta alla partenza | `kippu.js:699`, `:713` | «un posto preciso apre un percorso…», «prima di partire le indicazioni…», scenario C | CV |
| F03 | Il prossimo impegno guardava solo l'ora di oggi, separato dai biglietti | Una cronologia unica: adesso, dopo, e domani col giorno scritto | `kippu.js:757`, `:772`, `:786`, `tempo.ts:89` | «07:50, 08:05, 08:20…», «il treno partito resta in cima…» | CV |
| F04 | Lo stato offline c'era solo nel dettaglio, senza controllo del contenuto | Pannello di preparazione, stato file per file, segno verde solo dopo la rilettura, titolo dalla Home con un tocco | `salvataggi.js:109`, `copie.ts:35` | «due file su tre…», «non ha spazio…», «dopo una sola visita…» | DC: manca iPhone e Android |
| F05 | L'unione c'era, ma due modifiche nello stesso istante potevano coprirsi | Lettura e scrittura nella stessa transazione; «Decidi dopo» | `server:unione.ts:54`, `salvataggi.js:16`, `sincro.ts:318` | `richiesta.dbtest` «Museo…», «nello stesso istante»; scenario F | CV |
| F06 | Un biglietto comprato mentre guardi un piano restava solo in quel piano | Di base vale per tutti; si può scegliere uno solo | `kippu.js:560`, `piani.ts` | «comprato in un piano…», `piani.test.ts` | CV |
| F07 | Si scopriva di aver bisogno di un invito solo dopo aver compilato tutto | Lo dicono accesso, I miei viaggi e modulo; dall'invito si torna all'invito | `client/src/accesso.ts:27`, `kippu.js:362` | «chi non ha un invito lo sa prima», scenario A | CV |
| F08 | Spostando una tappa non si vedeva che cosa restava fuori | «Sposta con la sua durata», «In giornata», elenco delle conseguenze | `kippu.js:2056`, `:2089`, `server:routes/trips.ts:154` | «una tappa si sposta…», «accorciare il viaggio…», scenario B | CV |
| F09 | I file dei biglietti risultavano privati e mancavano da «Gruppo» | Visibilità e collegamento separati; i nomi di chi vedrà il file prima di condividerlo | `kippu.js:1883` | «Documenti: i filtri…», `richiesta.dbtest` «Ada vede 3 file, Bea 2» | CV |
| F10 | Due hotel nella stessa tappa facevano comparire «senza hotel» | Conto notte per notte | `tempo.ts:105`, `kippu.js:80` | «Kyoto dal 6 al 9: ogni notte per sé» | CV |
| F11 | Le spunte del ritorno usavano il nome: due «Torcia» o tre nomi giapponesi si confondevano | Ogni voce ha la sua chiave; vecchie spunte spostate solo se non c'è dubbio | `valigia.js:132` | «al ritorno una spunta cambia un solo oggetto…» | CV |
| F12 | Previsioni e anno scorso sommati insieme | Separati, con la fonte per ogni città | `valigia.js:57` | «previsioni e anno scorso restano separati» | CV |
| F13 | Chiudendo l'app durante Annulla l'eliminazione partiva subito | Scadenza conservata: si può annullare anche riaprendo | `sincro.ts:136` | «eliminato e poi riaperta l'app…», `sincro.test.ts` | CV |
| F14 | Un errore 500 faceva perdere la bozza | Guasti temporanei riprovati con attese crescenti; una riga guasta non ferma le altre | `sincro.ts:45` | «un guasto su una riga (500)…», «modifica rifiutata resta da parte» | CV |
| F15 | «31 febbraio» diventava una data | Resta testo e viene segnalato | `valigia.js:151` | «le date impossibili restano testo» | CV |
| R01 | Una scatola di copie uguale per tutti gli account | Una scatola per persona, vuotata all'uscita e al cambio di account | `copie.ts:13`, `client/public/sw.js:31` | «stesso telefono, un'altra persona…», «sessione chiusa…» | CV |
| R02 | Il precaricamento c'era, senza prova | Dimostrato anche con biglietti mai aperti | `client/src/main.ts:484` | «dopo una sola visita si apre senza rete» | DC: manca l'app installata su telefono |
| R03 | Se la copia non si scriveva, si perdeva anche la risposta buona | La risposta vale comunque | `client/public/sw.js` (`primaLaRete`) | «il file arriva ma il telefono non ha spazio» | CV |
| R04 | Il database già teneva i file eliminando il biglietto | Staccati nella stessa transazione | `server:routes/booking.ts` | «eliminato il biglietto, i suoi file restano…» | CV |
| R05 | Il codice anti-doppioni non guardava il contenuto e, senza tabella, lasciava passare | Codice, contenuto e scrittura in una transazione; senza tabella non salva | `server:richieste.ts:19`, `server:viaggio.ts:74` | «mandata due volte (anche insieme)…», «lo stesso viaggio creato due volte…» | CV |
| R06 | Uscendo, il telefono continuava a ricevere notifiche coi dettagli | L'uscita scollega quel telefono; di base niente dettagli | `scollega.ts:4`, `salvataggi.js:85`, `server:notifiche.ts` | «uscendo si scollega solo quel telefono…» | DC: manca una notifica vera |
| R07 | Inviti senza scadenza; chi usciva da solo teneva il link buono | 30 giorni; il link cambia a ogni uscita; ingresso in transazione | `server:routes/inviti.ts:48`, `server:routes/members.ts:43` | «l'invito scade…», «chi esce da solo…», «entrare mentre il link…» | CV |
| R08 | Un aggiornamento degli altri poteva coprire le modifiche in attesa | Le modifiche in attesa si riportano sul viaggio aggiornato | `sincro.ts:431` | «le modifiche in attesa si riportano…», scenario F | CV |
| R09 | Limiti unici da 15 e 90 secondi | 10 s per leggere, 15 per scrivere, 45 per i file, 65 per Gemini | `api.ts:13` | «una richiesta bloccata si interrompe…» | CV |
| R10 | Qualche data impossibile arrivava al database | Respinta con il motivo | `server:testo.ts:9` | «date, importi e persone impossibili: 400…» | CV |
| R11 | Due file insieme potevano superare i 50 MB; il tipo era quello dichiarato | Blocco del viaggio durante il conto; tipo letto dai byte | `server:routes/allegati.ts:27`, `:42` | «due file insieme con spazio per uno», «conta il contenuto…» | CV |
| R12 | Mappa scaricata da sola dopo 3 secondi | Solo quando serve; controlli una volta al minuto per i viaggi finiti | `client/src/main.ts:465` | «la mappa si avvia solo quando serve», misure sotto | DC: manca la batteria |
| R13 | La versione nuova subentrava a metà lavoro; i pezzi vecchi restavano | Aspetta la riapertura; restano due versioni | `client/public/sw.js`, `client/src/main.ts:500` | «esce una versione nuova mentre scrivi…» | CV. Riaprendo nell'istante del salvataggio il cambio slitta alla volta dopo |
| R14 | Doppio ramo `idea` già tolto, controlli già estesi all'interfaccia | Aggiunto il controllo del server su GitHub | `client/eslint.config.js`, `.github/workflows/controlli.yml` | `npm run lint`: 0 errori; «Salva, nella guida di una città…» | GR |
| R15 | Tipi del server già puliti | Provate anche risposte malformate di Gemini | `server:leggi.ts` | `npm run controlla`, `leggi.test.ts` | GR |
| R16 | Se Google non rispondeva, l'account restava eliminato a metà | L'eliminazione è segnata e si completa dopo | `server:routes/me.ts:127` | «account: se Google non risponde…» | DC: Firebase vero mai chiamato |
| UI-01 | Il Programma si apriva sempre sul mese | Ricorda vista, giorno e punto; in viaggio, sul telefono, settimana | `kippu.js:120`, `:217` | «nel Programma la prima cosa di oggi…», «il Programma: calendario…» | CV |
| UI-02 | Il timbro faceva aspettare 850 ms prima di salvare | Salva subito, il timbro va in parallelo; due tocchi fanno una cosa sola | `kippu.js:1979` | «due tocchi su Salva…» | CV |
| UI-03 | Rossi vicini e diversi, contrasto incerto | Colore d'azione unico, chiaro e scuro | `kippu.css:5`, `:9` | `misure.spec.ts` (contrasti) | CV |
| UI-04 | «Manca un dato: lo vedi in rosso» | Un messaggio sotto ogni campo, cursore sul primo | `kippu.js:1993` | «gli errori dicono quale campo…» | CV |
| UI-05 | Contorno del focus chiaro e a volte assente | Un contorno unico, visibile su ogni sfondo | `kippu.css:15` | «gli errori dicono…», contrasti | CV |
| UI-06 | Lo stato attivo si vedeva solo dal colore | Detto anche ai lettori di schermo | `kippu.js:1255` | «filtri, viste e tema: lo stato attivo è detto…» | CV. La voce di VoiceOver resta da ascoltare |
| UI-07 | La striscia offline copriva la barra | Occupa il suo posto | `kippu.css:1216` | «la striscia senza rete occupa il suo posto» (3 misure) | CV |
| UI-08 | Etichette della barra tagliate col testo grande | Crescono e restano intere | `kippu.css` (`.tabs`) | matrice, 320 px al 200% | CV |
| UI-09 | Un tocco fuori chiudeva il modulo e perdeva tutto | Chiede se continuare o scartare, solo se hai scritto | `kippu.js:90` | «un modulo toccato non si chiude da solo» | CV |
| UI-10 | «Prenotato?» non si capiva | «Prenotato» o «Da prenotare», sempre leggibile | `kippu.js:458` | «comprato in un piano…» | CV |
| UI-11 | Comandi piccoli sulla mappa e nella Home | Almeno 44 px da toccare | `kippu.css:1776` | «ogni comando in vista ha almeno 44 px», su 7 pagine | CV |
| UI-12 | «Annulla» spariva al messaggio dopo | Uno per ogni eliminazione, 8 secondi | `salvataggi.js:54` | «due biglietti eliminati…» | CV |
| UI-13 | Scorrimenti animati anche con «riduci movimento» | Immediati | `kippu.js:2932`, `kippu.css:53` | «con meno movimento le frecce…» | CV |
| E-01 | Nella Valigia la cartolina occupava 264 px | 176 px: conteggio e liste salgono | `kippu.css:1430` | foto prima e dopo, 320, 390 e 1440 px | CV |
| E-02 | Biglietti quasi bianchi nel tema scuro | Carta meno abbagliante, contrasto conservato | `kippu.css:9` | contrasti in tema scuro, foto | DC: manca la lettura al buio |
| E-03 | Raggio definito tre volte (19, 16, 15) e rossi ripetuti | Un valore solo per carte e colori | `kippu.css:5` | foto prima e dopo | CV per le carte. Restano raggi scritti a mano nei componenti speciali |

**Totale**: 39 corretti e verificati, 2 già risolti e verificati, 6 da collaudare su dispositivi o servizi veri. Nessuno bloccato, nessuno non riprodotto.

## 2. Problemi trovati lungo la strada

- Due richieste identiche nello stesso istante creavano **due viaggi**. Corretto e provato.
- Una pagina d'errore dell'hosting al posto dei dati **cancellava le copie offline**. Corretto e provato.
- Un cambio valuta mancante contava **1 a 1**. Ora la spesa resta fuori dai totali e la pagina lo dice.
- Con il testo al 200% alcuni pulsanti uscivano dallo schermo. Corretto.
- Le schermate della guida non partivano più senza la configurazione privata. Ora usano valori finti.

**Comportamenti cambiati di proposito**, con prove e guida aggiornate: testi di errore e di stato, Annulla da 5 a 8 secondi, acquisti in tutti i piani, inviti di 30 giorni, notifiche senza dettagli, mappa non più scaricata da sola.

## 3. Comandi e risultati

| Dove | Comando | Prima | Alla fine |
| --- | --- | --- | --- |
| client | `npx eslint .` | pulito | pulito |
| client | `npx tsc -b --force` | pulito | pulito |
| client | `npm test` | 21 su 21 | 47 su 47 |
| client | `npx playwright test` | 47 su 47 | 95 su 95 (82 app, 13 versione finale) |
| server | `npm run controlla` | pulito | pulito |
| server | `npm run lint` | — | 0 errori, 32 avvisi sul tipo `any` |
| server | `npm test` | 55 su 55 | 55 su 55 |
| server | `npm run test:db` | 38 su 38 | 63 su 63 |

Nessuna prova saltata o fallita.

**Non eseguiti**: `npm run build` (legge la configurazione del sito; la versione finale è stata compilata con quella di prova), `npm audit` (manda fuori l'elenco delle dipendenze), i controlli su GitHub.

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
| F. Due persone insieme | — | niente perso | superato con due client e il server vero su database in memoria |
| G. Telefono perso e sostituito | — | si sa che cosa manca | superato nello stesso modo |

Sono percorsi automatici: dicono quante azioni servono, non se una persona le trova da sola.

## 5. Prestazioni

Versione compilata, Chrome sul Mac con processore rallentato 4 volte. Mediana / 95° percentile in millisecondi. I dati completi sono in `prestazioni/`. Misurate prima degli ultimi ritocchi allo stile e alla gestione delle pagine d'errore.

| Misura | Viaggio normale, prima | dopo | Viaggio grande, prima | dopo |
| --- | ---: | ---: | ---: | ---: |
| Apertura | 115 / 123 | 100 / 108 | 100 / 103 | 101 / 120 |
| KB all'apertura | 758 | 782 | 1010 | 1034 |
| KB dopo 4,5 secondi | 1537 | 915 | 1789 | 1168 |
| Home → Programma | 31 / 32 | 32 / 35 | 32 / 33 | **47 / 53** |
| Programma → Biglietti | 47 / 48 | 32 / 39 | 176 / 226 | 64 / 68 |
| Apre un biglietto | 32 | 31 / 34 | 63 / 72 | 31 / 43 |
| Filtro | 27 / 29 | 29 / 32 | 38 / 42 | 29 / 32 |
| Blocchi oltre 100 ms | 0 | 0 | 21 | 0 |

Il viaggio grande ha 90 giorni, 250 prenotazioni e 1000 attività. **Un peggioramento**: lì il Programma si apre un fotogramma più tardi. L'apertura pesa 24 KB in più. In cambio la mappa non si scarica più da sola: 622 KB in meno.

## 6. Galleria

`prima/` e `dopo/`: 28 foto ciascuna, sette sezioni a 390 e 1440 px, tema chiaro e scuro, stesso viaggio inventato e stesso orologio.

**Dettagli estetici secondari**, non corretti: raggi da 7 a 17 px scritti a mano nei componenti speciali; la cartina resta chiara nel tema scuro; a 320 px la barra in alto è stretta.

## 7. Revisione critica con la griglia della sezione 14

La revisione è stata fatta rileggendo tutte le modifiche alla fine, ma **da chi le ha scritte**: non vale come revisione indipendente di un'altra persona, e per questo i criteri che la chiedono sono NV.
2 = prova completa · 1 = parziale · NV = manca la prova. Nessun criterio ha 0.

| Area | 1 | 2 | 3 | 4 | 5 | Confermati | Ancora verificabili |
| --- | --- | --- | --- | --- | --- | ---: | ---: |
| Estetica | 2 | 2 | 1 | 2 | NV | 7 | 3 |
| UX | 1 | 2 | 2 | 1 | 1 | 7 | 3 |
| Funzionalità | 1 | 2 | 2 | 2 | 1 | 8 | 2 |
| Prestazioni | 2 | NV | 1 | 1 | 1 | 5 | 5 |
| Sicurezza e privacy | 2 | 2 | 1 | 1 | NV | 6 | 4 |
| Affidabilità offline | NV | 2 | 2 | 2 | 1 | 7 | 3 |

I punti confermati **non sono un voto finale**: dicono quanto è dimostrato oggi.

| Area | Stima di prima | Giudizio provvisorio | Che cosa manca per il massimo |
| --- | ---: | --- | --- |
| Estetica | 8 | Più coerente, stessa identità | Lettura al sole e al buio; una persona che guardi le schermate |
| UX | 7 | Errori, chiusure e recupero affidabili | Persone che provino i sette scenari senza aiuto; VoiceOver e TalkBack |
| Funzionalità | 8 | Date, piani, conti e file coerenti | Calendario in Apple e Google, notifiche e Gemini veri; ogni promessa della guida riscontrata una per una |
| Prestazioni | 6 | Molto meglio nei viaggi grandi, meno dati | Misure sul campo, telefoni veri, batteria, tracce lunghe |
| Sicurezza | 6 | Accessi, inviti e file ben provati in locale | Revisione di un'altra persona, controllo delle dipendenze, configurazioni di Firebase e Vercel |
| Offline | 5 | Il salto più grande | Riavvio a freddo su iPhone e Android; ripristino su un vero Postgres |

Le stime di prima e i punti di oggi usano metodi diversi: non si sottraggono.

**Condizioni che impediscono il massimo**: nessuna perdita di dati, accesso indebito, falso «pronto» o build fallita nota. Resta aperto tutto ciò che è segnato DC o NV.

## 8. Rischi residui

- Il sito va aggiornato **prima nel database, poi nel codice**. Al contrario risponde «Kippu si sta aggiornando» e non salva.
- Il telefono può cancellare le copie offline se manca spazio: il pannello lo mostra, ma non può impedirlo.
- Le modifiche mai arrivate al gruppo si perdono con il telefono.
- Chi ha il link d'invito può entrare finché vale.
- Le scorciatoie volute sono segnate nel codice con `shortcut:`.
