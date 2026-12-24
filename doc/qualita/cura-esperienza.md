# Cura dell'esperienza

24 dicembre 2026 · ramo `cura-esperienza`, partito da `36e8c3b` · primo giro nel commit `824b8ce`, poi le dieci scelte della parte 6 · unito in `main` e pubblicato il 24 dicembre (`14f6ad8`).

Quindici analisi separate (sette specialisti e otto utenti simulati) hanno dato circa cento segnalazioni. Qui sono unite, senza doppioni, con quello che si è deciso e come si è controllato. Server e `.env` non sono stati toccati; le prove usano solo dati inventati.

**Come si legge.** *Prova* = `client/e2e/cura.spec.ts`, se non è scritto altro. *Sim.* = visto in Safari sul simulatore iPhone 17 Pro Max, iOS 26.5. *Misura* = misurato nel browser prima e dopo. Le funzioni citate sono in `client/src/kippu/kippu.js`, lo stile in `kippu.css`.

## 1. Conflitti fra le analisi, e come sono stati risolti

| Conflitto | Decisione |
| --- | --- |
| «Nuova spesa» col cursore già sull'importo (chi ha fretta) o senza tastiera che si apre da sola (scelta di Federico) | Il cursore va da solo solo dove c'è il mouse. Sul telefono no |
| Ricordare il punto della pagina, o ripartire dall'alto | Si ricorda. Toccando la scheda in cui sei già, si torna in cima |
| Una pila di finestre, o una X che chiude sempre tutto | Solo quattro passi tornano indietro: Modifica biglietto, Modifica documento, profilo, risultati della ricerca |
| Conferma prima di eliminare, o «Annulla» dopo | Tutti e due: la domanda dice il nome, e per 8 secondi si può tornare indietro |
| Righe che rispondono al dito, o niente lampi mentre si scorre | Rispondono dopo 70 ms |
| Documenti privati alla nascita, o condivisi se scegli «Tutto il gruppo» | Restano privati. Kippu però lo dice, e chiede subito se condividerli |

## 2. Problemi e interventi

### Finestre, tocchi, eliminazioni

| # | Dove | Problema e impatto | Causa | Soluzione | Priorità | Beneficio | Verifica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Tutte le finestre | Salgono morbide e spariscono di colpo | Il contenuto si svuotava alla chiusura | `close` aspetta 210 ms, uscita in CSS | Alta | Si capisce dove va la finestra | Misura: circa 190 ms |
| 2 | Tutta l'app | Il secondo di due tocchi colpisce quello che è comparso sotto il dito: la finestra si richiude, si cambia pagina | Nessuna difesa dai tocchi ravvicinati | Se in 400 ms e 25 px è cambiato il contesto, il secondo tocco non vale | Alta | Niente azioni per sbaglio | Prova |
| 3 | Finestre alte | Si chiudono solo dall'alto, scomodo con una mano | Mancava il gesto | Si tirano giù dalla testata | Alta | Uso con una mano | Sim.: chiede prima di buttare quello che hai scritto |
| 4 | Moduli, cestino | «Annulla» dopo il cestino cancellava quello che avevi scritto | La domanda sostituiva il modulo | `chiediSopra`: la domanda sta sopra il modulo | Alta | Non si perde niente | Prova |
| 5 | Attività, tappe, spese, valigia, documenti, rimborsi | Eliminati per sempre | «Annulla» c'era solo per i biglietti | Per tutti: il server elimina dopo 8 secondi, e la voce torna al suo posto con i suoi legami | Alta | Si può sbagliare | Prova: attività, tappe, valigia, spese, documenti. I rimborsi usano la stessa funzione, **non provati a parte** |
| 6 | Eliminazione | «Eliminare questa voce?» non dice quale | Testo fisso | Dice il nome, e se sparisce per tutti | Media | Decisione sicura | Prova |
| 7 | Biglietto, allegati | La X accanto a «Salva» staccava subito il file | Comandi attaccati, nessuna domanda | Chiede, e la X è più lontana | Alta | La carta d'imbarco resta dov'è | `esiti.spec.ts` |
| 8 | Biglietto e moduli | Cestino piccolo in mezzo ai comandi; «Modifica» fuori dallo schermo | Tutto nella stessa riga | Barra fissa in fondo: cestino da 44 px a sinistra, Modifica a destra | Media | Comandi sempre raggiungibili | Sim., foto |
| 9 | Modifica, profilo, ricerca | La X buttava via anche la finestra di prima | Nessuna memoria del passo | `tornaDa` | Media | Si torna da dove si veniva | Prova |
| 10 | Da finestra a finestra | Il foglio cambiava altezza di scatto | Contenuto sostituito | Altezza animata in 240 ms | Media | Passaggio continuo | Misura |
| 11 | «Modifiche non salvate» | La finestra saltava di circa 100 px | La domanda occupava spazio | Copre il fondo | Bassa | La X non si sposta sotto il dito | Prova |
| 12 | Tutte le finestre | Dopo un tocco la X restava cerchiata di blu | Il fuoco andava al primo pulsante | Va sul titolo | Media | Niente segni senza motivo | Sim. |
| 13 | **Moduli con data e ora, su iPhone** | Le caselle uscivano dal cartoncino e si accavallavano | Safari aggiunge i margini alla larghezza | Aspetto nostro, valore a sinistra | **Alta** | Moduli ordinati | Sim.: attività, spesa e volo. In Chrome non si vede |

