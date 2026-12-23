# Correzioni mirate dopo la revisione dello ZIP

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
| **Q12** Fluidità | «54 ms» era il solo lavoro del tocco, non l'apertura; nessuno scorrimento era misurato fuori dal Programma | Nomi giusti, scorrimenti veri con dito sintetico, campioni salvati. Vedi la parte 4 | `client/strumenti/confronto.ts`, `client/strumenti/passaggio.mts`, `.github/workflows/controlli.yml` | parte 4: **misura completa ancora da allegare** | Un dito vero su un telefono vero: **non provato**. I controlli su GitHub non sono mai girati |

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

**Stato: strumento pronto, misura completa non ancora disponibile.** Quella con 4 riscaldamenti e 20 ripetizioni, sul viaggio piccolo e su quello grande, era in corso quando è stato preparato questo documento. Finché non è allegata, **la fluidità di questa versione è NV**.

**I nomi.** `calcolo` ora è `lavoroSincrono`: quanto dura il JavaScript del tocco. `primo` è `rispostaApprossimata`: due fotogrammi dopo il tocco, una stima di quando si vede qualcosa. `fine` è `tuttoFermo`. Il conto è lo stesso, quindi i file vecchi si confrontano ancora (`nomiStorici`). **54 ms non era l'apertura dei Biglietti**: era il solo lavoro sincrono. Fino a tutto fermo erano 356 ms, sul viaggio grande e col processore rallentato 4 volte.

**Gli scorrimenti.** Dito sintetico, andata e ritorno, su Biglietti a schede e a elenco, Programma, elenco dei luoghi della Mappa, e la mappa trascinata. Si registrano distanza percorsa, righe attraversate, fotogrammi lenti, blocchi, immagini arrivate, ritorno al punto di partenza, cambi di altezza e salti visibili. Se niente si muove la misura è invalida e il comando esce con errore: è successo davvero con la mappa, in una prova breve, ed è stato corretto.

**Prova breve, 2 ripetizioni: dice che lo strumento funziona, non quanto è veloce l'app.** Viaggio grande: 2400 px veri nei Biglietti (7 schede, 21 righe di elenco), 1141 nel Programma, circa 700 nell'elenco dei luoghi, 255 trascinando la mappa. Nessun salto visibile, nessun fotogramma oltre 50 ms.

**Un dubbio sui dati vecchi.** Il server usato per la prova breve all'inizio non serviva bene i file della mappa, che restava chiusa. Lo stesso programma può essere stato usato per le misure storiche di «Agenda → Mappa» e «Mappa → Agenda»: quelle due righe non vanno considerate affidabili. Ora lo strumento si ferma se la mappa non si apre.

**Nessuna ottimizzazione** è stata fatta sulla base di questi numeri.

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
