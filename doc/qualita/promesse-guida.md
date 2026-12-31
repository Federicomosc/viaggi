# Le 57 promesse della guida, una per una

Confronto del 24 dicembre 2026 tra la guida (`doc/guida-kippu`) e l'app. Ogni riga dice che cosa si è controllato e dove sta la prova, così si può rifare.
Le prove col nome tra apici sono in `client/e2e/*.spec.ts`, `client/src/*/*.test.ts` e `server/src/*test.ts`. Rotte, tabelle, comandi, file, colori e messaggi li confronta da solo `node doc/guida-kippu/controlla.mjs`.

Risultato: 52 dimostrate, 5 dimostrate solo in parte (serve un telefono, un account Google o Gemini veri), 0 smentite. Quattro erano sbagliate e sono state corrette: una nell'app, una nel server, due nella guida.

| ID | Promessa | Che cosa si è controllato | Prova | Esito |
| --- | --- | --- | --- | --- |
| G001 | Versione di riferimento | La guida dice «Mac, 23 dicembre» e «non ancora sul sito»: data e riquadro si rivedono a ogni rilascio | lettura | ✓ |
| G002 | Viaggi di gruppo | Tutti vedono e cambiano tutto tranne i privati degli altri | `unione.dbtest` e `richiesta.dbtest` (chi è fuori: 404 ovunque; privati), `vero` (due persone sulla stessa visita) | ✓ |
| G003 | Indirizzi e riapertura | Ogni pagina ha il suo indirizzo; si riapre l'ultimo viaggio | `esiti` (go, selecttrip), `ordinaria` (si apre da un indirizzo interno) | ✓ |
| G004 | Account | Email o Google, password di almeno 6 caratteri, password dimenticata | `scenari` A (account nuovo) con l'accesso finto | parziale: l'accesso Google vero si prova solo a mano |
| G005 | Invito ricevuto | Si vede il viaggio prima di entrare; scaduto lo dice | `scenari` A, `qualita` (invito scaduto), `viaggio.dbtest` | ✓ |
| G006 | Installazione | iPhone e Android | manifesto e postino in `ordinaria` e `finale` | parziale: il gesto sul telefono è da fare a mano |
| G007 | I miei viaggi | Saluto, conto alla rovescia, altri, già fatti, mete | `promesse` G007 | ✓ |
| G008 | Crea o modifica viaggio | 9 copertine, 366 giorni al massimo | `promesse` G008, `richiesta.dbtest` (date impossibili, 366 giorni) | ✓ |
| G009 | Comandi comuni | Logo, lente, campanella, +, barra in basso | `esiti` (add, bell, search, more, trips), `grafica` (misure) | ✓ |
| G010 | Aggiungi | Prenotazione, attività, spesa, lettura, tappa, valigia, documento, invito | `esiti` (add, addkind, newpack, newdoc, newstop, invite) | ✓ |
| G011 | Cerca | Tappe, biglietti, programma, spese, valigia, documenti; ⌘K | `promesse` G011: una ricerca per ogni tipo | ✓ |
| G012 | Panoramica | Copertina, In arrivo, Oggi, guide, consigli, Da sistemare | `viaggio`, `giappone`, `esiti` (deck, city) | ✓ |
| G013 | Avvio e scorciatoie | Viaggio vuoto: da dove cominciare | `viaggio` (viaggio di esempio e vuoto), `esiti` (leggimail) | ✓ |
| G014 | Le tue città | La foto apre le sue idee; distanza, giorno proposto, niente doppioni; il modulo già scritto | `idee`, `esiti` (idea: attività, pranzo alle 12:30, hotel, tappa) | ✓ |
| G015 | Da sistemare | Trasporti, notti, da prenotare, valigia, giorni vuoti; assegna, riapri | `esiti` (task, assign, fix), `comandi` (resolve, undo), `tempo.test` (notti) | ✓ |
| G016 | Programma | Mese e settimana, dito di lato, Scegli data | `promesse` G016, `esiti` (calendar, period, pickday) | ✓ |
| G017 | Agenda | Mattina, pomeriggio, sera; hotel della notte; giorno libero | `kippu`, `esiti` (free, expand) | ✓ |
| G018 | Attività | Sei categorie, Cerca online, Come ci arrivi | `esiti` (newact, activity, locate), `qualita` | ✓ |
| G019 | Tappa | Città e date; «In giornata» | `scenari` B, `qualita` (una tappa si sposta con la sua durata) | ✓ |
| G020 | Piani alternativi | Al massimo tre; in comune il già prenotato | `piani.test` (6 prove), `qualita` | ✓ |
| G021 | Terzo piano | Parte da quello che guardi | `piani.test`, `esiti` (nuovopiano) | ✓ |
| G022 | Mappa | Viaggio, Giorno, Idee; pannello che si trascina; 3D | `promesse` G022, `esiti` (mapview, reframe, tilt) | ✓ |
| G023 | Cerca luoghi | Prima nel viaggio, poi online; categorie; 5 km; 30 risultati | `esiti` (explore, globalSearch, found) | **corretto**: toccando una categoria mentre la mappa si apriva non succedeva niente |
| G024 | Idee | Salva, metti in programma, sparisce dalle idee | `promesse` G024, `esiti` (savemap, starplace) | ✓ |
| G025 | Biglietti | Tipi, ricerca e filtri, conto | `esiti` (bookfilter, cercabiglietti, refine, bookstate) | ✓ |
| G026 | Dettaglio e allegati | Allega, togli, tassista, stato della copia | `esiti` (allega, collega, detach), `giappone`, `finale` (copie) | ✓ |
| G027 | Eliminazioni | 8 secondi per annullare, anche riaprendo | `qualita` (due annulla; riaperta l'app), `sincro.test` | ✓ |
| G028 | Nuova prenotazione | Sei tipi, errori sotto il campo, chiede prima di scartare | `qualita` (4 prove) | ✓ |
| G029 | Sigle degli aeroporti | Città e fuso dalla sigla | `kippu` | ✓ |
| G030 | Importa prenotazioni | Incollare non manda niente; più biglietti | `promesse` G030, `qualita`, `comandi` (letta, scartaletta) | ✓ |
| G031 | Video e immagini | Al massimo 30 immagini e la voce dei primi 90 secondi; di YouTube solo il link | `momenti.test`, `leggi.test`, `idee.spec`, limiti in `leggi.ts` e `file.ts` | parziale: la lettura vera di Gemini costa, non provata |
| G032 | Limite di lettura | 20 a persona e 20 in tutto al giorno | `allegati.dbtest` (le letture si contano) | ✓ |
| G033 | Spese e budget | Valute, cambio del giorno, senza cambio resta fuori | `qualita`, `cambi.test`, `esiti` (budget, spval) | ✓ |
| G034 | Ripartizione | Uguale, importi, %, quote; 100 € in tre | `promesse` G034, `conti.test` | ✓ |
| G035 | Saldi | Meno passaggi possibile; Salda non muove denaro | `qualita` (i conti tornano al centesimo), `comandi` (salda) | ✓ |
| G036 | Valigia | Due liste, ritorno, gruppi pronti | `esiti` (toggle, vlista, vkit), `qualita` (ritorno) | ✓ |
| G037 | Consigli per la valigia | Motivo, scarta, aggiungi tutti | `esiti` (vsi, vno, vtutti) | ✓ |
| G038 | Meteo | Previsioni e anno scorso separati | `qualita` (previsioni e anno scorso) | ✓ |
| G039 | Documenti | Categorie, filtri, 4 e 50 MB | `qualita` (filtri), `allegati.dbtest` (spazio) | ✓ |
| G040 | Visibilità dei file | Nasce privato; si chiede prima di condividere | `tutto.dbtest`, `richiesta.dbtest`, `comandi` (share), `esiti` (privacy) | ✓ |
| G041 | Guida e passaporto | Capitoli della città, timbri | `esiti` (city, passport, stamp), `kippu` | ✓ |
| G042 | Compagni | 30 giorni, cambia link, chi può togliere chi | `richiesta.dbtest`, `unione.dbtest`, `permessi.test`, `esiti` (togli, nuovolink) | ✓ |
| G043 | Impostazioni | Nome, date, tema, dispositivi | `esiti` (custom, profilo, theme), `richiesta.dbtest` (accorciare il viaggio) | ✓ |
| G044 | Elimina account | Passa a un altro o sparisce; i conti restano | `account.dbtest`, `due-connessioni` (gare) | **corretto nel server**: due eliminazioni insieme lasciavano un viaggio senza nessuno |
| G045 | PDF | Copertina, giro, giorni, appunti, codici solo se chiesti | `promesse` G045, `giappone` | ✓ |
| G046 | Calendario | Fusi del posto, hotel a giorni interi | `kippu`, `calendario.test` | ✓ |
| G047 | Notifiche di gruppo | A chi arrivano e che cosa dicono | `spese.dbtest` (a chi va, e a chi no), testi confrontati uno per uno nelle rotte | parziale: l'arrivo sul telefono è da provare a mano |
| G048 | Promemoria automatici | Un giorno e tre giorni prima, alle 7:00 di Greenwich | `notifiche.test`, orario in `vercel.json` | parziale: come sopra |
| G049 | Sincronizzazione | Ogni 10 secondi; campi diversi insieme, stesso campo si sceglie | `main.ts:33`, `unione.test`, `vero`, `dispositivi.dbtest` | ✓ |
| G050 | Offline | Copie, apertura immediata, preparazione, spazio finito, versione nuova | `finale`, `mirate`, `versioni`, `ordinaria`, `apertura` | ✓ |
| G051 | Ripresa dopo chiusura | Le modifiche ripartono alla riapertura | `kippu`, `sincro.test`, `scenari` F | ✓ |
| G052 | Protezione dai doppioni | Risposta persa: una riga sola | `richieste.dbtest`, `dispositivi.dbtest`, `mirate` Q02 e Q14, `due-connessioni` | ✓ |
| G053 | Computer | Menu a sinistra, ⌘K, Esc, frecce | `promesse` G053, `giappone` (emergenze). Con un testo scritto, il primo Esc svuota la ricerca e il secondo chiude | ✓ |
| G054 | Aspetto e movimento | Colori, tema scuro, Riduci movimento | `promesse` G054, `grafica`, `controlla.mjs` (i 6 colori) | ✓ |
| G055 | Architettura dichiarata | File, librerie, comandi, rotte, tabelle | `controlla.mjs`: ogni rotta e tabella, nei due sensi | **corretta la guida**: mancavano sei comandi |
| G056 | Controlli e messaggi | I messaggi del server e i limiti | `controlla.mjs`: i 37 messaggi elencati | **corretta la guida**: «Sto ancora salvando» non esiste più |
| G057 | Glossario | Le parole usate nell'app | lettura, contro i testi dell'app | ✓ |
| G058 | SideQuest | Missioni segrete (ognuno vede solo la sua), punti, abilità, sfide; altre città solo se tocchi «Scrivi» | `quest.test`, `quest.dbtest`, `quest` (18), `vero` (due telefoni), `esiti` | parziale: le missioni scritte da Gemini vero non sono provate |