### Ritrovare il posto

| # | Dove | Problema e impatto | Causa | Soluzione | Priorità | Beneficio | Verifica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 14 | Tutte le pagine | Tornando si perdevano punto e filtri | `go` ripartiva da capo | `ricordaPunto`, finché resti nello stesso viaggio | Alta | Si riprende da dove si era | Prova |
| 15 | Indietro del browser | La pagina saltava in cima | Il browser rimetteva il punto prima del disegno | Lo rimette Kippu | Alta | Come sopra | Prova |
| 16 | Programma | Dopo aver salvato si finiva in cima, e l'attività non si vedeva | Ridisegno completo | `portaARiga`: si muove solo se la riga non si vede | Alta | Vedi quello che hai fatto | Misura |
| 17 | Nuova attività | Partiva sempre dalle 10:00 | Valore fisso | `oraLibera`: quando finisce l'ultima | Alta | Un campo in meno | Prova |
| 18 | Mappa di oggi | Si apriva su una cosa già passata | Sempre la prima | `primoLuogo` | Alta | Subito il prossimo posto | Prova |
| 19 | Scheda della mappa | Mancava «Indicazioni» | C'era solo nei dettagli | C'è nella vista del giorno | Alta | Un tocco in meno per strada | Prova |
| 20 | Biglietti, in viaggio | Il prossimo treno era fuori dallo schermo | Prima quelli usati | Gli usati vanno in fondo | Alta | Il biglietto che serve è il primo | Misura |
| 21 | «Vai a una tappa», «Sposta» | Elenchi lunghi dal primo giorno | Nessun punto di partenza | Si aprono sul punto giusto | Media | Meno scorrimento | Misura |
| 22 | Home, sera | «Tutta la giornata» sotto un impegno di domani apriva oggi | Giorno sbagliato | «Il programma di domani» | Alta | Si va dove dice | Misura |
| 23 | Home, giorno del volo | Ancora a Milano, l'ora grande era quella di Tokyo | La tappa valeva da mezzanotte | `tempo.ts`: conta l'atterraggio | Media | L'ora giusta in aeroporto | `tempo.test.ts` |
| 24 | Ricerca | Le visite si aprivano in modifica, le spese erano tutte uguali | Azione sbagliata, pochi dati | Porta al giorno; data e importo nelle spese | Media | Si riconosce e non si cambia per sbaglio | Prova, misura |
| 25 | Documenti | Toccando un allegato si apriva il biglietto | Azione sbagliata | Si apre il file | Media | Un tocco in meno | Misura |
| 26 | Nuova tappa dalla Home | Non si vedeva dov'era finita | Fuori dalla striscia | La striscia scorre fin lì | Media | Conferma visibile | Foto |
| 27 | Pannello della mappa | Si trascinava solo dalla lineetta | Zona troppo piccola | Anche dal titolo | Media | Presa più facile | `promesse.spec.ts` |

