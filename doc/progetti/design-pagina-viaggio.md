# Progetto: la pagina del viaggio

Piano di design per la pagina che si apre quando entri in un viaggio (`/trips/:id`).
**Versione 2**, 4 dicembre 2026. È una proposta da approvare: niente è ancora disegnato o programmato.

---

## Indice

- [Novità di questa versione](#novità-di-questa-versione)
1. [In breve](#1-in-breve)
2. [Perché i giri precedenti non funzionavano](#2-perché-i-giri-precedenti-non-funzionavano)
3. [Il metodo: due strutture, quattro passi](#3-il-metodo-due-strutture-quattro-passi)
4. [Cosa dice la ricerca](#4-cosa-dice-la-ricerca)
5. [Le leggi della UX applicate](#5-le-leggi-della-ux-applicate)
6. [Cosa fanno le app vere](#6-cosa-fanno-le-app-vere)
7. [I compiti dell'utente](#7-i-compiti-dellutente)
8. [Architettura delle informazioni](#8-architettura-delle-informazioni)
9. [La pagina sul telefono](#9-la-pagina-sul-telefono)
10. [La pagina sul computer](#10-la-pagina-sul-computer)
11. [Il sistema visivo](#11-il-sistema-visivo)
12. [I componenti](#12-i-componenti)
13. [Il codice: struttura, dati, cosa cambia](#13-il-codice-struttura-dati-cosa-cambia)
14. [Testi, date e tono](#14-testi-date-e-tono)
15. [Accessibilità](#15-accessibilità)
16. [Stati della pagina](#16-stati-della-pagina)
17. [Piano di lavoro a fasi](#17-piano-di-lavoro-a-fasi)
18. [Come verificheremo che funziona](#18-come-verificheremo-che-funziona)
19. [Cosa non facciamo in questa versione](#19-cosa-non-facciamo-in-questa-versione)
20. [Decisioni che spettano a te](#20-decisioni-che-spettano-a-te)
21. [Risorse per imparare](#21-risorse-per-imparare)
22. [Fonti](#22-fonti)

---

## Novità di questa versione

La versione 2 nasce dalla lettura di tutti i link che mi hai mandato (circa 60 pagine, lette una per una). Alcune pagine non si sono aperte: le elenco nel [capitolo 21](#21-risorse-per-imparare). Ecco cosa è cambiato rispetto alla versione 1 e perché.

| Cosa | Versione 1 | Versione 2 | Fonte |
|---|---|---|---|
| Metodo | si partiva dal disegno | 4 passi: mappa delle pagine → schema in grigio → pezzi che si ripetono → cartelle del codice | MDN, la guida che hai incollato |
| Barra delle sezioni | componente "tab" (`role="tablist"`) | una navigazione vera: `nav` con 4 link e `aria-current="page"`, perché ogni sezione ha il suo indirizzo | MDN, web.dev, GOV.UK |
| Prova senza schede | non prevista | prima di disegnare provo due schemi in grigio (sezioni separate oppure pagina unica con indice) e scegliamo con una prova | GOV.UK Tabs |
| Titolo in ogni sezione | no | ogni sezione si apre con un titolo che ripete il nome della sezione | GOV.UK Tabs, web.dev |
| Etichette | in MAIUSCOLO da 12 px ("PROSSIMO") | normali, con l'iniziale maiuscola ("Prossimo") | GOV.UK, guida di stile e task list |
| "Codice copiato" | avviso in fondo allo schermo per 2 secondi | è il pulsante stesso a diventare "Copiato" | Primer: il messaggio va vicino all'azione |
| Eliminazioni | avviso con "Annulla" per 5 secondi | attività e voci della valigia: una riga "Hai eliminato… · Ripristina" al posto della voce, senza scadenza; prenotazioni: conferma; viaggio: scrivere il nome | WCAG 2.2.1, GOV.UK, Primer |
| Riquadri con i numeri nella Panoramica | 3 riquadri (prenotazioni, attività, valigia) | tolti: ripetevano la barra delle sezioni e sembravano un cruscotto | Legge di Hick, Refactoring UI |
| "Da sistemare" | conteneva "Domenica non ha attività", ma domenica un'attività c'è | costruito solo dai dati veri (vedi 9.3) | controllo sul database |
| Linee tra le righe | 1 px tra ogni riga | solo spazio | Refactoring UI, "Use fewer borders" |
| Colonne sul computer | 280 + 720 + 320 = 1320 px: a 1200 px non ci stavano | 240 + fino a 720 + 300 px, con la colonna centrale che si stringe (calcolo nel 10.2) | calcolo, Android Developers |
| Testi | 6 misure fisse in px | in `rem`; titolo che cresce da 24 a 32 px con `clamp()`; righe lunghe al massimo 60 caratteri | web.dev, Every Layout |
| Ombre | "ombre leggere", senza regole | una sola ombra a più strati, stessa direzione della luce, solo per ciò che galleggia | Josh Comeau |
| Pulsanti | non definiti | 4 livelli: principale, secondario, terziario, pericoloso | Refactoring UI |
| Codice | rotte annidate e poco altro | capitolo nuovo: scheletro HTML, cartelle, rotte, CSS in 3 file, lista di controlli "difensivi" | MDN, Astro, Josh Comeau, Defensive CSS |
| Caricamento | sempre blocchi grigi | niente se dura meno di 1 secondo; blocchi grigi solo per aree grandi | Primer |
| "Copia" sul telefono | dato per scontato | il telefono collegato in `http://` alla rete di casa non permette di copiare: serve un'alternativa (12.2) | MDN, Clipboard API |
| Scorrimento laterale tra sezioni | proposto | rimandato | NN/g; le pagine di Material Design non si sono aperte |
| Leggi della UX | assenti | capitolo nuovo: 13 leggi applicate a questa pagina | Laws of UX |
| Risorse | assenti | capitolo nuovo: ogni link valutato, con la fase in cui studiarlo | tutti i link |

---

## 1. In breve

**Direzione: "ordine e chiarezza".** Un'interfaccia calma e professionale, come uno strumento di lavoro ben fatto, applicata ai viaggi. La qualità si vede dall'ordine (allineamenti, spazi regolari, una famiglia di caratteri, pochi colori che vogliono dire qualcosa), non dalle decorazioni.

**Struttura:** in alto l'intestazione del viaggio, sotto una barra con 4 sezioni. Ogni sezione ha il suo indirizzo e si apre con il suo titolo.

| Sezione | Risponde alla domanda |
|---|---|
| **Panoramica** | "Com'è messo questo viaggio? Cosa c'è dopo? Cosa manca?" |
| **Programma** | "Cosa facciamo, giorno per giorno, ora per ora?" |
| **Prenotazioni** | "Qual è il codice del treno? Dove dormiamo?" |
| **Valigia** | "Cosa devo ancora preparare?" |

**Regole visive in 6 punti:**
1. Un solo colore d'accento (proposta: blu "Tirreno" `#1A5E9A`), solo per ciò che si tocca.
2. Grigi caldi per tutto il resto; verde, giallo e rosso solo per dire uno stato.
3. Una famiglia di caratteri: IBM Plex Sans per i testi, IBM Plex Mono per i codici di prenotazione.
4. Icone da un solo set (Lucide); niente emoji, sfumature, illustrazioni, maiuscolo.
5. Spazi su una griglia da 4 e 8 px; testi su una scala fissa.
6. Meno linee possibile: a separare le cose è lo spazio.

**Cosa ti chiedo dopo aver letto:** se approvi la direzione e le 6 decisioni del [capitolo 20](#20-decisioni-che-spettano-a-te). Poi faccio la fase 0a (due schemi in grigio da provare), poi la 0b (un solo disegno curato con i dati veri del "Weekend a Roma"), e solo dopo il tuo ok si programma.

---

## 2. Perché i giri precedenti non funzionavano

In 8 giri abbiamo cambiato **insieme** la struttura e lo stile. Ogni proposta era un salto nel buio e non potevi dire "mi piace questo pezzo".

| Problema | Esempio dai giri passati | Cosa facciamo ora |
|---|---|---|
| Lo stile veniva prima della struttura | Ruota, metro, fumetto, scontrino: ogni idea reinventava anche dove stanno le cose | Prima decidiamo cosa c'è e dove, in grigio (capitoli 3, 8, 9); lo stile arriva dopo (capitolo 11) |
| Elementi "da intelligenza artificiale" | Sfumature, emoji nei pulsanti, badge a pillola, font molto usati, illustrazioni messe per riempire, riquadri con numeri grandi | Li vietiamo per iscritto (11.9) |
| Dati inventati | Nei disegni il treno aveva un campo orario, ma la tabella `bookings` **non ce l'ha**: nel database l'ora è scritta dentro il titolo ("Frecciarossa Milano → Roma 8:00") | Si usano solo dati che esistono; quello che manca è una decisione (decisione 4) |
| Una metafora al posto dell'ordine | Gioco dell'oca, videogioco: divertenti ma lenti da leggere | Strutture che tutti conoscono: lista, card, barra delle sezioni |
| Troppe cose in una schermata | Mappa + timeline + valigia + contatori tutti insieme | Una domanda per sezione; la Panoramica riassume e rimanda |

---

## 3. Il metodo: due strutture, quattro passi

### 3.1 Due cose diverse con lo stesso nome

Quando si dice "struttura di un sito" si intendono due cose. Vanno decise in quest'ordine.

| | Struttura dei contenuti | Struttura del codice |
|---|---|---|
| Domanda | Cosa c'è, dove sta, in che ordine? | In quali file e cartelle sta? |
| Per chi | chi usa l'app | chi la programma (tu) |
| Strumenti | mappa delle pagine, schemi in grigio, titoli | cartelle, componenti, rotte |
| In questo piano | capitoli 7, 8, 9, 10 | capitolo 13 |

Nielsen Norman Group lo dice in modo netto: prima si definisce l'architettura delle informazioni, poi si sceglie la navigazione; scegliere i componenti di navigazione guardando solo all'aspetto costringe poi a stravolgere la struttura. [N2]

### 3.2 I quattro passi

| Passo | Cosa si fa | Cosa produce | Dove | Stato |
|---|---|---|---|---|
| 1. Mappa delle pagine | elenco di pagine e sezioni, ognuna con il suo indirizzo | un albero | 8.1 | fatto in questo piano |
| 2. Schema in grigio | rettangoli e testi veri, senza colori né caratteri scelti | 2 varianti da provare | capitolo 9, fase 0a | da fare dopo il tuo ok |
| 3. Pezzi che si ripetono | negli schemi si cerchiano gli elementi uguali (riga attività, card, pulsante) | l'elenco dei componenti | capitolo 12 | fatto sulla carta |
| 4. Cartelle | ogni pezzo diventa un file al suo posto | l'albero delle cartelle | capitolo 13 | fatto sulla carta |

MDN, nella lezione sulla struttura dei documenti, propone gli stessi passi: elencare cosa è comune a tutte le pagine, disegnare i blocchi di ogni pagina, raccogliere i contenuti, raggrupparli, disegnare la mappa del sito. [A1]

**Perché in grigio:** senza colori si giudicano solo l'ordine e i gruppi. È proprio dove i giri precedenti sbagliavano: lo stile copriva i problemi di struttura.

---

## 4. Cosa dice la ricerca

Ogni regola ha un codice (N1, C3…) che uso nel resto del piano. Le fonti complete sono nel [capitolo 22](#22-fonti). Quando una pagina non si è aperta lo scrivo.

### 4.1 Navigazione e struttura

| # | Regola | Fonte | Cosa significa per noi |
|---|---|---|---|
| N1 | La navigazione visibile si usa molto più di quella nascosta in un menu ☰ | NN/g, menu nascosti | Le 4 sezioni sempre visibili |
| N2 | Prima l'architettura delle informazioni, poi la navigazione; i componenti si scelgono per priorità d'uso, non per l'aspetto | NN/g, IA vs navigazione | Il metodo del capitolo 3 |
| N3 | Le schede (tab) vanno bene se la prima sezione è la più utile e non serve vedere tutto insieme. Non vanno usate come navigazione tra pagine. "Prova prima i contenuti senza schede" | GOV.UK, Tabs | La nostra barra è una navigazione con link, non un componente "tab". La prova senza schede è la fase 0a |
| N4 | Etichette corte che non vanno a capo; mai sezioni disattivate; dentro ogni sezione un titolo che ripete l'etichetta (aiuta sugli schermi piccoli) | GOV.UK, Tabs | Le 4 etichette su una riga anche a 360 px; la Valigia vuota resta cliccabile; un `h2` in ogni sezione |
| N5 | Una barra regge bene da 3 a 5 destinazioni | NN/g, navigazione su mobile (Material Design citato nella v1: le sue pagine questa volta non si sono aperte) | 4 oggi, al massimo 5 con le Spese |
| N6 | Ciò che si scorre di lato viene scoperto poco | NN/g, caroselli | Niente scorrimento laterale in questa versione |
| N7 | Prima la panoramica, poi zoom e filtri, i dettagli su richiesta | Shneiderman, 1996 | La Panoramica è la prima sezione |
| N8 | Mostrare subito l'essenziale, il resto a un secondo livello | NN/g, progressive disclosure | "Già pronte" chiuso; la modifica del viaggio in una finestra |
| N9 | Il link per tornare indietro sta in cima, prima del contenuto principale; se il percorso non è semplice dice dove porta | GOV.UK, Back link | "‹ Tutti i viaggi" |
| N10 | Le larghezze della finestra si dividono in classi: compatta sotto 600, media 600–839, espansa 840–1199, grande 1200–1599, extra da 1600. Contano lo spazio della finestra, non il tipo di dispositivo | Android Developers, window size classes | I nostri punti di cambio sono 600, 840 e 1200 |

### 4.2 Contenuti e componenti

| # | Regola | Fonte | Cosa significa per noi |
|---|---|---|---|
| C1 | Le card raggruppano e invitano al tocco; non servono a confrontare | NN/g, Cards | Card per le prenotazioni, righe per il programma |
| C2 | Elenco riepilogo (*summary list*): coppie chiave–valore. *Summary card* quando ci sono più oggetti dello stesso tipo, con 2–3 azioni al massimo nell'intestazione. Le azioni hanno un testo nascosto che dice su cosa agiscono | GOV.UK, Summary list | Ogni prenotazione è una summary card; "Copia" per il lettore di schermo è "Copia codice di Frecciarossa Milano → Roma 8:00" |
| C3 | Elenco di compiti (*task list*): nomi brevi con l'iniziale maiuscola, stato scritto a parole, tutta la riga è un link | GOV.UK, Task list | Il blocco "Da sistemare" |
| C4 | Un'informazione che riguarda la pagina va nel contenuto, non in un banner; i banner vengono notati poco | GOV.UK, Notification banner | "Da sistemare" è un blocco normale, non un riquadro colorato d'avviso |
| C5 | Le etichette devono far capire cosa c'è dietro prima di toccare (*information scent*) | NN/g | "Aggiungi attività", non "+"; "Apri il programma", non "Vedi" |
| C6 | Schermata vuota: titolo, una frase, **una sola** azione principale | NN/g; Primer, Empty states | Ogni sezione vuota ha un solo pulsante |
| C7 | Messaggi di successo con parsimonia; il messaggio sta vicino all'azione; se qualcosa fallisce, un pulsante per riprovare | Primer, Notification messaging | "Copiato" sul pulsante; niente "Attività salvata!" quando la si vede già comparire |
| C8 | Caricamento: sotto 1 secondo non si mostra niente; blocchi grigi (*skeleton*) solo per aree grandi; il lettore di schermo lo sa con `role="status"` e `aria-busy` | Primer, Loading | Capitolo 16 |
| C9 | Iniziale maiuscola e poi minuscolo, anche nei titoli; mai blocchi di testo in MAIUSCOLO | GOV.UK, guida di stile; Task list | Niente etichette in maiuscolo |
| C10 | Errori scritti in modo preciso e non tecnico; evitare frasi vaghe come "C'è stato un problema" | Primer, Empty states | Capitolo 14 |

### 4.3 Aspetto visivo

| # | Regola | Fonte | Cosa significa per noi |
|---|---|---|---|
| V1 | Ciò che è vicino, o dentro lo stesso riquadro, sembra un gruppo (prossimità e regione comune) | NN/g; Laws of UX | Codice e "Copia" nella stessa card; 8 px dentro un gruppo, 24–32 px tra gruppi |
| V2 | La gerarchia guida l'occhio; per far risaltare una cosa si attenuano le altre | NN/g; Refactoring UI, "De-emphasize to emphasize" | Un solo pulsante principale per schermata |
| V3 | Meno bordi: meglio spazio, uno sfondo leggermente diverso o un'ombra | Refactoring UI, "Use fewer borders" | Niente linee tra le righe |
| V4 | Le etichette sono l'ultima risorsa; niente testo grigio su sfondo colorato | Refactoring UI (titoli dei capitoli) | "ven 14 maggio" senza "Data:"; su uno sfondo colorato il testo è una versione scura dello stesso colore |
| V5 | Partire con troppo spazio e poi togliere | Refactoring UI | Il primo disegno è arioso |
| V6 | Spazi multipli di 8, con mezzo passo da 4 | designsystems.com; guide alla griglia da 8 | Scala da 4 a 48 px |
| V7 | Pochi colori: un grigio, un accento, i colori di stato | Radix Colors | Palette dell'11.1 |
| V8 | Righe di testo lunghe da 45 a 75 caratteri; 60 come valore di base, misurato in `ch` | Every Layout; web.dev | `max-inline-size: 60ch` sui paragrafi |
| V9 | Testo fluido con `clamp()` e `rem`, mai solo `vw` (non si potrebbe più ingrandire); interlinea senza unità (1.5) | web.dev, Typography | Titolo da 24 a 32 px |
| V10 | Caratteri in formato woff2, con `font-display: swap`, precaricati | web.dev, Typography | 11.2 |
| V11 | Ombre: una sola direzione della luce in tutta la pagina, più strati sovrapposti, colore preso dallo sfondo e non nero; più l'oggetto è "alto", più l'ombra è grande e sfumata | Josh Comeau, Designing shadows | Un'unica ombra `--shadow-float` |
| V12 | Un'interfaccia curata sembra più facile da usare (effetto estetica-usabilità), ma questo può nascondere i problemi nei test | Laws of UX | La cura sta nei dettagli; i test si fanno anche sugli schemi in grigio |

### 4.4 Layout e CSS

| # | Regola | Fonte | Cosa significa per noi |
|---|---|---|---|
| L1 | Prima l'ordine dei contenuti in una colonna (è quello che vedono gli schermi piccoli); poi le colonne si aggiungono con `min-width` (*mobile first*) | web.dev, Macro layouts e Media queries | Il telefono è il disegno di base |
| L2 | I componenti si adattano al contenitore in cui stanno, non alla finestra: *container queries* (`@container`) | web.dev, Micro layouts | La card prenotazione cambia disposizione secondo il suo spazio |
| L3 | Pochi "mattoni" di layout riutilizzabili: Stack, Box, Center, Cluster, Sidebar, Switcher, Grid… | Every Layout | File `primitives.css` (13.5) |
| L4 | Un reset moderno: `box-sizing: border-box`, margini a zero, `font: inherit` sui campi, `isolation: isolate` sulla radice dell'app | Josh Comeau, CSS reset | File `reset.css` (13.5) |
| L5 | CSS "difensivo": prevedere testi lunghi, elementi che vanno a capo, colonne strette | Defensive CSS (Ahmad Shadeed) | Lista di controllo nel 13.6 |
| L6 | Flexbox per i componenti e le righe; Grid per la pagina | CSS-Tricks | Colonne del computer in Grid, righe in Flexbox |
| L7 | Card in griglia con `auto-fill`, non `auto-fit`: così una card da sola non si allarga su tutta la riga | Defensive CSS | Prenotazioni sul computer |
| L8 | Un campo di testo sotto i 16 px fa ingrandire la pagina su iPhone quando lo tocchi | Josh Comeau | Campi a `1rem` come minimo |

### 4.5 HTML e accessibilità

| # | Regola | Fonte | Cosa significa per noi |
|---|---|---|---|
| A1 | Regioni della pagina: `header`, `nav` per la navigazione principale, un solo `main` con il contenuto proprio di quella pagina, `aside` per contenuti collegati, `section` che comincia con un titolo | MDN; web.dev | Lo scheletro del 13.1 |
| A2 | Una `section` diventa una "regione" per i lettori di schermo solo se ha un nome (`aria-labelledby`) | web.dev, Structure | Ogni sezione è legata al suo `h2` |
| A3 | Titoli veri (`h1`, `h2`…), senza saltare livelli | web.dev | `h1` nome del viaggio, `h2` sezione, `h3` gruppi |
| A4 | L'ordine del tasto Tab segue l'ordine visivo; niente `tabindex` positivi; primo elemento un link "Vai al contenuto"; mai `outline: none`; il contorno di focus ha contrasto 3:1 | web.dev, Focus | Capitolo 15 |
| A5 | Contrasto del testo ≥ 4,5:1; bordi utili e icone ≥ 3:1 | WCAG 2.2, criteri 1.4.3 e 1.4.11 | Palette misurata (11.1) |
| A6 | Zone da toccare di almeno 24 × 24 px (minimo WCAG AA); Apple consiglia 44 × 44 punti | WCAG 2.2, 2.5.8; Apple HIG | Usiamo 44 px |
| A7 | Niente scadenze brevi per agire (come un "Annulla" che sparisce in 5 secondi) se non si possono allungare o togliere | WCAG 2.2, 2.2.1 (nostra applicazione del criterio) | "Ripristina" resta finché non cambi sezione |
| A8 | La stessa funzione ha sempre lo stesso nome | WCAG 2.2, 3.2.4 (citato da GOV.UK) | "Aggiungi attività" si chiama così ovunque; "Annulla" e "Ripristina" non si scambiano |
| A9 | Testo normale su iPhone a 17 pt, minimo 11 | Apple HIG | Testo a `1rem` (16 px), mai sotto 12 px |

---

## 5. Le leggi della UX applicate

Laws of UX raccoglie 30 "leggi" della psicologia applicata alle interfacce. Queste 13 riguardano davvero la nostra pagina.

| Legge | Cosa dice | Dove la usiamo |
|---|---|---|
| **Jakob** | Le persone si aspettano che la tua app funzioni come quelle che usano già | Indietro in alto a sinistra, sezioni in alto, caselle di spunta vere, menu "⋯" per le azioni rare |
| **Hick** e **troppe scelte** | Più scelte ci sono, più tempo serve per decidere | Un solo pulsante principale per schermata; tolti i 3 riquadri della Panoramica; nel menu "⋯" solo 2 voci |
| **Miller** e **raggruppare** (*chunking*) | La memoria di lavoro tiene pochi elementi; i gruppi aiutano | Programma diviso per giorni; in "Giorno per giorno" i primi 5 giorni e poi "Mostra tutti i 12 giorni"; giorni vuoti riassunti in una riga |
| **Prossimità** e **regione comune** | Ciò che è vicino o nello stesso riquadro sembra un gruppo | Il codice e "Copia" nella stessa card; le prenotazioni di un giorno in un riquadro |
| **Somiglianza** | Elementi simili sembrano dello stesso tipo | Tutte le righe attività uguali; i tipi di prenotazione cambiano solo l'icona |
| **Von Restorff** | Si ricorda l'elemento diverso dagli altri | Una sola cosa risalta per schermata: la card "Prossimo" o il pulsante principale |
| **Posizione nella serie** | Si ricordano meglio il primo e l'ultimo elemento | Panoramica prima nella barra; in Panoramica "Prossimo" è il primo blocco |
| **Fitts** | Un bersaglio grande e vicino si tocca prima | Righe intere toccabili da 48 px; pulsante principale in basso, vicino al pollice |
| **Soglia di Doherty** | Se l'app risponde entro 400 ms si lavora meglio | La spunta della valigia cambia subito, senza aspettare il server (13.4); "Copiato" compare subito |
| **Zeigarnik** e **obiettivo vicino** | Le cose lasciate a metà restano in mente; vedere il traguardo spinge a finire | "Da sistemare" elenca ciò che manca; "1 di 4 pronte" con la barra |
| **Memoria di lavoro** | Non bisogna far ricordare le cose a memoria | "Copia" invece di ricopiare il codice; il codice compare già in "Prossimo" |
| **Picco e fine** | Di un'esperienza si ricordano il momento più forte e la fine | Curati in modo speciale: "Tutto in ordine" e la pagina di un viaggio appena creato |
| **Tesler** | La complessità non sparisce: o la gestisce l'app o l'utente | L'app scrive le date in italiano, calcola i giorni mancanti, mette le attività senza orario in fondo al giorno |

---

## 6. Cosa fanno le app vere

| App | Come organizza un viaggio | Cosa prendiamo | Cosa evitiamo |
|---|---|---|---|
| **TripIt** | Una linea del tempo unica con tutte le prenotazioni; un "+" sempre disponibile | Il programma come un'unica sequenza in cui le prenotazioni stanno con le attività | L'aspetto denso e datato |
| **Wanderlog** | Schede: Panoramica, Itinerario, Esplora, Spese; mappa con un colore per giorno | Una Panoramica come prima sezione | Copiarne colori e disposizione (lo avevi giudicato una copia) |
| **Google Travel** | Una timeline generata dalle prenotazioni, con meteo e suggerimenti | Segnalare i "buchi" (giorni vuoti, cose senza orario) | I suggerimenti automatici: servono dati che non abbiamo |
| **Airbnb (Viaggi)** | Viaggi in ordine di tempo; il codice nei "Dettagli prenotazione" | Codice facile da trovare e copiare | Le foto |

**In comune:** il viaggio è una sequenza nel tempo; il codice di una prenotazione si trova subito; c'è sempre un modo chiaro per aggiungere qualcosa.

---

## 7. I compiti dell'utente

Gli scenari vengono da [`idea-app.md`](../idea-app.md): organizzare con gli amici, ritrovare tutto in un posto, sapere cosa portare.

| Momento | Compito | Quanto spesso | Dove lo risolviamo |
|---|---|---|---|
| **Prima** (settimane) | Aggiungere prenotazioni, attività, cose da portare | Spesso | Pulsante "Aggiungi…" di ogni sezione |
| **Prima** | Capire cosa manca | Spesso | Panoramica → "Da sistemare" |
| **Prima** | Controllare le date e quanto manca | A volte | Intestazione |
| **Il giorno prima** | Preparare la valigia | Una volta, a lungo | Valigia |
| **Durante** | Sapere cosa c'è dopo | Molto spesso, di fretta | Panoramica → "Prossimo" |
| **Durante** | Trovare un codice (treno, hotel) | Molto spesso, di fretta, magari in coda | Prenotazioni, con "Copia" |
| **Durante** | Vedere il programma di oggi | Spesso | Programma, che si apre sul giorno di oggi |
| **Dopo** | Rivedere cosa si è fatto | Raramente | Programma |

**Conclusione:** i compiti più frequenti e urgenti ("cosa c'è dopo?", "qual è il codice?") devono richiedere al massimo **un tocco** dall'apertura della pagina.

---

## 8. Architettura delle informazioni

### 8.1 La mappa

```
Tutti i viaggi  (/)
   └── Viaggio  (/trips/:id)
         ├── Panoramica    (/trips/:id)                sezione iniziale
         ├── Programma     (/trips/:id/programma)
         │                 (/trips/:id/programma#2027-05-15  → un giorno preciso)
         ├── Prenotazioni  (/trips/:id/prenotazioni)
         ├── Valigia       (/trips/:id/valigia)
         └── (più avanti) Spese  (/trips/:id/spese)
```

**Ogni sezione ha il suo indirizzo.** Il tasto "indietro" del telefono funziona come ci si aspetta, si può mandare a un amico il link alle prenotazioni, e ricaricando si resta nella stessa sezione. Anche il titolo della scheda del browser cambia: "Programma – Weekend a Roma".

### 8.2 Cosa va in ogni sezione

| Sezione | Contenuto, in quest'ordine | Dati usati |
|---|---|---|
| Panoramica | Prossimo · Da sistemare · Giorno per giorno | tutti |
| Programma | Tutti i giorni uno sotto l'altro; in ogni giorno prima le prenotazioni, poi le attività con orario, poi quelle senza | `bookings`, `activities` |
| Prenotazioni | Trasporti (volo, treno) · Alloggi (hotel) · Altro; dentro ogni gruppo per data | `bookings` |
| Valigia | Le cose da fare, il campo per aggiungere, poi (chiuse) quelle già pronte | `checklist` |

### 8.3 Navigazione

- **È una navigazione, non un componente "tab".** In HTML: `nav aria-label="Sezioni del viaggio"` con 4 link. Quello della sezione aperta ha `aria-current="page"` e una linea sotto da 3 px (non solo un colore diverso). La barra resta attaccata in alto quando scorri. [N1, N3, A1]
- **Le etichette stanno su una riga** anche sullo schermo più stretto (360 px). Stima: le 4 parole a 14 px occupano circa 280 px, più 3 spazi da 16 px e 32 px di margini, quindi circa 360 px: ci stanno, ma senza margine. Lo misuro con il carattere vero nella fase 0a; se non ci stanno si riduce lo spazio tra le parole, non si tagliano le parole. [N4]
- **Ogni sezione si apre con il suo titolo** (`h2`) che ripete l'etichetta. Quando cambi sezione, il cursore della tastiera e del lettore di schermo si sposta su quel titolo, così sai dove sei arrivato. [N4, A2, A4]
- **Indietro:** "‹ Tutti i viaggi" in alto a sinistra, prima del contenuto. Porta sempre alla lista dei viaggi (non alla pagina precedente), e il testo lo dice. [N9]
- **Aggiungere:**
  - telefono: un pulsante fisso in basso con il nome dell'azione ("Aggiungi attività", "Aggiungi prenotazione"). Nella Panoramica si chiama "Aggiungi" e apre un menu con 3 scelte. Nella Valigia non c'è: il campo per aggiungere è già in fondo alla lista;
  - computer: lo stesso pulsante sta accanto al titolo della sezione;
  - la stessa azione ha sempre lo stesso nome [A8]. Le regole di Material Design sul pulsante fisso non le ho potute rileggere (pagine non aperte): le verifichiamo con la prova della fase 0a.
- **Menu "⋯"** in alto a destra (per il lettore di schermo: "Altre azioni del viaggio"): "Modifica nome e date", "Elimina viaggio". Oggi il modulo di modifica è sempre aperto nella pagina; diventa una finestra che si apre solo quando serve. [N8]
- **Niente scorrimento laterale tra le sezioni** in questa versione. [N6]

### 8.4 L'alternativa da provare: una pagina unica

GOV.UK consiglia di provare i contenuti senza schede prima di usarle. [N3] Nella fase 0a disegno quindi due schemi in grigio, con gli stessi dati:

| | A. Sezioni separate (la proposta) | B. Pagina unica |
|---|---|---|
| Com'è | barra con 4 link; si vede una sezione alla volta | tutto su una pagina, con titoli e un indice in cima che porta ai titoli |
| Pro | pagine corte; il codice si trova con un tocco; c'è posto per le Spese | niente di nascosto; codice più semplice da scrivere |
| Contro | quello che non è nella sezione aperta non si vede | col Giappone (12 giorni) la pagina diventa molto lunga; durante il viaggio bisogna scorrere o usare l'indice |

**Come scegliamo:** 3 compiti a un amico su ciascuno schema (trova il codice dell'hotel, cosa fate sabato mattina, segna le scarpe come pronte). Vince lo schema con cui finisce prima e con meno errori. Se pareggiano propongo A, perché le sezioni cresceranno (Spese). È la [decisione 6](#20-decisioni-che-spettano-a-te).

Tutto il resto di questo piano descrive lo schema A.

---

## 9. La pagina sul telefono

Misure per uno schermo largo 390 px (iPhone 13–15), controllate anche a 360 px. Margini laterali 16 px.
Gli schemi mostrano la struttura con i **dati veri** del database, non l'aspetto finale. "▢" indica un'icona.

### 9.1 Intestazione (uguale in tutte le sezioni)

```
┌──────────────────────────────────────────────────┐
│ ‹ Tutti i viaggi                               ⋯ │  barra 48 px: link + menu
│                                                  │
│ Weekend a Roma                                   │  h1, da 24 a 32 px
│ ven 14 – dom 16 maggio 2027 · 3 giorni           │  14 px, grigio
│ Tra 161 giorni                                   │  14 px, testo normale
├──────────────────────────────────────────────────┤
│ Panoramica  Programma  Prenotazioni  Valigia     │  navigazione 48 px
│ ━━━━━━━━━━                                       │  linea da 3 px sotto quella aperta
└──────────────────────────────────────────────────┘
```

**Stato del viaggio**, calcolato dalla data di oggi e da quelle del viaggio. È testo semplice, senza pillole colorate; solo "In corso" ha un fondo verde chiaro, perché è l'unico stato che cambia cosa fai.

| Situazione | Testo | Aspetto |
|---|---|---|
| Mancano più di 7 giorni | Tra 161 giorni | testo grigio scuro |
| Mancano da 1 a 7 giorni | Tra 3 giorni | testo accento |
| Domani | Si parte domani | testo accento |
| In corso | In corso · giorno 2 di 3 | testo verde su fondo verde chiaro, angoli da 4 px |
| Finito | Concluso | testo grigio chiaro |

La barra delle sezioni resta attaccata in alto quando scorri; il titolo grande scorre via (vedi 19: il titolo che si rimpicciolisce è rimandato).

### 9.2 Panoramica

```
┌──────────────────────────────────────────────────┐
│ Panoramica                                       │  h2, 20 px
│                                                  │
│ Prossimo                                         │  h3, 16 px
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Frecciarossa Milano → Roma 8:00            │ │
│ │   Treno · ven 14 maggio                      │ │
│ │   Codice  PNR4K7                     [Copia] │ │
│ └──────────────────────────────────────────────┘ │  card: una cosa sola risalta
│                                                  │
│ Da sistemare                                     │  h3
│ ○ 3 cose da mettere in valigia                 › │  tutta la riga è un link
│ ○ 1 attività senza orario                      › │  porta al giorno giusto
│                                                  │
│ Giorno per giorno                                │  h3
│ Ven 14   Frecciarossa Milano → Roma 8:…        › │  una riga per giorno,
│ Sab 15   Musei Vaticani · Passeggiata:…        › │  tagliata con "…"
│ Dom 16   Frecciarossa Roma → Milano 18…        › │
│ Apri il programma                                │  link
│                                                  │
│                                     [Aggiungi ▾] │  pulsante fisso
└──────────────────────────────────────────────────┘
```

- **Prossimo:** la prima cosa dal momento attuale in poi. Prima del viaggio è la prima cosa del primo giorno: oggi le prenotazioni non hanno orario e stanno in cima al giorno, quindi è il treno. Durante il viaggio è la prossima cosa di oggi; a viaggio finito il blocco sparisce. Se è una prenotazione con codice, il codice e "Copia" sono già qui.
- **Da sistemare** è un elenco di compiti [C3] costruito solo dai dati:

| Regola | Testo | Dove porta | Weekend a Roma | Giappone 2027 |
|---|---|---|---|---|
| voci della valigia non spuntate | "3 cose da mettere in valigia" | Valigia | sì (3) | sì (3) |
| attività senza orario | "1 attività senza orario" | Programma, al giorno di quell'attività | sì (Passeggiata, sabato) | no |
| giorni senza attività né prenotazioni: 1 o 2 | "Martedì 6 non ha niente in programma" | quel giorno | no | – |
| giorni vuoti: 3 o più, in una sola riga [Miller] | "6 giorni senza niente in programma" | il primo di quei giorni | no | sì (4, 5, 6, 9, 10, 11 aprile) |
| nessuna prenotazione di tipo hotel | "Nessun alloggio" | Prenotazioni | no | no |
| nessuna prenotazione | "Nessuna prenotazione" | Prenotazioni | no | no |

  Senza niente da sistemare: "Tutto in ordine", con un segno di spunta verde. Il blocco non è mai un banner colorato. [C4]
- **Giorno per giorno:** una riga per giorno, con prenotazioni e attività separate da "·" e tagliate con "…" su una riga. Per i viaggi lunghi i primi 5 giorni e "Mostra tutti i 12 giorni". [N8]
- I 3 riquadri con i numeri della versione 1 sono **tolti**: ripetevano la barra delle sezioni. [Hick, V3]

### 9.3 Programma

```
┌──────────────────────────────────────────────────┐
│ Programma                        [Vai al giorno] │  h2 + pulsante secondario
│ 3 giorni · 5 attività                            │  14 px, grigio
│                                                  │
│ Venerdì 14 maggio                       Giorno 1 │  h3, resta in alto
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Frecciarossa Milano → Roma 8:00     PNR4K7 │ │
│ │ ▢ Hotel vicino a Trastevere            88213 │ │
│ └──────────────────────────────────────────────┘ │  prenotazioni del giorno
│ 15:00   Colosseo e Fori Imperiali              ⋯ │  ora in colonna da 56 px
│         Piazza del Colosseo                      │  luogo, grigio
│ 20:30   Cena a Trastevere                      ⋯ │
│         Trastevere                               │
│                                                  │
│ Sabato 15 maggio                        Giorno 2 │
│ 09:30   Musei Vaticani                         ⋯ │
│         Viale Vaticano                           │
│ Senza orario                                     │  sottogruppo, 14 px
│ –       Passeggiata: Pantheon, Piazza          ⋯ │  il titolo va a capo,
│         Navona, Fontana di Trevi                 │  non si taglia
│                                                  │
│ Domenica 16 maggio                      Giorno 3 │
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Frecciarossa Roma → Milano 18:00    PNR9Q2 │ │
│ └──────────────────────────────────────────────┘ │
│ 10:00   Villa Borghese                         ⋯ │  luogo = titolo: non si ripete
│                                                  │
│                              [Aggiungi attività] │  pulsante fisso
└──────────────────────────────────────────────────┘
```

- **Tutti i giorni in un'unica lista verticale**, come la linea del tempo di TripIt. Durante il viaggio la pagina si apre sul giorno di oggi. [N7]
- **Le attività senza orario vanno in fondo al giorno**, sotto "Senza orario". Risolve anche il problema noto dell'ordinamento (oggi finiscono in cima).
- **Le prenotazioni del giorno** stanno in un riquadro in cima, perché non hanno un orario. Guarda domenica: il treno delle 18:00 compare **prima** di Villa Borghese delle 10:00. È l'argomento più forte per aggiungere l'orario alle prenotazioni ([decisione 4](#20-decisioni-che-spettano-a-te)): con l'orario entrano nella sequenza al posto giusto.
- **"⋯"** su ogni riga apre: Modifica, Elimina (per il lettore di schermo: "Altre azioni per Cena a Trastevere").
- **"Vai al giorno"** apre l'elenco dei giorni: sono link a `#2027-05-15`, quindi funzionano anche il tasto indietro e i link mandati agli amici.
- **Giorno vuoto:** la riga "Niente in programma · Aggiungi" invece dello spazio bianco.

### 9.4 Prenotazioni

```
┌──────────────────────────────────────────────────┐
│ Prenotazioni                                     │  h2
│                                                  │
│ Trasporti                                      2 │  h3
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Frecciarossa Milano → Roma 8:00          ⋯ │ │
│ │   Treno · ven 14 maggio                      │ │
│ │                                              │ │
│ │   Codice   PNR4K7                    [Copia] │ │
│ └──────────────────────────────────────────────┘ │  summary card
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Frecciarossa Roma → Milano 18:00         ⋯ │ │
│ │   Treno · dom 16 maggio                      │ │
│ │                                              │ │
│ │   Codice   PNR9Q2                    [Copia] │ │
│ └──────────────────────────────────────────────┘ │
│                                                  │
│ Alloggi                                        1 │  h3
│ ┌──────────────────────────────────────────────┐ │
│ │ ▢ Hotel vicino a Trastevere                ⋯ │ │
│ │   Hotel · dal ven 14 maggio                  │ │
│ │                                              │ │
│ │   Codice   88213                     [Copia] │ │
│ └──────────────────────────────────────────────┘ │
│                                                  │  "Altro" è vuoto: non compare
│                          [Aggiungi prenotazione] │  pulsante fisso
└──────────────────────────────────────────────────┘
```

- **Una summary card per prenotazione** [C1, C2]: in alto icona, titolo e "⋯" (Modifica, Elimina); sotto le informazioni senza etichette ("Treno · ven 14 maggio") [V4]; il codice è l'unico con l'etichetta, perché "PNR4K7" da solo non si capisce cos'è.
- **Il codice** è in IBM Plex Mono e si seleziona tutto con un tocco (`user-select: all`), anche se "Copia" non funziona.
- **"Copia"**: il pulsante diventa "Copiato" con un segno di spunta per 2 secondi. Niente avviso in fondo allo schermo. [C7]
- **Senza codice** (succede in "Hotel a Shinjuku" del Giappone): la riga "Codice" non compare. Non scriviamo "null" o "—".
- **Colore del tipo** solo nel riquadro dell'icona, mai su tutta la card.

### 9.5 Valigia

```
┌──────────────────────────────────────────────────┐
│ Valigia                                          │  h2
│ 1 di 4 pronte                                    │  testo + barra
│ ████████████░░░░░░░░░░░░░░░░░░░░░░░░░░░░░░       │  <progress>, 6 px
│                                                  │
│ ☐  Caricabatterie                              ⋯ │  riga 48 px: si spunta
│ ☐  Scarpe comode                               ⋯ │  toccando tutta la riga
│ ☐  Biglietti del treno sul telefono            ⋯ │
│                                                  │
│ ┌──────────────────────────────────────────────┐ │
│ │ Aggiungi alla valigia             [Aggiungi] │ │
│ └──────────────────────────────────────────────┘ │  campo sempre visibile
│                                                  │
│ ▸ Già pronte (1)                                 │  chiuso; si apre toccando
└──────────────────────────────────────────────────┘
```

- Le caselle sono `<input type="checkbox">` veri, con l'etichetta che copre tutta la riga.
- Quando spunti una voce, resta un attimo al suo posto (300 ms) e poi passa in "Già pronte": si vede cosa è successo.
- "Già pronte" è un `<details>` del browser: si apre e chiude senza JavaScript e funziona già con la tastiera.
- Qui il pulsante fisso non c'è: il campo in fondo alla lista basta.

---

## 10. La pagina sul computer

### 10.1 Le disposizioni

Punti di cambio presi dalle classi di Android [N10], scritti in `em` come negli esempi di web.dev (1 em = 16 px):

| Larghezza della finestra | Disposizione |
|---|---|
| sotto 600 px (37,5 em) | come nel capitolo 9 |
| da 600 a 839 px | come sul telefono, contenuto centrato largo al massimo 720 px |
| da 840 px (52,5 em) | due colonne: a sinistra intestazione e sezioni in verticale, a destra il contenuto |
| da 1200 px (75 em) | tre colonne: a destra un pannello con "Prossimo" e "Da sistemare" |

```
┌──────────────────────┬────────────────────────────────────────┬──────────────────────┐
│ ‹ Tutti i viaggi     │ Programma   [Aggiungi attività]        │ Prossimo             │
│                      │ 3 giorni · 5 attività                  │ Frecciarossa Milano… │
│ Weekend a Roma       │                                        │ PNR4K7      [Copia]  │
│ 14–16 maggio 2027    │ Venerdì 14 maggio          Giorno 1    │                      │
│ Tra 161 giorni       │ ▢ Frecciarossa Milano → Roma 8:00      │ Da sistemare         │
│                      │ ▢ Hotel vicino a Trastevere            │ ○ 3 in valigia     › │
│ ▌ Panoramica         │ 15:00  Colosseo e Fori Imperiali  ⋯    │ ○ 1 senza orario   › │
│  Programma           │ 20:30  Cena a Trastevere          ⋯    │                      │
│  Prenotazioni    3   │                                        │                      │
│  Valigia       1/4   │ Sabato 15 maggio           Giorno 2    │                      │
│                      │ …                                      │                      │
└──────────────────────┴────────────────────────────────────────┴──────────────────────┘
```

### 10.2 Le misure (corrette rispetto alla versione 1)

La versione 1 sommava 280 + 720 + 320 = 1320 px, più dei 1200 px da cui partivano le tre colonne. Adesso:

- colonna sinistra **240 px**, colonna destra **300 px**, colonna centrale **da 0 a 720 px** (`minmax(0, 720px)`): si stringe quando serve;
- **24 px** di spazio tra le colonne e di margine ai lati.

| Finestra | Conto | Colonna centrale |
|---|---|---|
| 840 px (2 colonne) | 840 − 48 margini − 240 − 24 | **528 px** |
| 1200 px (3 colonne) | 1200 − 48 − 240 − 24 − 24 − 300 | **564 px** |
| 1356 px | 48 + 240 + 24 + 720 + 24 + 300 | **720 px**, il massimo |
| oltre 1356 px | l'insieme resta largo 1356 px e si centra | 720 px |

564 px a 16 px sono circa 70 caratteri per riga: dentro i 45–75 consigliati. [V8]

- Sul computer le sezioni diventano una **colonna**, con accanto un numero (3, 1/4) che dice cosa c'è dentro. Per il lettore di schermo il link si chiama "Prenotazioni, 3". [C5]
- La colonna sinistra resta ferma mentre il contenuto scorre (`position: sticky` con `align-self: start`, regola di Defensive CSS per gli elementi fissi dentro una griglia).
- Quando è aperta la Panoramica il pannello destro non compare: mostrerebbe le stesse cose due volte.
- I moduli si aprono in una **finestra al centro** invece che dal basso.
- Ordine del codice = ordine visivo (sinistra, centro, destra), così il tasto Tab segue quello che vedi. [A4]

---

## 11. Il sistema visivo

Tutti i valori diventano variabili CSS in `client/src/styles/tokens.css`, al posto di quelle lasciate dal modello di Vite (che oggi usa un viola `#aa3bff`).

### 11.1 Colori

Contrasti misurati con la formula WCAG. Minimo 4,5:1 per il testo, 3:1 per bordi utili e icone. [A5]

**Neutri (grigi caldi "pietra")**

| Nome | Valore | Uso | Contrasto |
|---|---|---|---|
| `--bg` | `#FAFAF8` | sfondo della pagina | – |
| `--surface` | `#FFFFFF` | card, finestre, barre | – |
| `--subtle` | `#F3F2EF` | riquadri secondari (prenotazioni del giorno), righe al passaggio del mouse | – |
| `--border` | `#E4E2DD` | bordo delle card (decorativo) | – |
| `--border-strong` | `#8F8B84` | bordo dei campi da compilare | 3,39:1 su bianco ✅ |
| `--text-muted` | `#6B6760` | testi secondari (date, luoghi) | 5,62:1 su bianco, 5,02:1 su `--subtle` ✅ |
| `--text-2` | `#4A4741` | testi di supporto | 9,26:1 ✅ |
| `--text` | `#1C1B19` | titoli e testo principale | 17,21:1 ✅ |

**Accento (proposta: blu "Tirreno")**

| Nome | Valore | Uso | Contrasto |
|---|---|---|---|
| `--accent` | `#1A5E9A` | pulsante principale, link, sezione aperta, contorno di focus | 6,75:1 su bianco ✅ |
| `--accent-hover` | `#154C7D` | pulsante al passaggio del mouse o premuto | più alto ✅ |
| `--accent-subtle` | `#E8F0F8` | sfondo di ciò che è selezionato | testo accento sopra: 5,87:1 ✅ |

Alternative misurate ([decisione 1](#20-decisioni-che-spettano-a-te)): verde petrolio `#0F6B66` (6,33:1), terracotta `#A4451F` (6,09:1), indaco `#3F3D99` (8,98:1).

**Colori di stato** (sempre in coppia: testo scuro + sfondo chiaro dello stesso colore [V4])

| Stato | Testo | Sfondo | Contrasto | Uso |
|---|---|---|---|---|
| Successo | `#24683F` | `#E7F3EC` | 5,89:1 ✅ | "In corso", "Tutto in ordine" |
| Attenzione | `#8A5700` | `#FBF1DC` | 5,43:1 ✅ | "Da sistemare" quando manca una settimana |
| Errore | `#B3261E` | `#FBE9E7` | 5,58:1 ✅ | errori, "Elimina" |

**Colori dei tipi di prenotazione** (solo nel riquadro dell'icona)

| Tipo | Icona (Lucide) | Icona | Sfondo | Contrasto |
|---|---|---|---|---|
| volo | `plane` | `#1A5E9A` | `#E8F0F8` | 5,87:1 |
| treno | `train-front` | `#6A4C9C` | `#F0ECF7` | 5,77:1 |
| hotel | `bed-double` | `#9A5418` | `#F8EEE5` | 5,02:1 |
| altro | `ticket` | `#4A4741` | `#F3F2EF` | 8,27:1 |

**Regola d'oro:** se un colore non comunica qualcosa (si tocca, è uno stato, è un tipo), è grigio. [V7]

### 11.2 Caratteri

**IBM Plex Sans** per tutto il testo, **IBM Plex Mono** per i codici di prenotazione.

- Famiglia professionale e gratuita (licenza SIL OFL), pensata per le interfacce.
- La versione monospazio è della stessa famiglia: nei codici 0 e O, 1 e l non si confondono, senza cambiare stile.
- Non è Inter, uno dei segnali più riconoscibili dello stile "generato".
- Servita dall'app stessa con `@fontsource` (niente chiamate a Google), in formato woff2, con `font-display: swap`; si precaricano solo il peso normale e il semibold. [V10]

Alternativa ([decisione 2](#20-decisioni-che-spettano-a-te)): i caratteri del sistema (San Francisco su iPhone, Roboto su Android). Zero file da caricare, ma l'aspetto cambia da sistema a sistema.

### 11.3 Scala dei testi

Misure in `rem`, così seguono la dimensione del testo scelta nel telefono. Interlinea senza unità. Mai maiuscolo. [V9, C9]

| Nome | Dimensione | Interlinea | Peso | Dove |
|---|---|---|---|---|
| Titolo pagina | `clamp(1.5rem, 1.25rem + 1vw, 2rem)`: 24 px a 360 px di finestra, 28 a 800, 32 da 1200 | 1.2 | 600 | nome del viaggio (`h1`) |
| Titolo sezione | 1.25rem (20 px) | 1.3 | 600 | "Programma" (`h2`) |
| Titolo gruppo | 1rem (16 px) | 1.4 | 600 | "Prossimo", "Venerdì 14 maggio" (`h3`); titoli delle card |
| Testo | 1rem (16 px) | 1.5 | 400 | testo normale, campi |
| Testo piccolo | 0.875rem (14 px) | 1.45 | 400 | date, luoghi, navigazione |
| Minimo | 0.75rem (12 px) | 1.35 | 500 | solo "Giorno 1" e i numeri accanto alle sezioni |
| Codice | 1rem (16 px) | 1.5 | 500, Plex Mono | codici di prenotazione |

- I titoli vanno a capo in modo bilanciato (`text-wrap: balance`), i paragrafi evitano l'ultima parola da sola (`text-wrap: pretty`). [L4]
- I paragrafi sono larghi al massimo 60 caratteri (`max-inline-size: 60ch`). [V8]
- I campi da compilare sono almeno a 1rem: sotto i 16 px Safari su iPhone ingrandisce la pagina. [L8]

### 11.4 Spazi

Una base da 4 px, scelta apposta (non è una scala "a rapporto fisso" come quella di Every Layout, e va bene così). [V6]

| Nome | Valore | Esempi |
|---|---|---|
| `--s1` | 0.25rem (4 px) | tra icona e testo piccolo |
| `--s2` | 0.5rem (8 px) | tra titolo e sottotitolo; tra le righe di un gruppo |
| `--s3` | 0.75rem (12 px) | spazio interno dei pulsanti piccoli |
| `--s4` | 1rem (16 px) | margini del telefono, spazio interno delle card |
| `--s5` | 1.5rem (24 px) | tra gruppi della stessa sezione; tra le colonne del computer |
| `--s6` | 2rem (32 px) | tra blocchi grandi ("Prossimo" e "Da sistemare") |
| `--s7` | 3rem (48 px) | in fondo, sopra il pulsante fisso |

### 11.5 Forme e bordi

- Angoli: 8 px per campi e pulsanti, 12 px per card e finestre, 4 px per lo stato "In corso". Niente pillole.
- Le card hanno un bordo da 1 px `--border` e nessuna ombra.
- **Niente linee tra le righe** di una lista: le separa lo spazio (8 px dentro un gruppo, 24 px tra gruppi). [V3]

### 11.6 Ombre

Una sola ombra, usata solo per ciò che galleggia sopra il resto: il pulsante fisso, la barra delle sezioni quando è attaccata in alto, i menu e le finestre. [V11]

```css
:root {
  --shadow-color: 40deg 8% 40%; /* grigio caldo, preso dallo sfondo */
  --shadow-float:
    0.5px 1px 1px hsl(var(--shadow-color) / 0.075),
    1px 2px 2px hsl(var(--shadow-color) / 0.075),
    2px 4px 4px hsl(var(--shadow-color) / 0.075),
    4px 8px 8px hsl(var(--shadow-color) / 0.075),
    8px 16px 16px hsl(var(--shadow-color) / 0.075);
}
```

Cinque strati che raddoppiano (come nell'esempio di Josh Comeau), lo spostamento verticale sempre doppio di quello orizzontale: la luce arriva sempre dallo stesso punto.

### 11.7 Pulsanti

Quattro livelli. In ogni schermata c'è **un solo** pulsante principale. [V2, Hick]

| Livello | Aspetto | Esempi |
|---|---|---|
| Principale | fondo accento, testo bianco | "Aggiungi attività", "Salva" |
| Secondario | fondo bianco, bordo `--border-strong`, testo scuro | "Vai al giorno", "Copia", "Annulla" nelle finestre |
| Terziario | solo testo accento, sottolineato al passaggio del mouse | "Apri il programma", "Ripristina" |
| Pericoloso | testo rosso; fondo rosso solo nel pulsante finale di conferma | "Elimina prenotazione" |

Tutti alti almeno 44 px. Ogni elemento toccabile ha 5 stati: normale, passaggio del mouse, premuto, focus da tastiera, disattivato (solo i pulsanti, mai le sezioni [N4]).

### 11.8 Icone e movimento

- **Lucide** (gratuita, licenza ISC), stessa griglia da 24 px e stesso spessore. 20 px nelle righe, 24 px nella barra in alto, 16 px accanto al testo piccolo. Le icone accompagnano sempre un testo; "‹" e "⋯" hanno un nome per i lettori di schermo.
- Transizioni: 150 ms per i colori, 250 ms per finestre e menu. Con "Riduci movimento" attivo nel telefono si spengono (`prefers-reduced-motion`).

### 11.9 Cose vietate

Per restare professionali e non sembrare "fatti dall'intelligenza artificiale":
- niente sfumature di colore (gradienti);
- niente emoji nell'interfaccia;
- niente illustrazioni messe per riempire;
- niente pillole colorate sopra i titoli;
- niente riquadri con numeri grandi stile cruscotto;
- niente MAIUSCOLO per etichette e titoli;
- niente ombre colorate o marcate, niente ombre sulle card normali;
- niente linee tra le righe;
- niente dati inventati nei disegni: solo quelli del database;
- niente più di un colore d'accento.

---

## 12. I componenti

### 12.1 L'elenco

Ogni componente è un file. Quelli generici stanno in `components/ui/`, quelli del viaggio in `components/trip/` (13.2).

| Componente | Cartella | Cosa fa | Stati da disegnare |
|---|---|---|---|
| `Button` | ui | i 4 livelli dell'11.7 | normale, mouse, premuto, focus, disattivato, "sto salvando" |
| `CopyButton` | ui | copia un codice | normale, "Copiato" per 2 s, non disponibile (12.2) |
| `Sheet` | ui | finestra per i moduli: dal basso sul telefono, al centro sul computer (`<dialog>` del browser) | aperta, con errore |
| `ConfirmDialog` | ui | conferma per prenotazioni e viaggio | normale, con nome da scrivere |
| `EmptyState` | ui | titolo, frase, una azione [C6] | una variante per sezione |
| `InlineError` | ui | errore vicino a dove è successo, con "Riprova" [C7] | – |
| `UndoRow` | ui | "Hai eliminato «Cena a Trastevere» · Ripristina" al posto della riga | – |
| `Skeleton` | ui | blocchi grigi per le aree grandi [C8] | – |
| `TripHeader` | trip | "‹ Tutti i viaggi", "⋯", titolo, date, stato | normale |
| `TripStatus` | trip | "Tra 161 giorni" / "In corso" / "Concluso" | 5 varianti (9.1) |
| `SectionNav` | trip | la barra delle 4 sezioni (orizzontale sul telefono, colonna sul computer) | aperta, non aperta, focus |
| `NextUp` | trip | il blocco "Prossimo" | prenotazione, attività, nascosto |
| `TodoList` | trip | "Da sistemare" | con voci, "Tutto in ordine" |
| `DayHeader` | trip | "Venerdì 14 maggio · Giorno 1" | normale, oggi, attaccato in alto |
| `ActivityRow` | trip | riga del programma | con o senza ora, con o senza luogo |
| `BookingCard` | trip | summary card della prenotazione | con codice, senza codice, compatta (nel Programma) |
| `ChecklistRow` | trip | voce della valigia | da fare, pronta, in errore |
| `PackingProgress` | trip | "1 di 4 pronte" + `<progress>` | 0, parziale, completa (verde) |
| `AddButton` | trip | pulsante fisso "Aggiungi…" | per sezione, con menu nella Panoramica |

Rispetto alla versione 1: **tolto `Toast`** (gli avvisi in fondo allo schermo); **aggiunti** `Button`, `ConfirmDialog`, `InlineError`, `UndoRow`.

### 12.2 "Copia" sul telefono: un problema da sapere

Il browser permette di copiare negli appunti (`navigator.clipboard`) solo da una pagina sicura: un indirizzo `https://` oppure `localhost`. Quando apri l'app dal telefono con l'indirizzo del computer in casa (per esempio `http://192.168.1.20:5173`) la pagina **non** è sicura e "Copia" non può funzionare.

Soluzione in due parti:
1. il codice si seleziona tutto con un tocco (`user-select: all`), così lo copi dal menu del telefono;
2. se `navigator.clipboard` manca, il pulsante "Copia" non compare: non mostriamo un pulsante che non funziona.

Quando l'app sarà pubblicata su `https://` (Fase C) "Copia" funzionerà ovunque.

---

## 13. Il codice: struttura, dati, cosa cambia

### 13.1 Lo scheletro HTML

Le regioni della pagina, nell'ordine del codice (che è anche l'ordine visivo). [A1, A2, A3, A4]

```html
<body>
 <div id="root">                            <!-- qui React disegna l'app -->
  <a class="skip-link" href="#contenuto">Vai al contenuto</a>

  <div class="trip-page">                   <!-- disegnato da TripLayout -->
  <header>                                  <!-- regione "banner" -->
    <a href="/">‹ Tutti i viaggi</a>
    <button aria-haspopup="menu">⋯ <span class="visually-hidden">Altre azioni del viaggio</span></button>
  </header>

  <main id="contenuto">                      <!-- uno solo per pagina -->
    <div class="trip-intro">
      <h1>Weekend a Roma</h1>
      <p>ven 14 – dom 16 maggio 2027 · 3 giorni</p>
      <p>Tra 161 giorni</p>
      <nav aria-label="Sezioni del viaggio">
        <a href="/trips/4" aria-current="page">Panoramica</a>
        <a href="/trips/4/programma">Programma</a>
        <a href="/trips/4/prenotazioni">Prenotazioni</a>
        <a href="/trips/4/valigia">Valigia</a>
      </nav>
    </div>

    <section aria-labelledby="titolo-sezione">
      <h2 id="titolo-sezione" tabindex="-1">Panoramica</h2>
      <!-- h3 per i gruppi: Prossimo, Da sistemare, Giorno per giorno -->
    </section>
  </main>

  <aside aria-label="In evidenza">           <!-- solo da 1200 px -->
    <!-- Prossimo, Da sistemare -->
  </aside>
  </div>
 </div>
</body>
```

`tabindex="-1"` sul titolo serve solo a spostarci il focus via codice quando cambi sezione (13.4); con il tasto Tab non ci si ferma.

### 13.2 Le cartelle

La stessa idea di Astro (pagine, layout, componenti) applicata a React. [A1]

```
client/src/
├── main.tsx                 avvio: carica gli stili e il router
├── App.tsx                  l'elenco delle rotte (13.3)
├── styles/
│   ├── reset.css            reset di Josh Comeau [L4]
│   ├── tokens.css           colori, spazi, testi, ombre (capitolo 11)
│   └── primitives.css       Stack, Cluster, Center, Switcher… [L3]
├── layouts/
│   ├── AppLayout.tsx        link "Vai al contenuto" + <Outlet/>
│   └── TripLayout.tsx       carica il viaggio, intestazione, barra, <Outlet/>
├── pages/
│   ├── TripsPage.tsx        la lista dei viaggi (esiste già)
│   └── trip/
│       ├── OverviewPage.tsx   Panoramica
│       ├── SchedulePage.tsx   Programma
│       ├── BookingsPage.tsx   Prenotazioni
│       └── PackingPage.tsx    Valigia
├── components/
│   ├── ui/                  Button, CopyButton, Sheet, EmptyState…
│   └── trip/                TripHeader, SectionNav, BookingCard…
├── lib/
│   ├── api.ts               tutte le chiamate al server in un posto
│   ├── dates.ts             formati delle date e conto alla rovescia
│   └── trip.ts              calcoli: Prossimo, Da sistemare, giorni
└── types.ts                 i tipi (esiste già)
```

**Da oggi a dopo:**

| File di oggi | Diventa |
|---|---|
| `pages/TripDetailPage.tsx` | `layouts/TripLayout.tsx` + `pages/trip/OverviewPage.tsx` |
| `components/Activities.tsx` | `pages/trip/SchedulePage.tsx` + `components/trip/ActivityRow.tsx` |
| `components/Booking.tsx` | `pages/trip/BookingsPage.tsx` + `components/trip/BookingCard.tsx` |
| `components/Checklist.tsx` | `pages/trip/PackingPage.tsx` + `components/trip/ChecklistRow.tsx` |
| `index.css`, `App.css` (stili del modello Vite) | `styles/reset.css`, `tokens.css`, `primitives.css`; `App.css` eliminato |
| `assets/hero.png`, `react.svg`, `vite.svg` | eliminati (nessun file li usa) |
| `fetch(...)` sparsi in 5 file | `lib/api.ts` |
| `alert(...)` in 5 file | `InlineError` e messaggi dentro i moduli |

### 13.3 Le rotte

Rotte annidate di React Router: `TripLayout` disegna intestazione e barra, e `<Outlet/>` è il posto dove compare la sezione aperta.

```tsx
<Routes>
  <Route element={<AppLayout />}>
    <Route index element={<TripsPage />} />
    <Route path="trips/:id" element={<TripLayout />}>
      <Route index element={<OverviewPage />} />
      <Route path="programma" element={<SchedulePage />} />
      <Route path="prenotazioni" element={<BookingsPage />} />
      <Route path="valigia" element={<PackingPage />} />
    </Route>
  </Route>
</Routes>
```

- **I dati si caricano una volta sola**, in `TripLayout`: viaggio, prenotazioni, attività e valigia. Le sezioni li ricevono con `useOutletContext()`. Oggi ogni componente fa la sua richiesta; la Panoramica invece ha bisogno di tutto insieme.
- I link della barra sono `NavLink`: React Router aggiunge da solo `aria-current="page"` a quello aperto.

### 13.4 Comportamenti da programmare

| Cosa | Come |
|---|---|
| Focus dopo il cambio di sezione | in `TripLayout`, quando cambia l'indirizzo, `titolo.focus()` sull'`h2` (13.1) |
| Titolo della scheda del browser | `document.title = "Programma – Weekend a Roma"` |
| Programma aperto su oggi | se il viaggio è in corso, scorrere fino a `#2027-05-15` all'apertura |
| Giorni sotto la barra attaccata | `scroll-margin-top` sui titoli dei giorni, così la barra non li copre |
| Spunta immediata in Valigia [Doherty] | la casella cambia subito; se il server risponde con un errore torna com'era e compare `InlineError` sulla riga |
| Eliminare e ripristinare | la riga sparisce e chiamiamo `DELETE`; "Ripristina" rifà un `POST` con gli stessi dati (e per la valigia anche lo stato "pronta") |
| Eliminazioni controllate | oggi le chiamate `DELETE` non guardano la risposta del server: se fallisce, la voce sparisce lo stesso. Va controllato `res.ok` |

### 13.5 Il CSS in tre file

Si importano in quest'ordine in `main.tsx`: `reset.css`, `tokens.css`, `primitives.css`. Gli stili dei componenti vengono dopo.

**reset.css** (estratto dal reset di Josh Comeau [L4]):

```css
*, *::before, *::after { box-sizing: border-box; }
*:not(dialog) { margin: 0; }
body { line-height: 1.5; -webkit-font-smoothing: antialiased; }
img, picture, svg { display: block; max-width: 100%; }
input, button, textarea, select { font: inherit; }
p, h1, h2, h3 { overflow-wrap: break-word; }
p { text-wrap: pretty; }
h1, h2, h3 { text-wrap: balance; }
#root { isolation: isolate; }
```

Josh Comeau avverte di non mettere un reset in un progetto già esistente senza controllare tutto: il nostro è piccolo, e nella fase 1 controlliamo le due pagine una per una.

**primitives.css** (i mattoni di Every Layout che ci servono [L3]):

| Mattone | A cosa serve | Dove lo usiamo |
|---|---|---|
| Stack | spazio verticale regolare tra gli elementi | ovunque: sezioni, card, liste |
| Cluster | elementi in fila che vanno a capo se non c'è spazio | barra delle sezioni, pulsanti, "Treno · ven 14 maggio" |
| Center | contenuto centrato con una larghezza massima | il contenitore da 720 px |
| Box | riquadro con spazio interno | card |
| Sidebar | due parti affiancate che si impilano quando lo spazio finisce | ora + attività; icona + testo |
| Switcher | elementi affiancati che diventano uno sotto l'altro sotto una certa larghezza | i pulsanti delle finestre (Annulla / Salva) |

```css
.stack > * + * { margin-block-start: var(--stack-space, var(--s4)); }
.cluster { display: flex; flex-wrap: wrap; align-items: center; gap: var(--cluster-space, var(--s2)); }
.center { box-sizing: content-box; max-inline-size: 45rem; margin-inline: auto; padding-inline: var(--s4); }
```

**Le colonne del computer** (10.2), con Grid [L6]:

```css
@media (min-width: 52.5em) {          /* 840 px */
  .trip-page { padding-inline: var(--s5); max-inline-size: 84.75rem; margin-inline: auto; } /* 1356 px */
  main { display: grid; grid-template-columns: 15rem minmax(0, 45rem); gap: var(--s5); }
  .trip-intro { position: sticky; top: var(--s5); align-self: start; }
}
@media (min-width: 75em) {            /* 1200 px */
  .trip-page { display: grid; grid-template-columns: minmax(0, 1fr) 18.75rem; gap: var(--s5); }
  .trip-page > header { grid-column: 1 / -1; }  /* la barra in alto occupa tutta la riga */
}
```

**Container query** per la card prenotazione [L2]: quando la card è larga almeno 30em, il codice va a destra del titolo invece che sotto.

### 13.6 Lista di controllo "difensiva"

Da Defensive CSS e da Josh Comeau [L5]. Ogni regola si prova con i casi difficili dei dati veri.

| Problema | Regola CSS | Caso di prova |
|---|---|---|
| Testi lunghi che spingono fuori la riga | `min-width: 0` sugli elementi flex e grid che contengono testo | "Passeggiata: Pantheon, Piazza Navona, Fontana di Trevi" |
| Titolo che tocca il pulsante accanto quando va a capo | uno spazio fisso tra titolo e azione | "Frecciarossa Roma → Milano 18:00" accanto a "⋯" |
| Righe che devono stare su una riga sola | `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` | "Giorno per giorno" |
| Elementi in fila che escono dallo schermo | `flex-wrap: wrap` | barra delle sezioni a 360 px; pulsanti delle finestre |
| Una card da sola che si allarga su tutta la riga | `repeat(auto-fill, minmax(…))` invece di `auto-fit` [L7] | "Alloggi" con 1 sola card sul computer |
| Elemento fisso dentro una griglia che non resta fermo | `align-self: start` | colonna sinistra del computer |
| La pagina che "salta" quando compare la barra di scorrimento | `scrollbar-gutter: stable` | cambio sezione sul computer |
| Zoom automatico su iPhone toccando un campo | campi a `1rem` [L8] | "Aggiungi alla valigia" |
| Livelli che si coprono (barra, pulsante fisso, finestre) | `isolation: isolate` su `#root` | scorrere con un menu aperto |

### 13.7 Dati

La versione base **funziona con i dati di oggi**. Due aggiunte facoltative alla tabella `bookings` ([decisione 4](#20-decisioni-che-spettano-a-te)):

| Aggiunta | Perché | Senza |
|---|---|---|
| `time` (ora, facoltativa) | nel database l'ora oggi è scritta nel titolo ("… 8:00", "… 18:00"): con un campo vero il treno entra nel Programma al posto giusto e "Prossimo" sa l'ora | le prenotazioni stanno in un riquadro in cima al giorno, anche il treno delle 18:00 (9.3) |
| `end_date` (data, facoltativa) | un hotel occupa più notti: "dal 14 al 16" | l'hotel compare solo nel giorno di arrivo |

Altre cose da sistemare nel server:
- mancano le rotte per **modificare** attività e prenotazioni (`PUT`), che servono per "⋯ → Modifica";
- un codice vuoto può arrivare come `null` o come testo vuoto: il client tratta i due casi allo stesso modo (la riga "Codice" non compare).

### 13.8 Librerie nuove

| Libreria | Perché |
|---|---|
| `lucide-react` | icone; si importano solo quelle usate |
| `@fontsource/ibm-plex-sans`, `@fontsource/ibm-plex-mono` | caratteri serviti dall'app stessa (2–3 pesi) |

Niente librerie di componenti già fatti: costruirli è anche il modo per imparare.

---

## 14. Testi, date e tono

- **Tono:** frasi brevi, seconda persona, niente punti esclamativi. "Nessuna prenotazione. Aggiungi il primo treno, volo o hotel." [C6]
- **Maiuscole:** solo l'iniziale. "Da sistemare", "Venerdì 14 maggio". [C9]
- **Date** sempre con `Intl.DateTimeFormat("it-IT")`, mai scritte a mano, tutte in `lib/dates.ts`:

| Dove | Esempio |
|---|---|
| Intestazione | ven 14 – dom 16 maggio 2027 |
| Intestazione, viaggio a cavallo di due mesi | ven 30 apr – dom 2 mag 2027 |
| Titoli dei giorni | Venerdì 14 maggio |
| Righe e card | ven 14 maggio |
| Ore | 09:30 (24 ore) |

- **Etichette che dicono cosa fanno** [C5]:

| Invece di | Scriviamo |
|---|---|
| + | Aggiungi attività |
| Vedi tutto | Mostra tutti i 12 giorni |
| Elimina? | Eliminare «Frecciarossa Milano → Roma 8:00»? |
| Errore | Non riesco a salvare: il server non risponde. |
| Si è verificato un problema | Non riesco a salvare: manca la data. |
| null | (non mostriamo niente) |

- **Successo:** nessun messaggio quando il risultato si vede già (l'attività compare nella lista, la finestra si chiude). [C7]
- **Eliminare:**

| Cosa elimini | Cosa succede | Perché |
|---|---|---|
| Voce della valigia, attività | sparisce subito; al suo posto "Hai eliminato «Cena a Trastevere» · Ripristina", che resta finché non cambi sezione o fai un'altra azione | si rifà facilmente; niente scadenza [A7]; il messaggio è dove hai agito [C7] |
| Prenotazione | finestra: "Eliminare «Frecciarossa Milano → Roma 8:00»? Perderai anche il codice PNR4K7." con [Elimina prenotazione] e [Annulla] | il codice è difficile da ritrovare |
| Viaggio | finestra in cui scrivi il nome del viaggio per confermare | elimina tutto quello che contiene |

"Annulla" (chiudere una finestra) e "Ripristina" (riavere ciò che hai eliminato) sono due funzioni diverse e hanno due nomi diversi. [A8]

---

## 15. Accessibilità

| Regola | Come la rispettiamo |
|---|---|
| Contrasto del testo ≥ 4,5:1 | tutte le coppie dell'11.1 sono misurate |
| Contrasto di bordi utili e icone ≥ 3:1 | bordi dei campi `#8F8B84` (3,39:1) |
| Zone da toccare ≥ 44 × 44 px | righe da 48 px, pulsanti alti almeno 44 px |
| Non solo il colore | lo stato ha sempre un testo; la sezione aperta ha anche la linea sotto |
| Regioni della pagina | `header`, `nav` con nome, un solo `main`, `aside` solo dove serve; ogni `section` legata al suo titolo (13.1) |
| Titoli | `h1` nome del viaggio, `h2` sezione, `h3` gruppi; nessun livello saltato |
| Navigazione | link con `aria-current="page"`, **non** `role="tablist"`: ogni sezione è una pagina, non una scheda |
| Cambio di sezione | il focus va sul titolo della sezione; cambia il titolo della scheda del browser |
| Tastiera | link "Vai al contenuto" come primo elemento; l'ordine del Tab segue quello visivo; niente `tabindex` positivi |
| Focus visibile | contorno accento da 2 px staccato di 2 px; mai `outline: none` |
| Azioni con lo stesso nome | "Copia codice di …", "Altre azioni per …": testo nascosto che dice su cosa agisce il pulsante [C2] |
| Finestre | `<dialog>` del browser: chiude con Esc e tiene il focus dentro |
| Messaggi | "Copiato" ed errori annunciati con una regione `aria-live="polite"`; caricamento con `role="status"` e `aria-busy` |
| Niente scadenze | "Ripristina" senza timer [A7] |
| Testo ingrandibile | misure in `rem`; la pagina regge lo zoom al 200% e il testo grande del telefono |
| Movimento | rispetto di `prefers-reduced-motion` |

---

## 16. Stati della pagina

| Stato | Cosa si vede |
|---|---|
| Caricamento sotto 1 secondo | niente: compare direttamente la pagina [C8] |
| Caricamento più lungo | intestazione e liste come blocchi grigi, mai uno per ogni riga; annunciato ai lettori di schermo |
| Errore del server | nel posto del contenuto: "Non riesco a caricare il viaggio: il server non risponde." + [Riprova] |
| Viaggio inesistente | "Questo viaggio non esiste più." + [Torna a tutti i viaggi] |
| Viaggio appena creato | "Da sistemare" elenca da solo "Nessuna prenotazione" e "Nessuna attività", ognuno con il suo link: non serve una schermata di benvenuto a parte |
| Sezione vuota | `EmptyState`: titolo, frase, **un** pulsante [C6] |
| Errore su una riga (spunta, eliminazione) | messaggio sotto la riga + [Riprova]; la riga torna com'era |
| Errore in un modulo | messaggio sopra il campo sbagliato, dentro la finestra, che resta aperta [C7] |
| Viaggio in corso | il Programma si apre su oggi; "In corso · giorno 2 di 3"; "Prossimo" in evidenza |
| Viaggio concluso | niente "Prossimo" né "Da sistemare"; tutto il resto si consulta |

---

## 17. Piano di lavoro a fasi

Ogni fase finisce con qualcosa che si vede e si prova. La colonna "Cosa studi" rimanda alle risorse del [capitolo 21](#21-risorse-per-imparare).

| Fase | Cosa facciamo | Cosa studi prima | Risultato |
|---|---|---|---|
| **0a. Schemi in grigio** | Schemi A e B (8.4) sul telefono, con i dati veri; misura delle etichette a 360 px; prova dei 3 compiti con un amico | MDN, "Structuring documents" (la parte sulla pianificazione); GOV.UK Tabs | scegliamo A o B (decisione 6) |
| **0b. Disegno** | Un solo disegno curato, telefono e computer, con i dati veri, nel canvas | Refactoring UI (i capitoli gratuiti); Josh Comeau sulle ombre | lo approvi o lo correggi **prima** del codice |
| **1. Fondamenta** | reset, token, mattoni di layout, caratteri, icone; via gli stili e le immagini di Vite | Josh Comeau, CSS reset; Every Layout (assiomi, Stack); web.dev, Typography; Flexbox Froggy | l'app di oggi cambia aspetto subito |
| **2. Struttura** | `AppLayout`, `TripLayout`, rotte annidate, barra con `NavLink`, focus sul titolo, `document.title`, dati caricati una volta | documentazione di React Router; Full Stack Open (parte su React Router); web.dev, Structure e Focus | si naviga tra 4 sezioni ancora vuote |
| **3. Prenotazioni** | summary card, "Copia", rotta `PUT`; `time` ed `end_date` se approvi la decisione 4 | GOV.UK Summary list; Full Stack Open parte 3 (Express); Odin, corso NodeJS | prima sezione completa |
| **4. Programma** | giorni, righe, "Senza orario", giorni attaccati in alto, "Vai al giorno" | CSS-Tricks, guida a Grid; Defensive CSS | programma ordinato; bug dell'ordinamento risolto |
| **5. Valigia** | righe con casella, avanzamento, "Già pronte", spunta immediata | GOV.UK Task list | |
| **6. Panoramica** | Prossimo, Da sistemare, Giorno per giorno (`lib/trip.ts`, `lib/dates.ts`) | – (logica sulle date) | la pagina iniziale del viaggio |
| **7. Moduli ed eliminazioni** | `Sheet`, `ConfirmDialog`, "Ripristina", errori nei moduli | Full Stack Open parte 2 (moduli e server) | basta `alert()` |
| **8. Stati** | caricamento, sezioni vuote, errori con "Riprova" | Primer, Loading ed Empty states | |
| **9. Computer** | colonne da 840 e 1200 px, container query | web.dev, Macro e Micro layouts; Grid Garden | |
| **10. Verifica** | le prove del capitolo 18 | web.dev, Learn Accessibility | |

Dopo, lo stesso sistema si applica alla **lista dei viaggi** (la home): colori, testi e componenti saranno già pronti.

---

## 18. Come verificheremo che funziona

| Prova | Come | Obiettivo |
|---|---|---|
| Schede o pagina unica | fase 0a: 3 compiti sugli schemi A e B | scegliere con dei fatti (decisione 6) |
| Prova in grigio | guardare la pagina finita in bianco e nero | si capisce lo stesso cosa conta di più |
| Test dei 5 secondi | mostri la Panoramica a un amico per 5 secondi | sa dire dove va, quando, cosa c'è dopo |
| Compito "codice" | "Trova il codice dell'hotel" partendo dalla lista dei viaggi | meno di 10 secondi |
| Compito "domani" | "Cosa fate sabato mattina?" | meno di 10 secondi |
| Compito "valigia" | "Segna che hai preso le scarpe" | al primo tentativo |
| Testi lunghi | i casi della tabella 13.6, e un viaggio con un nome lungo | niente testi tagliati male o sovrapposti |
| Schermo stretto | finestra a 360 px | le 4 etichette su una riga |
| Contrasti | strumento di controllo del contrasto | testo ≥ 4,5:1, bordi ≥ 3:1 |
| Zoom | zoom del browser al 200% e testo grande del telefono | tutto leggibile, niente scorrimento laterale |
| Tastiera | solo Tab, Invio, Esc | si arriva a tutto, il focus si vede sempre |
| Lettore di schermo | VoiceOver su iPhone: elenco dei titoli e delle regioni | i titoli e le regioni del 13.1 ci sono tutti |
| Lighthouse (Chrome) | sezione Accessibilità | punteggio ≥ 95 |
| Telefono vero | iPhone e Android, collegati in `http://` | "Copia" sparisce e il codice si seleziona con un tocco (12.2) |

---

## 19. Cosa non facciamo in questa versione

| Cosa | Perché |
|---|---|
| Scorrimento laterale tra le sezioni | poco scoperto [N6]; le regole di Material Design non si sono potute rileggere; si può aggiungere dopo |
| Titolo che si rimpicciolisce nella barra quando scorri | serve JavaScript che osserva lo scorrimento; non è essenziale |
| Mappa | le attività non hanno coordinate: servirebbe un servizio esterno per trasformare gli indirizzi in posizioni |
| Tema scuro | prima quello chiaro; con le variabili CSS sarà facile dopo |
| Foto e illustrazioni | scelta di stile |
| Spese | Fase C; il posto nella barra è già previsto |
| Amici e condivisione | richiedono account e login (Fase C) |
| Meteo e suggerimenti | servono servizi esterni |

---

## 20. Decisioni che spettano a te

| # | Decisione | Proposta | Alternative |
|---|---|---|---|
| 1 | Colore d'accento | blu Tirreno `#1A5E9A` | verde petrolio `#0F6B66`, terracotta `#A4451F`, indaco `#3F3D99` |
| 2 | Caratteri | IBM Plex Sans + Mono | caratteri di sistema (più veloci, meno personalità) |
| 3 | Nomi delle sezioni | Panoramica · Programma · Prenotazioni · Valigia | "Itinerario" invece di "Programma"; "Da portare" invece di "Valigia" |
| 4 | Aggiungere `time` ed `end_date` alle prenotazioni | sì, nella fase 3 (oggi l'ora è scritta nei titoli) | no, restano senza orario |
| 5 | Scorrimento laterale tra le sezioni | rimandato | farlo subito, come scorciatoia |
| 6 | Sezioni separate o pagina unica sul telefono | decidere con la prova della fase 0a; se pareggiano, sezioni separate | decidere subito senza prova |

---

## 21. Risorse per imparare

Tutti i link che mi hai mandato, valutati per questo progetto. "Fase" dice quando ti servono (capitolo 17).

### 21.1 Riferimenti e corsi

| Risorsa | Cos'è | Gratis? | Utilità | Fase |
|---|---|---|---|---|
| [MDN, Structuring documents](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Structuring_documents) | lezione sulle regioni della pagina e su come pianificare un sito | sì | **Alta** | 0a, 2 |
| [MDN, Learn web development](https://developer.mozilla.org/en-US/docs/Learn_web_development) | indice del corso di MDN | sì | Media: serve per trovare le lezioni | sempre |
| [web.dev Learn](https://web.dev/learn) | corsi di Google: Responsive Design, Accessibility, CSS, Forms | sì | **Alta**: i capitoli su layout, testi, struttura e focus sono la base delle regole L1, L2, V8–V10, A1–A4 | 1, 2, 9, 10 |
| [Astro, Project structure](https://docs.astro.build/en/basics/project-structure/) | come Astro divide le cartelle | sì | Bassa (è un altro framework), ma l'idea pagine / layout / componenti la usiamo (13.2) | 2 |
| [Svelte tutorial](https://svelte.dev/tutorial) | corso interattivo di Svelte | sì | Bassa: altro framework | – |
| [The Odin Project](https://www.theodinproject.com/) | percorso completo di sviluppo web | sì (si regge su donazioni) | **Alta**: corsi React, NodeJS, JavaScript, HTML e CSS. Il corso Databases sta nel percorso Ruby on Rails: non ho verificato se vale anche per SQLite | 2, 3, 7 |
| [freeCodeCamp](https://www.freecodecamp.org/learn) | corsi con certificati | – | **Non caricato** (pagina vuota) | – |
| [Full Stack Open](https://fullstackopen.com/en/) | corso dell'Università di Helsinki: React, Node.js, Express, TypeScript | sì (licenza CC BY-NC-SA) | **Alta**, il più vicino al tuo progetto. Subito: parti 0–3 (React, server, Express). Poi: 7 (hook personalizzati), 9 (TypeScript), 4 e 5 (test). La 13 (database relazionali) è da controllare rispetto a SQLite. I titoli delle parti dopo la 1 vengono da un riassunto della pagina: controllali sull'indice | 2, 3, 7 |

### 21.2 CSS

| Risorsa | Cos'è | Gratis? | Utilità | Fase |
|---|---|---|---|---|
| [Josh W. Comeau](https://www.joshwcomeau.com/) | blog con articoli interattivi | articoli sì, corsi a pagamento | **Alta**: [CSS reset](https://www.joshwcomeau.com/css/custom-css-reset/), [ombre](https://www.joshwcomeau.com/css/designing-shadows/), guide interattive a Flexbox e Grid | 0b, 1 |
| Kevin Powell (YouTube) | video su CSS | – | **Non caricato** (YouTube ha chiesto il consenso ai cookie) | – |
| [CSS-Tricks](https://css-tricks.com/) | articoli e guide di riferimento | sì | Media: [guida a Flexbox](https://css-tricks.com/snippets/css/a-guide-to-flexbox/) e [guida a Grid](https://css-tricks.com/snippets/css/complete-guide-grid/) da tenere aperte mentre programmi | 4, 9 |
| [Every Layout](https://every-layout.dev/) | libro sui "mattoni" di layout | in parte (assiomi e scala gratis, il libro è a pagamento) | Media: l'idea dei mattoni e la misura di 60 caratteri | 1 |
| [Ahmad Shadeed](https://ishadeed.com/) e [Defensive CSS](https://defensivecss.dev/) | articoli e consigli brevi per un CSS che non si rompe | sì | **Alta**: la lista del 13.6 | 4, 9 |
| [Refactoring UI](https://www.refactoringui.com/) | libro di design per chi programma | a pagamento (2 capitoli gratis) | Media: dall'indice abbiamo preso le regole V2–V5; il libro intero non l'ho letto | 0b |

### 21.3 Esperienza d'uso e sistemi di design

| Risorsa | Cos'è | Gratis? | Utilità | Fase |
|---|---|---|---|---|
| [Nielsen Norman Group](https://www.nngroup.com/articles/) | ricerche sull'usabilità | articoli sì | **Alta**: le regole N1, N2, N5–N8, C1, C5 | 0a |
| [Laws of UX](https://lawsofux.com/) | 30 leggi di psicologia per le interfacce | sì | Media: dà i nomi alle cose (capitolo 5) | 0a |
| [GOV.UK Design System](https://design-system.service.gov.uk/) | componenti del governo britannico, provati su milioni di persone | sì | **Alta**: [Tabs](https://design-system.service.gov.uk/components/tabs/), [Summary list](https://design-system.service.gov.uk/components/summary-list/), [Task list](https://design-system.service.gov.uk/components/task-list/), [Back link](https://design-system.service.gov.uk/components/back-link/) | 0a, 3, 5 |
| [Primer](https://primer.style/product/ui-patterns/) (GitHub) | sistema di design di GitHub | sì | **Alta**: caricamento, schermate vuote, messaggi (C6–C8, C10) | 8 |
| Polaris (Shopify) | sistema di design di Shopify | – | **Non ottenuto**: l'indirizzo porta a un indice di componenti senza regole | – |
| Material Design 3 (Google) | sistema di design di Android | – | **Non leggibile**: le pagine su schede, pulsante fisso e avvisi si caricano solo con JavaScript; due pagine sul layout non esistono più. Al loro posto ho letto la documentazione Android sulle classi di larghezza (N10) | – |

### 21.4 Gallerie di ispirazione

| Risorsa | Cosa mostra | Gratis? | Utilità |
|---|---|---|---|
| [Awwwards](https://www.awwwards.com/) | siti premiati: agenzie, portfolio, negozi | sì da sfogliare | Bassa: quasi solo siti "vetrina", non app |
| [SiteInspire](https://www.siteinspire.com/) | siti curati per stile | sì | Bassa–media: utile per tipografia e impaginazioni pulite |
| [One Page Love](https://onepagelove.com/) | siti di una sola pagina | sì, alcuni modelli a pagamento | Bassa: pagine promozionali |
| [Astro themes](https://astro.build/themes) | modelli per Astro | in parte | Bassa: blog e siti vetrina, altro framework |
| Godly | galleria | – | **Non letto**: l'indirizzo rimanda a un altro sito (recent.design) |
| Land-book | galleria | – | **Non caricato** (accesso negato) |

**In sintesi:** le gallerie mostrano soprattutto siti promozionali, non interfacce da usare tutti i giorni. Per la nostra pagina valgono molto di più GOV.UK, Primer e NN/g.

### 21.5 Esercizi

| Risorsa | Cos'è | Gratis? | Utilità | Fase |
|---|---|---|---|---|
| [Frontend Mentor](https://www.frontendmentor.io/) | progetti da realizzare partendo da un disegno | parte gratis, parte a pagamento | **Alta**: allenarsi a trasformare un disegno in codice | dopo la fase 2 |
| [Flexbox Froggy](https://flexboxfroggy.com/) | gioco per imparare Flexbox | sì | Media: mezz'ora prima della fase 1 | 1 |
| [Grid Garden](https://cssgridgarden.com/) | gioco per imparare Grid | sì | Media: mezz'ora prima della fase 9 | 9 |

### 21.6 Il metodo della guida che hai incollato

La guida proponeva: mappa del sito → schema a blocchi senza colori → pezzi che si ripetono → cartelle. È esattamente il metodo del [capitolo 3](#3-il-metodo-due-strutture-quattro-passi), e MDN dice la stessa cosa.

---

## 22. Fonti

**Struttura e navigazione**
- MDN, [Structuring documents](https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content/Structuring_documents)
- Nielsen Norman Group, [The Difference Between Information Architecture and Navigation](https://www.nngroup.com/articles/ia-vs-navigation/)
- Nielsen Norman Group, [Hamburger Menus and Hidden Navigation Hurt UX Metrics](https://www.nngroup.com/articles/hamburger-menus/)
- Nielsen Norman Group, [People find navigation on mobile even behind a hamburger](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/)
- Nielsen Norman Group, [Basic Patterns for Mobile Navigation](https://www.nngroup.com/articles/mobile-navigation-patterns/)
- Nielsen Norman Group, [Tabs, Used Right](https://www.nngroup.com/articles/tabs-used-right/)
- Nielsen Norman Group, [Mobile Carousels](https://www.nngroup.com/articles/mobile-carousels/)
- GOV.UK Design System, [Tabs](https://design-system.service.gov.uk/components/tabs/) e [Back link](https://design-system.service.gov.uk/components/back-link/)
- Android Developers, [Use window size classes](https://developer.android.com/develop/ui/compose/layouts/adaptive/use-window-size-classes) e [Support different screen sizes](https://developer.android.com/guide/topics/large-screens/support-different-screen-sizes)
- Android Developers, [Layouts and navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns)
- Apple, [Human Interface Guidelines: Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)
- Astro, [Project structure](https://docs.astro.build/en/basics/project-structure/)

**Organizzare le informazioni e i contenuti**
- Ben Shneiderman, [The Eyes Have It (1996)](https://webspace.science.uu.nl/~telea001/uploads/VACourse/Shneiderman96.pdf) e la sintesi di [data.europa.eu](https://data.europa.eu/apps/data-visualisation-guide/the-information-seeking-mantra)
- Nielsen Norman Group, [Progressive Disclosure](https://www.nngroup.com/articles/progressive-disclosure/)
- Nielsen Norman Group, [Cards: UI-Component Definition](https://www.nngroup.com/articles/cards-component/)
- Nielsen Norman Group, [Information Scent](https://www.nngroup.com/articles/information-scent/)
- Nielsen Norman Group, [Designing Empty States in Complex Applications](https://www.nngroup.com/articles/empty-state-interface-design/)
- GOV.UK Design System, [Summary list](https://design-system.service.gov.uk/components/summary-list/), [Task list](https://design-system.service.gov.uk/components/task-list/), [Notification banner](https://design-system.service.gov.uk/components/notification-banner/), [Error summary](https://design-system.service.gov.uk/components/error-summary/)
- GOV.UK, [A to Z style guide](https://guidance.publishing.service.gov.uk/writing-to-gov-uk-standards/style-guides/a-to-z-style-guide/) (voce sulle maiuscole)
- Primer, [Empty states](https://primer.style/product/ui-patterns/empty-states/), [Loading](https://primer.style/product/ui-patterns/loading/), [Notification messaging](https://primer.style/product/ui-patterns/notification-messaging/)
- [Laws of UX](https://lawsofux.com/)

**Aspetto visivo**
- Nielsen Norman Group, [Proximity Principle in Visual Design](https://www.nngroup.com/articles/gestalt-proximity/)
- Nielsen Norman Group, [5 Principles of Visual Design in UX](https://www.nngroup.com/articles/principles-visual-design/)
- [Refactoring UI](https://www.refactoringui.com/) (indice dei capitoli)
- Josh W. Comeau, [Designing Beautiful Shadows in CSS](https://www.joshwcomeau.com/css/designing-shadows/)
- web.dev, [Learn Responsive Design: Typography](https://web.dev/learn/design/typography)
- Every Layout, [Axioms](https://every-layout.dev/rudiments/axioms/) e [Modular scale](https://every-layout.dev/rudiments/modular-scale/)
- Apple, [Human Interface Guidelines: Typography](https://developer.apple.com/design/human-interface-guidelines/typography) e [UI Design Dos and Don'ts](https://developer.apple.com/design/tips/)
- designsystems.com (Figma), [Space, Grids, and Layouts](https://designsystems.com/space-grids-and-layouts)
- Radix, [Composing a color palette](https://www.radix-ui.com/colors/docs/palette-composition/composing-a-palette)
- Designers Italia, [Design system .italia](https://designers.italia.it/argomenti/design-system)
- Built In, [AI Makes Bad Design Look Good Enough](https://builtin.com/articles/ai-design-slop-era) e Gigazine, [analisi dei siti "generati"](https://www.gigazine.net/gsc_news/en/20260423-design-slop) (fonti d'opinione, usate solo per l'elenco delle cose da evitare)

**Layout e CSS**
- web.dev, [Macro layouts](https://web.dev/learn/design/macro-layouts), [Micro layouts](https://web.dev/learn/design/micro-layouts) e [Media queries](https://web.dev/learn/design/media-queries)
- Every Layout, [Layouts](https://every-layout.dev/layouts/)
- Josh W. Comeau, [A Modern CSS Reset](https://www.joshwcomeau.com/css/custom-css-reset/)
- Ahmad Shadeed, [Defensive CSS](https://defensivecss.dev/)
- CSS-Tricks, [A Complete Guide to Flexbox](https://css-tricks.com/snippets/css/a-guide-to-flexbox/) e [A Complete Guide to CSS Grid](https://css-tricks.com/snippets/css/complete-guide-grid/)

**Accessibilità**
- web.dev, [Content structure](https://web.dev/learn/accessibility/structure) e [Keyboard focus](https://web.dev/learn/accessibility/focus)
- W3C, [What's New in WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
- W3C, [Understanding SC 1.4.3: Contrast (Minimum)](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum)
- WebAIM, [Contrast and Color Accessibility](https://webaim.org/articles/contrast/)
- MDN, [Clipboard API](https://developer.mozilla.org/en-US/docs/Web/API/Clipboard_API) (disponibile solo nelle pagine sicure)

**App di viaggio**
- TripIt, [App Store](https://apps.apple.com/us/app/-/id311035142) e [recensione di Going](https://www.going.com/guides/tripit-review)
- Wanderlog, [sito](https://wanderlog.com), [mappe di viaggio](https://wanderlog.com/travel-maps) e [recensione di Stowaway (BYU)](https://stowawaymag.byu.edu/wanderlog-your-way)
- Google, [Planning a trip? Google can help](https://blog.google/products/travel/planning-trip-google-can-help/) e [Search Engine Land](https://searchengineland.com/trips-consolidates-googles-travel-offerings-317052)
- Airbnb, [centro assistenza sulle prenotazioni](https://www.airbnb.com/help/article/2064) e [It's Nice That sul redesign dell'app](https://www.itsnicethat.com/articles/airbnb-app-redesign-140525)

**Limiti della ricerca**
- Non si sono aperte: freeCodeCamp (pagina vuota), Land-book (accesso negato), Godly (rimanda a un altro sito), il canale di Kevin Powell (consenso di YouTube), Polaris (solo un indice), le pagine di Material Design 3 (servono JavaScript, o non esistono più), le anteprime di Refactoring UI (pagina inesistente).
- Letti solo in parte: la parte finale della pagina GOV.UK *Summary list* e i titoli delle parti di Full Stack Open dopo la 1 vengono da un riassunto automatico; dei mattoni di Every Layout ho letto le descrizioni dell'indice, non le singole pagine; di Defensive CSS ho letto 5 consigli per intero e degli altri solo i titoli (`scrollbar-gutter`, elementi fissi nelle griglie, zoom dei campi su iPhone); di Primer non ho letto le pagine su salvataggio e navigazione.
- Non esiste documentazione pubblica ufficiale sulla struttura interna di TripIt, Wanderlog e Airbnb: le descrizioni vengono da recensioni, schede degli store e articoli.
- I valori che usiamo davvero (contrasti, 44 pt, 16 px, classi di larghezza Android, soglie di caricamento di Primer) vengono da fonti primarie.
