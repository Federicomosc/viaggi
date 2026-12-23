# Collaudo, rilascio e ritorno indietro

Breve guida per portare sul sito la revisione di qualità del 23 dicembre 2026. Finché non fai i passi della parte 2, il sito resta com'è.

## 1. Provarla sul Mac, senza toccare dati veri

Dalla cartella `client/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run lint` e `npm run build` | regole e tipi |
| `npm test` | le regole dell'app (date, conti, sincronizzazione) |
| `npm run test:browser` | l'app in Chrome: con server finto, compilata senza rete, e con il server vero su un database in memoria |

Dalla cartella `server/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run controlla`, `npm run lint` | tipi e regole |
| `npm test` | conti, letture, cambi |
| `npm run test:db` | il server vero su un database in memoria che poi sparisce, compresi due telefoni simulati insieme, copia e ripristino |
| `npm run prova:transizione` | app e database di prima e di adesso in tutte le combinazioni, migrazione interrotta, copia in un secondo database |

La build ordinaria è stata provata in una copia pulita con valori inventati. Quella vera la fa Vercel: la sua configurazione resta da controllare. I risultati sono in [verifica-finale.md](verifica-finale.md).

## 2. Pubblicare, in quest'ordine

**Prima di cominciare**: qualcuno ha fatto le prove della parte 4 sui telefoni; sul Mac le prove della parte 1 sono verdi; nessun compagno sta usando Kippu in quel momento, se puoi.

1. **Copia di sicurezza**, da `server/`: `npm run copia:sito`. Il file finisce in `server/copie/` e contiene dati veri: resta sul Mac. *Fermati se* il comando dà errore o dice «Copiate 0 righe».
2. **Aggiorna il database del sito**, da `server/`: `npm run aggiungi-tabelle:sito`. Aggiunge quattro colonne e non cancella niente. Se si interrompe annulla tutto e si rilancia. *Fermati se* non finisce con «Fatto»: il sito di adesso continua a funzionare com'è.
   - `trips.invito_scade`: gli inviti già mandati valgono altri 30 giorni
   - `notifiche_token.dettagli`: di base le notifiche non mostrano dettagli
   - `utenti.eliminazione`: per completare un'eliminazione interrotta
   - `richieste.impronta`: per riconoscere i doppioni
3. **Controlla il sito di adesso**: apri un viaggio e aggiungi una visita di prova. Deve funzionare come prima.
4. **Pubblica** il codice (commit e push).
5. **Controlla**: crea una visita di prova e cancellala. Se compare «Kippu si sta aggiornando» manca il passo 2.
6. **Chiedi a tutti di aprire Kippu una volta con la rete**, chiuderla del tutto e riaprirla. La seconda volta è la versione nuova. I titoli già scaricati restano.

L'app di prima funziona con il database aggiornato: tra il passo 2 e il 4 non c'è fretta. Al contrario no.

## 3. Tornare alla versione precedente

- **Il codice**: su Vercel, Deployments → la versione di prima → Promote to Production. **Il database si lascia com'è**: la versione di prima lo legge e ci scrive, anche dopo che la nuova ha salvato.
- **Le modifiche rimaste sui telefoni**: quelle semplici ripartono anche con la versione di prima. Le scelte fra due versioni e le modifiche rifiutate no: se puoi, prima fai aprire Kippu a tutti con la rete finché la striscia in alto sparisce.
- **Gli inviti**: la versione di prima non guarda la scadenza. Se un link vecchio non deve più valere, cambialo.
- **I dati**: il ripristino (`npm run ripristina -- copie/nome-file`) serve solo se i dati si sono rovinati, e funziona solo su un database **vuoto**. Crea un ramo nuovo su Neon, ripristina lì, controlla, e solo dopo cambia l'indirizzo. Non svuotare mai quello in uso. Quello che è stato scritto dopo la copia non c'è.

## 4. Da provare sui telefoni veri