### Movimento e velocità

| # | Dove | Problema e impatto | Causa | Soluzione | Priorità | Beneficio | Verifica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 28 | Valigia piena | Rallentava ogni pagina | Confronti ripetuti per ogni coppia di cose | Si contano una volta per disegno | Alta | Vedi parte 3 | Misura |
| 29 | Spese | Ogni filtro rifaceva centinaia di formati | `Intl.NumberFormat` creato ogni volta | Tenuto da parte; righe lontane disegnate dopo | Alta | Vedi parte 3 | Misura |
| 30 | Ricerca | Disegnava tutto prima che si scrivesse | Nessun limite | Prime 60 righe, testo preparato una volta | Media | Vedi parte 3 | Misura |
| 31 | Valigia, meteo | All'arrivo tutto scendeva di 189 px | Spazio non riservato | Il posto c'è già | Alta | Niente salti sotto il dito | Misura |
| 32 | Valigia, spunte | Tutte le cose saltavano di posto | Elenco rifatto | Ognuna scivola al suo posto | Alta | Si segue con gli occhi | Misura |
| 33 | «Prenotato» | Toccandolo sparivano codice e interruttore | Animazione che finiva chiusa | Tolta | Alta (guasto) | Lo stato si vede | Prova |
| 34 | Home, biglietto | Lampeggiava a ogni ridisegno | Animazione legata alla nascita | Tolta; sfogliando scorre dal lato giusto | Media | Niente tremolii | Misura |
| 35 | Mese/Settimana, lente dei Biglietti | La pagina si spostava di scatto | Pezzi sostituiti | Altezza animata | Media | Passaggio continuo | Misura |
| 36 | Righe, giorni, biglietti | Non rispondevano al dito | Nessuno stato premuto | Si attenuano dopo 70 ms | Alta | Il tocco si sente | Foto. **In Safari vero no** |
| 37 | Messaggi | Attraversavano la barra «Annulla» | Si animava anche la posizione | Solo dissolvenza | Bassa | Testo leggibile | Codice |
| 38 | Programma, foto | Arrivano dopo e allungano le righe | Cercate all'apertura | Si preparano i giorni accanto | Media | Sfogliando non si sposta. **Il primo giorno aperto sì** | Codice |
| 39 | «Apro il viaggio…» | Restava a viaggio aperto | Nessuno lo toglieva | Sparisce | Bassa | Niente scritte vecchie | Misura |

### Parole e moduli

| # | Dove | Problema e impatto | Causa | Soluzione | Priorità | Beneficio | Verifica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 40 | Budget | Chiedeva una cosa e ne salvava un'altra; non si toglieva | Etichetta ambigua | «A testa» con il totale sotto; vuoto lo toglie | Alta | Il numero è quello che pensi | `esiti.spec.ts` |
| 41 | Nuovo documento | «Tutto il gruppo», ma il gruppo non lo vedeva | Titolare e visibilità sono due cose | Chiede se condividerlo | Alta | Nessun malinteso | `esiti.spec.ts` |
| 42 | Nuova spesa | Importo senza nome; nome obbligatorio | — | «Quanto?»; senza nome vale la categoria | Media | Due dati e si salva | Misura, Sim. |
| 43 | Volo | Chi non sa la sigla dell'aeroporto si blocca | Solo sigla | La propone la città | Alta | Si finisce il modulo | Misura |
| 44 | Giorno vuoto | «Lascia libera» prima di «Aggiungi attività» | Ordine | Invertiti | Media | Prima la cosa più comune | Foto |
| 45 | Da sistemare | «Assegna» rosso anche da soli; «2 giorni… lunedì 19» | Un testo per tutti i casi | Nascosto da soli, mai rosso; i giorni sono elencati | Media | Il bottone forte risolve | `comandi.spec.ts` |
| 46 | Documenti | Comandi doppi, ricerca su un elenco vuoto | — | Tolti | Bassa | Meno cose | Foto |
| 47 | Biglietto | «ora di Rome» | Nome tecnico | «ora di Roma» | Bassa | Italiano | Misura, foto |
| 48 | Spese in tanti | 11 righe di debiti spingevano giù i movimenti | Tutti in fila | Quelli fra gli altri sono raccolti | Alta | Prima i tuoi conti | Misura |
| 49 | Grafico delle spese, 90 giorni | Illeggibile e intoccabile | Colonne troppo strette | Scorre di lato | Media | Si tocca | Misura |
| 50 | Treno senza durata | Un trenino da solo | Icona sempre disegnata | Solo se c'è qualcosa da dire | Bassa | Pulizia | Sim. |

