# Correzioni mirate dopo la revisione dello ZIP

> **Aggiornamento, 23 dicembre 2026, sera.** I lavori successivi (aggiornamento dell'app, creazione dei viaggi, testo grande, titoli senza rete, privacy) sono in [piano-maestro.md](piano-maestro.md). Dove i due documenti non concordano vale quello.

23 dicembre 2026 · ramo locale `quality/kippu-correzioni-mirate`, mai pubblicato · partenza `dbdd7f5` (la versione dello ZIP precedente).
**Codice provato: `cf7f21e`.** I commit successivi toccano solo la documentazione.

Specifica: `Kippu-Claude-Correzioni-Mirate.md`, punti Q01–Q12. Per ognuno: prima la prova che fallisce sul codice vecchio, poi la correzione, poi la stessa prova che passa.

**Come si legge.** «Prima» è quello che si è visto eseguendo le prove nuove sul codice di `dbdd7f5`. Le prove sono automatiche, su questo Mac, con dati inventati e rete esterna chiusa. Nessun telefono, nessun sito, nessun database vero.

## 1. I dodici punti

Tutti e dodici sono stati **riprodotti**. Nessuno è «non riprodotto».

| ID | Prima, sul codice vecchio | Dopo | Dove | Prova | Rischio residuo |
| --- | --- | --- | --- | --- | --- |
| **Q01** Togliere e cambiare lo stesso campo | Se il primo toglieva l'ora, il secondo la riscriveva senza domande. 5 prove fallite. In più, eliminare una prenotazione molto vecchia faceva una domanda inventata | È un conflitto in tutti e due gli ordini; una cancellazione altrui non passa per tua; le righe vecchie non fanno domande | `server/src/unione.ts:43`, `:54`, `server/src/testo.ts:11`, `client/src/lib/sincro.ts`, `client/src/kippu/salvataggi.js:8` | `unione.test.ts`, `unione.dbtest.ts`, `sincro.test.ts`, «Q01: Ada toglie l'ora…» | Due richieste davvero contemporanee: prova scritta per PostgreSQL completo, **mai eseguita** |
| **Q02** Viaggio creato ma non aperto | Riprovando nascevano 2 viaggi con 2 codici | Si riprova solo l'apertura, anche dopo aver chiuso l'app; se la risposta era persa si riprende la stessa operazione | `client/src/lib/creazione.ts`, `client/src/main.ts:321`, `:383` | `creazione.test.ts` (2), «Q02…» (4) | Se il telefono cancella i dati dell'app, il ricordo della creazione si perde. Il viaggio resta nell'elenco |
| **Q03** «Pronto senza rete» | Diceva «disponibili» con profilo, elenco o un pezzo dell'app mancanti. 7 prove fallite | Rilegge app, profilo, elenco, viaggio, titoli e mappa, ognuno col suo stato; aspetta la fine della scrittura | `client/src/lib/pronto.ts:49`, `:63`, `client/public/sw.js:99`, `client/src/kippu/salvataggi.js:141` | «Q03…» (7) | Vale al momento del controllo: iOS può cancellare le copie dopo |
| **Q04** Copie dopo un'uscita o una revoca | Una risposta in ritardo riportava file e dati già cancellati; le bozze di altre schede restavano. 8 prove fallite | Una pulizia sola, in fila con le scritture: chi arriva tardi trova un segno cambiato e non scrive | `client/src/lib/copie.ts:18`, `:25`, `:49`, `client/public/sw.js:71`, `client/src/main.ts:240` | «Q04…» (8) | Senza rete il telefono non può sapere di una revoca: pulisce al primo contatto |
| **Q05** Uscire perdendo modifiche | «Esci da tutti i dispositivi» non diceva quante modifiche andavano perse. 3 prove fallite | Conta quelle di tutte le schede, offre «Sincronizza prima» o annullare; se la revoca fallisce non tocca niente | `client/src/kippu/salvataggi.js:96`, `:102`, `client/src/lib/sospesi.ts:60`, `client/src/main.ts:491` | «Q05…» (3), `account.dbtest.ts` | Una modifica che un'altra scheda non è riuscita a scrivere sul telefono (memoria piena) non si può contare |
| **Q06** Tornare alla versione precedente | La versione di prima faceva entrare da un link scaduto (200, membro e ammesso) **e cancellava dal telefono le modifiche non inviate** scritte con la nuova | Il ritorno alla versione com'era è **non ammesso**. C'è un ritorno compatibile, provato; `INVITI_FERMI` ferma solo gli inviti | `server/strumenti/ritorno.patch`, `server/strumenti/transizione.mts`, `server/src/routes/inviti.ts:61`, [guida, parte 3](collaudo-e-rilascio.md) | `prova:transizione` (106), `test:passaggio` (3) | Con il ritorno compatibile tornano gli altri difetti vecchi: va usato per ore, non per restarci |
| **Q07** Risposte che non sono di Kippu | Un 404 dell'albergo o dell'hosting bloccava il viaggio; una revoca vera ma tardiva non faceva uscire. 2 prove fallite | Il server firma ogni risposta; senza firma è un guasto e le copie restano. Solo `fuori` toglie un viaggio | `server/src/crea.ts:28`, `server/src/viaggio.ts:55`, `client/src/lib/api.ts:61`, `client/public/sw.js` | «Q07…» (2) | L'app nuova contro il server vecchio (senza firma) vede guasti: prima il server, poi l'app, e si pubblicano insieme |
| **Q08** Salvato online, poi aereo | In aereo tornava «Osaka» invece di «Nara»; a telefono pieno nessun avviso. 4 prove fallite | La copia si aggiorna prima di buttare la modifica; se non ci sta, lo dice | `client/src/lib/pronto.ts:13`, `client/src/main.ts:157` | «Q08…» (4) | Se l'app muore nell'istante fra le due cose, la copia si aggiorna alla riapertura con la rete |
| **Q09** Notifiche «disattivate» | Lo diceva anche se server e telefono avevano fallito; con il server muto non si usciva. 2 prove fallite | Lo dice solo con una conferma; altrimenti spiega che è incerto e lascia riprovare. Si esce comunque | `client/src/lib/scollega.ts:25`, `client/src/accesso.ts:33` | «Q09…» (2) | Una notifica vera non è mai stata mandata |
| **Q10** Ripristino | Partiva anche su un database con utenti o altre tabelle, e accettava un archivio vuoto. 3 prove fallite | Controlla prima l'archivio e la destinazione; se c'è qualcosa di Kippu si rifiuta; se cade a metà non resta niente | `server/src/copia.ts:32` | «Q10…» (3) | Provato in memoria, non su Neon |
| **Q11** Controlli grafici | A 320 px e 200% uscivano dallo schermo o si tagliavano 35 cose; fino a 36 segnalazioni di comandi sotto i 44 px, che il vecchio controllo non dava; il test del movimento ridotto passava anche senza osservare niente | Tutto dentro lo schermo; 44 px pieni; un gesto osservato. Vedi la parte 3 | `client/src/kippu/kippu.css:1766` in poi, `client/e2e/grafica.spec.ts` | `grafica.spec.ts` (16) | Ingrandimenti di sistema di iPhone e Android, VoiceOver e TalkBack: **non provati** |
| **Q12** Fluidità | «54 ms» era il solo lavoro del tocco, non l'apertura; nessuno scorrimento era misurato fuori dal Programma | Nomi giusti, scorrimenti veri con dito sintetico, campioni salvati. Vedi la parte 4 | `client/strumenti/confronto.ts`, `client/strumenti/passaggio.mts`, `.github/workflows/controlli.yml` | parte 4: due viaggi, 20 ripetizioni a turno | Un dito vero su un telefono vero: **non provato**. I controlli su GitHub non sono mai girati |

**Trovati lungo la strada**, e corretti: Chrome teneva nella propria memoria un errore estraneo e lo ripeteva a guasto finito; un file mancante a cui l'hosting risponde con la pagina iniziale finiva fra i pezzi dell'app; un telefono già pieno all'avvio dava «manca la rete» invece di «spazio insufficiente».

## 2. Le prove, contate

Copie pulite da `git archive` di `cf7f21e` con un elenco di percorsi, ambiente svuotato, rete esterna chiusa, cartella vera e file privati illeggibili. macOS · Node 26.8.2 · Chrome di sistema · Playwright 1.66.1.

| Suite | Base | Ora | Differenza |
| --- | ---: | ---: | --- |
| client, `npm test` | 47 | **50** | +2 creazione di un viaggio, +1 cancellazione fatta da un altro |
| server, `npm test` | 55 | **57** | +3 unione, −1 sostituita: diceva che un campo vuoto non fa mai domande, ed era proprio il difetto Q01 |
| database in memoria, `npm run test:db` | 63 | **72** | +3 ripristino, +1 uscita ovunque, +4 togliere e cambiare nei due ordini, +1 prenotazioni vecchie |
| browser, `npm run test:browser` | 110 | **149** | vedi sotto |
| build ordinaria, `npm run test:ordinaria` | 2 | **2** | |
| passaggio di versione, `npm run test:passaggio` | 2 | **3** | +1 il ritorno compatibile e il rientro |
| transizione, `npm run prova:transizione` | 65 | **106** | +41: inviti in sette casi per ogni versione, ritorno, rientro |
| PostgreSQL completo, `npm run test:postgres` | — | **NV** | 4 prove scritte, mai eseguite: sul Mac non c'è un server PostgreSQL |

Browser: `app` 82 → 90 (+16 di `grafica.spec.ts`, −8 vecchie che sostituisce: 6 della matrice di misure, 1 dei 44 px, 1 del movimento ridotto) · `finale` 13 → 13 · `vero` 15 → 46 (+31 di `mirate.vero.spec.ts`).

**Errori** 0 · **saltate** 0 · **ripetute in automatico** 0 (Playwright non ha tentativi in più). **Avvisi**: 35 del lint del server, tutti sul tipo `any` (erano 32); nessuno dal client.
**Rilanciate a mano**: `finale` e `vero`, perché la porta era occupata da un mio programma di misura. Non erano partite: nessuna prova era fallita.

Tipi e lint di client e server: puliti. Non eseguiti: `npm audit` (manderebbe fuori l'elenco delle dipendenze), i controlli su GitHub.

## 3. Che cosa si vede e quanto si tocca (Q11)

**Tre ingrandimenti diversi.** *Testo*: cambia la dimensione di base, come fa Chrome. *Zoom*: lo schermo diventa più piccolo (1440 al 200% = 720 px, 1280 al 400% = 320 × 256). *Impostazioni di sistema del telefono*: non provate.

| Schermo | Testi guardati | Tagliati, coperti, sovrapposti o fuori |
| --- | ---: | ---: |
| 320×640 | 560 | 0 (erano 3) |
| **320×640, testo al 200%** | 552 | 0 (erano 35 segnalazioni) |
| 360×800 | 560 | 0 (era 1) |
| 390×844 | 562 | 0 |
| 390×844, testo al 200% | 565 | 0 (erano 12) |
| 768×1024 | 562 | 0 |
| 844×390, di lato | 568 | 0 |
| 1440×940 | 673 | 0 |
| 720×470 (zoom 200%) | 562 | 0 |
| 320×256 (zoom 400%) | 566 | 0 |

Ogni riga comprende sette pagine, otto finestre aperte, e il Programma con la striscia senza rete e un «Annulla» insieme. Nomi lunghi in italiano, tedesco e giapponese.

- **Escluso, e contato**: 12–20 testi per schermo che finiscono apposta con «…» (il testo intero è nella scheda); 13–23 dentro figure, timbri e mappa; quelli che in quel punto dello scorrimento passano sotto una barra fissa.
- **Tolleranze**: 2 px di lato, 3 px in altezza.
- **Un difetto che si vedeva anche col testo normale**: a 320 e 360 px «Escursione», nel modulo dell'attività, perdeva i bordi. Ora i sei tipi vanno su due righe.

**Quanto si tocca.** La richiesta di Kippu è 44×44 px. La soglia AA di WCAG 2.2 è 24×24.

| Schermo | Comandi misurati | Sotto i 44 | Eccezioni dichiarate | Sotto i 24 |
| --- | ---: | ---: | --- | ---: |
| 390×844 | 320 | 0 | 2 link dentro una frase (46×31), la maniglia della mappa (46×38) | 0 |
| 320×640 | 320 | 0 | le stesse, più 6 giorni del calendario del mese: sette colonne in 320 px danno 40×46 | 0 |
| 844×390 | 323 | 0 | i 2 link | 0 |

Si misura dal centro, a mezzi pixel, finché risponde proprio quel comando. Tolleranza: mezzo pixel, il passo della misura. Erano passati per buoni Cerca (38 px, 33 a 320), le frecce della mappa (31 px: la maniglia le copriva), i filtri delle Spese (38), «Vai alla partenza» (20). Non misurati: 141–144 comandi nascosti in quel momento. Col mouse, sul computer, alcuni restano a 39 px: sopra la soglia AA, sotto i 44.

**Tastiera**: 263 fermate con Tab su sette pagine, contorno sempre visibile e mai sotto una barra (mancava sul riquadro della mail). Con la tastiera del telefono aperta, ogni campo e «Salva» si raggiungono. **Movimento ridotto**: visto uno scorrimento di 350 px, istantaneo.

**L'etichetta della barra in basso e il limite 3,9vw: lasciati.** Al 200% le cinque parole non crescono: a 25 px non starebbero in 320. Non è stata dimostrata una barriera, perché l'ingrandimento con le dita funziona e l'etichetta non scende mai sotto i 12 px. Resta un limite dichiarato: chi ingrandisce solo il testo non ingrandisce quelle cinque parole.

**Tema scuro, stesso volo.** Il biglietto «In arrivo» della Home era quasi bianco (luminanza 0,98), quello nei Biglietti 0,79. Ora la Home usa la carta calda già presente nei treni: 0,77. Contrasto del testo principale 12,6:1, del secondario 6,1:1, del rosso 5,6:1. La lettura vera al buio resta da fare.

L'aspetto col testo normale è stato confrontato con 39 foto prima e dopo a 320, 390 e 1440 px. Cambia solo questo: i pulsanti Cerca, campanella e filtri hanno più spazio, il marchio a 320 px è un filo più piccolo. «Apri titolo» è al suo posto. Le foto in `dopo/` e nella guida sono di prima: la Home nel tema scuro mostra ancora la carta chiara.

## 4. Fluidità (Q12)

**Risultato: la versione nuova è veloce come quella dello ZIP precedente**, e in nessuno scorrimento misurato c'è un fotogramma oltre 50 ms o un salto visibile.

Le due build (`dbdd7f5` e `cf7f21e`) nello stesso Chrome, a turno: 4 giri di riscaldamento e 20 misurati, processore rallentato 4 volte, service worker spento per tutte e due. I numeri sono mediana / 95° percentile / massimo, in millisecondi. Con 20 ripetizioni il 95° percentile è quasi il massimo: va letto come tale.

**I nomi.** `calcolo` ora è `lavoroSincrono`: quanto dura il JavaScript del tocco. `primo` è `rispostaApprossimata`: due fotogrammi dopo il tocco, una stima di quando si vede qualcosa. `fine` è `tuttoFermo`. Il conto è lo stesso, quindi i file vecchi si confrontano ancora (`nomiStorici`). **54 ms non era l'apertura dei Biglietti**: era il solo lavoro sincrono. Fino a tutto fermo erano 356 ms allora, 364 in questa sessione.

**Viaggio grande** (90 giorni, 250 prenotazioni, 1000 attività)

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 20 / 23 / 24 | 19 / 23 / 24 | 45 / 49 / 50 | 47 / 52 / 53 | 328 / 342 / 344 | 328 / 338 / 352 |
| apre un'attività del giorno | 10 / 12 / 13 | 11 / 12 / 12 | 31 / 32 / 36 | 31 / 32 / 32 | 266 / 275 / 278 | 267 / 280 / 283 |
| cambia giorno | 20 / 22 / 22 | 20 / 23 / 29 | 47 / 48 / 49 | 47 / 48 / 48 | 256 / 261 / 262 | 251 / 257 / 270 |
| Mese → Settimana | 4 / 6 / 6 | 4 / 5 / 5 | 31 / 32 / 35 | 31 / 32 / 33 | 232 / 234 / 245 | 231 / 240 / 242 |
| settimana successiva | 17 / 19 / 19 | 17 / 19 / 20 | 47 / 48 / 48 | 47 / 48 / 48 | 249 / 255 / 259 | 248 / 260 / 260 |
| Agenda → Mappa | 14 / 17 / 17 | 14 / 17 / 18 | 46 / 51 / 53 | 48 / 55 / 68 | 314 / 315 / 316 | 313 / 315 / 315 |
| Mappa → Agenda | 22 / 25 / 25 | 23 / 27 / 27 | 47 / 48 / 50 | 47 / 49 / 51 | 339 / 355 / 356 | 338 / 354 / 356 |
| Programma → Biglietti | 48 / 54 / 59 | 49 / 56 / 59 | 79 / 85 / 97 | 80 / 84 / 99 | 365 / 375 / 376 | 364 / 374 / 375 |
| filtro nei Biglietti | 0 / 1 / 1 | 1 / 1 / 1 | 31 / 32 / 33 | 31 / 32 / 33 | 46 / 48 / 49 | 47 / 48 / 49 |
| Biglietti → Home | 26 / 28 / 29 | 27 / 30 / 30 | 47 / 49 / 49 | 48 / 50 / 63 | 338 / 340 / 342 | 337 / 339 / 340 |

Blocchi oltre 50 ms durante tutti i tocchi: 8 prima, 5 ora. Oltre 100 ms: nessuno. Tempo bloccato in tutto: 420 ms prima, 274 ora.

**Viaggio normale**

| Gesto | Lavoro sincrono, prima | ora | Risposta approssimata, prima | ora | Tutto fermo, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home → Programma | 11 / 14 / 15 | 11 / 13 / 14 | 30 / 44 / 46 | 31 / 43 / 44 | 315 / 326 / 328 | 315 / 338 / 341 |
| apre un'attività del giorno | 6 / 8 / 8 | 6 / 8 / 8 | 32 / 33 / 34 | 31 / 32 / 32 | 267 / 280 / 280 | 268 / 275 / 280 |
| cambia giorno | 11 / 14 / 14 | 12 / 14 / 17 | 31 / 36 / 47 | 31 / 47 / 48 | 246 / 253 / 253 | 247 / 262 / 264 |
| Mese → Settimana | 3 / 4 / 4 | 3 / 4 / 4 | 31 / 32 / 32 | 31 / 32 / 32 | 237 / 246 / 246 | 239 / 246 / 246 |
| settimana successiva | 9 / 10 / 10 | 9 / 10 / 11 | 31 / 32 / 32 | 31 / 32 / 34 | 248 / 259 / 259 | 243 / 252 / 254 |
| Agenda → Mappa | 8 / 9 / 9 | 8 / 9 / 9 | 38 / 44 / 46 | 38 / 42 / 45 | 314 / 330 / 331 | 308 / 322 / 331 |
| Mappa → Agenda | 14 / 16 / 17 | 14 / 16 / 17 | 47 / 49 / 63 | 47 / 62 / 62 | 319 / 346 / 346 | 330 / 346 / 346 |
| Programma → Biglietti | 13 / 14 / 14 | 12 / 13 / 14 | 31 / 32 / 33 | 32 / 38 / 46 | 328 / 337 / 337 | 328 / 341 / 341 |
| filtro nei Biglietti | 0 / 1 / 1 | 0 / 1 / 1 | 31 / 34 / 35 | 31 / 32 / 32 | 47 / 48 / 48 | 47 / 48 / 49 |
| Biglietti → Home | 13 / 14 / 15 | 13 / 14 / 15 | 32 / 47 / 48 | 32 / 47 / 47 | 313 / 335 / 349 | 318 / 345 / 347 |

Nessun blocco oltre 50 ms, né prima né ora.

**Scorrimenti**, con dito sintetico, andata e ritorno. Viaggio grande:

| Dove | Pixel percorsi | Righe | Fotogrammi lenti (oltre 20 ms), prima | ora | Fotogramma più lungo, ms, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Biglietti, schede | 2407 | 7 | 0,9% | 0,6% | 24 | 25 |
| Biglietti, elenco | 2407 | 21 | 0,6% | 0,3% | 23 | 25 |
| Programma | 1141 | 4 | 0,7% | 1,2% | 24 | 29 |
| Mappa, elenco dei luoghi | 698 | 5 | 2% | 1,5% | 26 | 27 |
| Mappa, trascinata | 255 | – | 1,2% | 1,5% | 33 | 33 |

Viaggio normale:

| Dove | Pixel percorsi | Righe | Fotogrammi lenti (oltre 20 ms), prima | ora | Fotogramma più lungo, ms, prima | ora |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Biglietti, schede | 2407 | 7 | 0,3% | 0,4% | 24 | 24 |
| Biglietti, elenco | 2407 | 21 | 0,2% | 0,3% | 23 | 25 |
| Programma | 475 | – | 1,5% | 1,5% | 25 | 25 |
| Mappa, elenco dei luoghi | non misurato: in questo viaggio c'è troppo poco da scorrere | | | | | |
| Mappa, trascinata | 255 | – | 2,7% | 2% | 31 | 31 |

Se niente si muove la misura è invalida e il comando esce con errore. I Biglietti cambiano altezza da 2 a 20 volte mentre si scorre, perché le righe lontane hanno un'altezza stimata: nessuno di quei cambi sposta una riga già visibile.

**Il ritorno al punto di partenza.** Nel viaggio grande, qualche volta dopo l'andata e il ritorno la pagina si ferma da 11 a 52 px sotto l'inizio. Nella misura principale succede solo alla versione nuova (5 volte su 20 nell'elenco dei Biglietti e nel Programma, 2 nelle schede, 0 per la vecchia), quindi è stato controllato a parte, con 16 ripetizioni per posto e le due versioni anche scambiate:

| Oltre 10 px dall'inizio | Versione precedente | Versione nuova |
| --- | ---: | ---: |
| Nell'ordine della misura | 2 su 48 | 0 su 48 |
| Scambiate di posto | 14 su 48 | 7 su 48 |

Lo fanno tutte e due, e cambia da una sessione all'altra: **non è un peggioramento della versione nuova**. Non è un ritardo di lettura: 400 ms dopo la posizione è la stessa. Il sospetto è il dito sintetico, che a 3000 px al secondo si alza prima della fine, ma **la causa non è dimostrata**. Da guardare con un dito vero.

**Un dubbio sui dati vecchi.** Il server usato all'inizio per la prova breve non serviva bene i file della mappa, che restava chiusa. Lo stesso programma può essere stato usato per le misure storiche di «Agenda → Mappa» e «Mappa → Agenda»: valgono solo le due righe qui sopra. Ora lo strumento si ferma se la mappa non si apre.

**Nessuna ottimizzazione** è stata fatta: i numeri non ne indicano una. Dati completi in `prestazioni/mirate-*.json`, campioni compresi. È un **laboratorio**: non dice niente di un telefono vero, della batteria o dell'uso sul campo.

## 5. Decisione sul rilascio

| Condizione che ferma il rilascio | Stato |
| --- | --- |
| Perdita di modifiche | nessuna nota nei casi provati |
| Copie personali recuperabili dopo una revoca confermata | nessuna nei casi provati |
| Doppioni involontari | nessuno nei casi provati |
| Conferme offline inattendibili | nessuna nei casi provati |
| Ritorno a una versione che riabilita i link scaduti | vietato dalla guida; il controllo lo dichiara «non ammesso» |

**Revisione tecnica**: superata, ma da chi ha scritto il codice. Quella indipendente è da fare sullo ZIP nuovo.
**Collaudo fisico** su iPhone e Android: **non fatto**. È in [collaudo-e-rilascio.md, parte 4](collaudo-e-rilascio.md), e viene prima della pubblicazione.

Nessun voto: i numeri qui sopra dicono che cosa è stato provato, non quanto vale l'app.

**Non verificato (NV)**: telefoni veri, VoiceOver e TalkBack, batteria e rete mobile, Firebase, Gemini, Neon, Vercel e notifiche veri, PostgreSQL completo con due connessioni, controlli su GitHub, avvisi di sicurezza sulle dipendenze.