Il computer non può dimostrare queste cose. **Nessuna è stata fatta.** Serve un indirizzo di prova in https (su Vercel, un'anteprima con un database di prova: non quello del sito) e un viaggio inventato con due PDF inventati.

**Come annotare**: modello, versione del sistema, browser, app installata o no, ora, esito. Fotografa lo schermo solo sul viaggio inventato, e taglia nome, email e notifiche di altre app.

### iPhone, con Safari

| # | Passi | Deve succedere | Se non va, guarda |
| --- | --- | --- | --- |
| 1 | Condividi → Aggiungi alla schermata Home. Apri dall'icona ed entra | Si apre senza la barra di Safari | Se torna all'accesso: scrivi se succede ogni volta o solo la prima |
| 2 | Impostazioni → Prepara per l'uso offline, tocca il bottone | Ogni titolo diventa verde | Quale file resta indietro, e la scritta accanto |
| 3 | Modalità aereo **e Wi-Fi spento**. Chiudi l'app scorrendola via, riavvia il telefono, riaprila | La Home si apre; il primo titolo si vede con al massimo tre tocchi | Pagina bianca, accesso, o «manca»: sono tre difetti diversi |
| 4 | Senza rete cambia l'ora di una visita, chiudi, riapri, riaccendi la rete | «1 modifica da inviare», poi sparisce; una sola visita, con l'ora nuova | Conta le visite e scrivi che cosa dice la striscia |
| 5 | Installa la versione di prima, scarica i titoli, pubblica la nuova sull'indirizzo di prova, apri una volta, chiudi, aereo, riapri | Tutto c'è ancora | Se i titoli mancano, non pubblicare |
| 6 | Attiva le notifiche, blocca lo schermo, fai cambiare qualcosa all'altro telefono | Arriva «C'è una novità in un tuo viaggio», senza dettagli | Impostazioni di iOS → Notifiche → Kippu |
| 7 | VoiceOver: trova il treno, apri il titolo, lascia vuoti due campi e salva | Si sentono nome, stato e i due errori | Il comando che resta muto |
| 8 | Lascia passare più di 7 giorni senza aprirla, poi aprila senza rete | I titoli ci sono, oppure Kippu dice che mancano | iOS può cancellare le copie: mai un verde falso |

### Android, con Chrome

| # | Passi | Deve succedere | Se non va, guarda |
| --- | --- | --- | --- |
| 1 | Menu → Installa app. Apri dall'icona ed entra | Si apre a schermo pieno | Se manca «Installa» |
| 2 | Come 2 dell'iPhone | Uguale | Uguale |
| 3 | Come 3, chiudendo da App recenti e riavviando | Uguale | Uguale |
| 4 | Riempi quasi tutta la memoria, togli una copia e riscaricala | «Spazio insufficiente», mai un verde | Quanto spazio era libero |
| 5 | Come 4 e 5 dell'iPhone | Uguale | Uguale |
| 6 | Come 6 dell'iPhone, poi esci dall'account e fai cambiare un'altra cosa | La prima arriva, la seconda no | Impostazioni → Notifiche → Kippu |
| 7 | TalkBack, come 7 | Uguale | Uguale |
| 8 | Il tasto Indietro con un modulo scritto a metà | Chiede se continuare o scartare | Che cosa si è perso |

### Con tutti e due

| Passi | Deve succedere |
| --- | --- |
| Stessa visita: uno cambia l'ora, l'altro il luogo, il secondo in modalità aereo | Restano tutte e due le modifiche, uguali sui due telefoni |
| Stessa visita, due orari, uno in modalità aereo | Compare la scelta; «Decidi dopo» resta anche riaprendo |
| Togli una persona dal viaggio mentre ha l'app chiusa | Riaprendo con la rete il viaggio non c'è più, neanche dopo in modalità aereo |
| Esci e fai entrare l'altro account | Nessun dato del primo |
| Un biglietto al sole a mezzogiorno e al buio | Orario e codice si leggono |
| Mezz'ora di uso, scorrendo Biglietti e Mappa. Segna la batteria prima e dopo, e confrontala con mezz'ora di un'altra app di mappe | Niente scatti; consumo simile |
| Una mail inventata letta con Gemini | Compila il modulo, o dice perché no |
| Il file `.ics` in un calendario di prova Apple e Google | Orari giusti, hotel a giorni interi |