### Aspetto e accessibilità

| # | Dove | Problema e impatto | Causa | Soluzione | Priorità | Beneficio | Verifica |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 51 | Titoli delle pagine | Altezze e grandezze diverse: cambiando pagina saltano | Stili nati separati | Stessa misura (21,5 px a 390) e stessa altezza | Media | Pagine che sembrano una | Misura. La Valigia ha la sua copertina |
| 52 | Mappa | La barra in alto si spostava di 3,5 px | 58 px invece di 65 | Uguale. Resta 58 sugli schermi molto bassi, dove servono alla mappa | Media | Niente sussulto | Misura, `grafica.spec.ts` |
| 53 | Categorie | «Trasporto» solo in seconda riga | Cinque più una | Tre più tre sui telefoni stretti | Alta | Ordine | Foto |
| 54 | Testo ingrandito | «09:0 / 5» sui treni, icona sopra l'ora, meteo fuori dal riquadro | Colonne in px | Crescono col testo | Alta | Orari leggibili | `grafica.spec.ts` fino al 200% |
| 55 | Tema scuro | Casella vuota che sembra scelta, icone metà accese, riga bianca nella tappa | Colori fissi | Corretti | Alta | Si legge lo stato | Foto |
| 56 | Allineamenti | Lente 3 px più in alto, due bottoni attaccati nel Programma | Margini ereditati | Corretti | Bassa | Meno disordine | Foto |
| 57 | Valigia, Mappa, Documenti | Da tastiera, ogni spunta fa perdere il punto | Pezzo ridisegnato | `tieniFuoco` | Alta | Si usa da tastiera | Misura |
| 58 | Finestre | Aprendone un'altra il fuoco cadeva nel vuoto | Nessuno lo riceveva | Va sul titolo | Alta | Chi ascolta riparte da lì | Misura |
| 59 | Biglietti | Chi ascolta non distingueva un treno dall'altro | Nome senza data | Data e ora nel nome | Media | Biglietti distinti | Codice |
| 60 | iPhone di lato | Contenuti sotto la tacca | Margini solo sopra e sotto | Anche ai lati | Alta | Tutto visibile | **Non verificato** |
| 61 | Testi deboli, copertine | Contrasto fra 2,2 e 4,3 | Trasparenze | Più scuri | Bassa | Si leggono | Foto |
| 62 | Contrasto elevato di Windows | Non si vede che cosa è scelto | Solo lo sfondo | Contorno | Bassa | Si vede | **Non verificato** |
| 63 | Bersagli piccoli | Segnaposto, link della guida, indicazioni sotto i 44 px | — | Zona di tocco più grande, stesso aspetto | Bassa | Meno tocchi a vuoto | Codice |
| 64 | Barra di sole icone sul computer | Nomi solo per chi ascolta | Testo nascosto | Nome al passaggio del mouse | Bassa | Non si indovina | Codice |

## 3. Prima e dopo

Uso normale: invariato (apertura 111 → 110 ms, spostamenti 6,1 → 6,1 millesimi, fotogrammi entro 20 ms 100%). L'app pesa 5 KB in più.

Viaggio enorme (250 biglietti, 1000 attività, 1000 spese, 120 cose in valigia), processore rallentato 4 volte, mediana di 9:

| Gesto | Prima | Dopo |
| --- | --- | --- |
| Aprire la Valigia | 608 ms | 114 ms |
| Spuntare una cosa | 486 ms | 88 ms |
| Aprire le Spese | 458 ms | 94 ms |
| Aprire la ricerca | 512 ms | 51 ms |
| Scrivere nella ricerca | 35 ms | 14 ms |
| Aprire i Biglietti | 183 ms | 31 ms |

Prove: vedi parte 5.

## 4. Che cosa non è stato verificato

- **Nessun telefono vero.** Il simulatore usa Safari vero, ma non ha dita, inerzia, tacca di lato né la fluidità del telefono. Android non è stato provato affatto.
- Tastiera su Android: «Salva» dovrebbe salire da solo (`interactive-widget`).
- VoiceOver e TalkBack, luce del sole, batteria e memoria del telefono.
- Mappa, meteo, Wikipedia e lettura con Gemini veri: nelle prove la rete è finta.
- Safari e Chrome non recenti: le finestre si chiudono di colpo, come prima.

## 5. Prove

| Che cosa | Esito |
| --- | --- |
| Browser, prima delle modifiche | 427 su 429 |
| Browser, dopo | 439 su 439 per due giri interi. Nell'ultimo giro, dopo tre ritocchi piccoli, 438 su 439 |
| Browser, dopo le dieci scelte | 445 su 445 sulla versione finale. Il giro prima ne aveva 57 cadute: mentre girava era partito un secondo Playwright, che molto probabilmente ha svuotato `test-results`, dove sta la build provata. Mai due insieme |
| Prove nuove | 16, in `cura.spec.ts` |
| Unità, tipi, lint | 54 su 54, nessun errore |
| Uso ordinario (`test:ordinaria`) | 3 su 3, nella copia con valori finti |

Quella caduta è `versioni.vero.spec.ts:43`: ogni tanto l'apertura della pagina si interrompe. Cadeva già prima di questo lavoro; ripetuta da sola passa 5 volte su 5. Ora, se l'apertura si interrompe, la prova riprova una volta; lo stesso per la lettura delle copie in `vero.spec.ts`.

`test:ordinaria` va lanciata in una copia con valori finti (lo dice il file): lanciata qui usa la vecchia `client/dist` e fallisce.
Gli strumenti di misura si lanciano da `client/` con `../server/node_modules/.bin/tsx strumenti/<nome>.ts`: con `node` da solo non partono, da quando c'è SideQuest.

## 6. Le dieci scelte rimaste aperte

Federico ha lasciato decidere a Claude: il più semplice e pulito possibile. Tutte fatte.

| # | Domanda | Scelta | Verifica |
| --- | --- | --- | --- |
| 1 | Prenotazione, biglietto o titolo | Sempre «biglietto». Resta «codice prenotazione», che è scritto così anche sulle mail | `esiti.spec.ts` |
| 2 | Quanto è obbligatorio in un volo | Città, date e ore. Compagnia, numero e sigle no; i suggerimenti non sembrano più valori già scritti | Prova, Sim. |
| 3 | Programma di oggi | Le cose finite si attenuano, quella in corso ha l'ora colorata | Prova, Sim. |
| 4 | Moduli di sera | Carta avorio invece che azzurra. Il volo resta azzurro: è il suo colore | `misure.spec.ts`, Sim. |
| 5 | Bozze | Si ritrova il modulo dopo una ricarica. Solo in quella scheda; via quando chiudi il modulo, esci o cambia l'account. I file scelti vanno rimessi | Prova |
| 6 | Dividere fra pochi | «Nessuno / Tutti», da cinque persone in su | Prova |
| 7 | «Crea un'alternativa» | «Aggiungi un piano B» | `esiti.spec.ts` |
| 8 | Campanella e «Da sistemare» | Una cosa sola: la campanella apre «Da sistemare» | `esiti.spec.ts` |
| 9 | Spostare una visita | Resti sul giorno che stavi guardando | Codice |
| 10 | Lo stesso treno due volte in Home | Se è in «Oggi», sotto c'è il successivo. In «Oggi» si legge anche il codice | Prova, `viaggio.spec.ts` |

Trovato durante questo giro, e corretto: su iPhone, con la tastiera aperta, «Salva» era coperto; una volta alzato, il primo tocco chiudeva soltanto la tastiera. Ora si vede e basta un tocco (Sim.: spesa salvata).
