# Collaudo, rilascio e ritorno indietro

Breve guida per portare sul sito la revisione di qualità del 23 dicembre 2026. Finché non fai i passi della parte 2, il sito resta com'è.

## 1. Provarla sul Mac, senza toccare dati veri

Dalla cartella `client/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run lint` e `npm run build` | regole e tipi |
| `npm test` | le regole dell'app (date, conti, sincronizzazione) |
| `npm run test:browser` | l'app in Chrome: con server finto, compilata senza rete, e con il server vero su un database in memoria |
| `npm run test:ordinaria` | la build ordinaria. Prima serve `npm run build` coi valori finti di Firebase: `VITE_FIREBASE_API_KEY=finta VITE_FIREBASE_PROJECT_ID=finto VITE_FIREBASE_APP_ID=finta` |
| `npm run test:passaggio` | il passaggio dalla versione di prima a questa, il ritorno compatibile e il rientro. Serve la storia di Git |

Dalla cartella `server/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run controlla`, `npm run lint` | tipi e regole |
| `npm test` | conti, letture, cambi |
| `npm run test:db` | il server vero su un database in memoria che poi sparisce, compresi due telefoni simulati insieme, copia e ripristino |
| `npm run test:postgres` | due richieste insieme su due connessioni vere. Serve un PostgreSQL vuoto **su questo computer**, indicato in `POSTGRES_PROVA`; senza, si ferma e dice che non ha provato niente. Come accenderne uno con Docker: [piano-maestro.md, parte 3](piano-maestro.md#3-postgresql-vero-due-connessioni) |
| `npm run prova:transizione` | app e database di prima e di adesso in tutte le combinazioni, migrazione interrotta, copia in un secondo database. In fondo dice **se si può tornare indietro, e con che cosa** |

La build ordinaria è stata provata in una copia pulita con valori inventati. Quella vera la fa Vercel: la sua configurazione resta da controllare. I risultati sono in [piano-maestro.md](piano-maestro.md).

`test:browser` accende da solo i suoi server, tutti finti o in memoria, sulle porte 5190, 5192, 5194, 5197, 5198, 5199, 5200 e 5201. La guida usa la 5195, il confronto di velocità la 5196. Se una porta è occupata si ferma e lo dice: chiudi quello che la usa e rilancia. Dopo le prove i server si spengono.


## 2. Pubblicare, in quest'ordine

**Prima di cominciare**: qualcuno ha fatto le prove della parte 4 sui telefoni; sul Mac le prove della parte 1 sono verdi, e `prova:transizione` finisce con «AMMESSO solo il ritorno compatibile». Se dice «NON DISPONIBILE», non pubblicare: non avresti una strada per tornare indietro.

**La chiave di Gemini.** In [Google AI Studio](https://aistudio.google.com), alla voce delle chiavi, guarda se il progetto della chiave ha la **fatturazione attiva**. Le [condizioni di Google](https://ai.google.dev/gemini-api/terms) (lette il 24 dicembre 2026) chiedono i servizi a pagamento per le app usate da persone in Europa. Se non è attiva, prima di dare Kippu ad altri attivala, oppure togli `GEMINI_API_KEY`: l'app dice che la lettura non è attiva e si compila a mano. Nella pagina Logs dello stesso progetto spegni i registri: per l'interfaccia che usa Kippu partono accesi.

**Il viaggio per i controlli.** Prima di tutto crea tu un viaggio inventato, «Prova rilascio», da solo e senza compagni. Tutti i controlli qui sotto si fanno lì, con dati inventati. Non si aprono e non si toccano i viaggi veri, neanche per una visita da cancellare subito: gli altri la vedrebbero e riceverebbero la notifica. Alla fine lo elimini.

1. **Copia di sicurezza**, da `server/`: `npm run copia:sito`. Il file finisce in `server/copie/` e contiene dati veri: resta sul Mac. *Fermati se* il comando dà errore o dice «Copiate 0 righe».
2. **Aggiorna il database del sito**, da `server/`: `npm run aggiungi-tabelle:sito`. Aggiunge quattro colonne e non cancella niente. Se si interrompe annulla tutto e si rilancia. *Fermati se* non finisce con «Fatto»: il sito di adesso continua a funzionare com'è.
   - `trips.invito_scade`: gli inviti già mandati valgono altri 30 giorni
   - `notifiche_token.dettagli`: di base le notifiche non mostrano dettagli
   - `utenti.eliminazione`: per completare un'eliminazione interrotta
   - `richieste.impronta`: per riconoscere i doppioni
3. **Controlla il sito di adesso**: in «Prova rilascio» aggiungi una visita. Deve funzionare come prima.
4. **Pubblica** il codice (commit e push).
5. **Controlla**: in «Prova rilascio» crea una visita e cancellala. Se compare «Kippu si sta aggiornando» manca il passo 2.
6. **Chiedi a tutti di aprire Kippu una volta con la rete**, chiuderla del tutto e riaprirla. La seconda volta è la versione nuova. I titoli già scaricati restano.

L'app di prima funziona con il database aggiornato: tra il passo 2 e il 4 non c'è fretta. Al contrario no.

## 3. Se qualcosa va storto

**Non usare «Promote to Production» sulla versione di prima.** Sembra il modo più svelto, ma quella versione (`a8f06fb`):

- fa entrare nei viaggi chiunque abbia un link d'invito **scaduto**;
- **cancella dal telefono le modifiche non ancora inviate** scritte con la versione nuova, perché non ne riconosce il nome;
- non butta le copie dei viaggi scritte dalla versione nuova quando esci dall'account.

Le prime due sono state riprodotte. In ordine di preferenza:

### A. Correggere andando avanti

Se il problema è in un punto solo, si corregge e si pubblica di nuovo. È la strada normale.

### B. Fermare solo gli inviti

Se il problema è negli inviti: su Vercel, Settings → Environment Variables, aggiungi `INVITI_FERMI` con valore `1` e ripubblica la stessa versione (Redeploy). Nessuno apre o usa un link, il resto funziona. Per riaprirli togli la variabile e ripubblica.

### C. Il ritorno compatibile

È la versione di prima con dentro solo quello che serve a non fare danni: il controllo sugli inviti, e la lettura di quello che la nuova ha lasciato sui telefoni. È in `server/strumenti/ritorno.patch`. Si prepara in un ramo a parte:

```bash
git switch -c ritorno-compatibile a8f06fb
```

Poi prendi la correzione dal ramo di questa revisione e la applichi:

```bash
git show quality/kippu-correzioni-mirate:server/strumenti/ritorno.patch | git apply
```

Poi un commit, e si pubblica **quel ramo**. Prima di farlo, `npm run prova:transizione` (dal ramo nuovo) deve dire che è ammesso: controlla gli inviti nuovi, validi, scaduti, cambiati e di chi è già dentro.

Che cosa sapere:

- **Il database si lascia com'è.** Il ritorno lo legge e ci scrive, anche dopo che la nuova ha salvato.
- **Le modifiche rimaste sui telefoni** ripartono. Le scelte fra due versioni e le modifiche rifiutate invece no: non si copre il lavoro degli altri, ma la scelta va rifatta. Se puoi, prima fai aprire Kippu a tutti con la rete finché la striscia in alto sparisce.
- **È provvisorio.** Tornano gli altri difetti della versione di prima, per esempio le copie che restano sul telefono di chi viene tolto da un viaggio. Va bene per qualche ora, non per restarci.
- **Rientrare** nella versione corrente è provato: la modifica scritta prima del ritorno arriva una volta sola.

### D. I dati

Il ripristino (`npm run ripristina -- copie/nome-file`) serve solo se i dati si sono rovinati, e funziona solo su un database **vuoto**. Crea un ramo nuovo su Neon, ripristina lì, controlla, e solo dopo cambia l'indirizzo. Non svuotare mai quello in uso. Quello che è stato scritto dopo la copia non c'è.

## 4. Da provare sui telefoni veri

Il computer non può dimostrare queste cose. **Nessuna è stata fatta.** Serve un indirizzo di prova in https, separato dal sito, e un viaggio inventato con due PDF inventati. Come crearlo, passo per passo: [indirizzo-di-prova.md](indirizzo-di-prova.md).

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
| 9 | Con la versione nuova appena pubblicata sull'indirizzo di prova, apri Kippu e metti l'aereo **dopo due secondi**. Chiudi, riapri; poi rimetti la rete e riapri due volte | Senza rete si apre comunque, vecchia o nuova. Con la rete passa alla nuova | «Kippu non è pronto senza rete» o pagina bianca: non pubblicare |
| 10 | Tocca «Crea viaggio» e metti subito l'aereo. Chiudi, riaccendi la rete, riapri e riprova | Un viaggio solo nell'elenco | Se sono due: scrivi in che ordine hai toccato |
| 11 | Dai Biglietti apri un titolo dall'icona Kippu, poi torna indietro | Si torna a Kippu | Se il PDF resta senza un modo per uscire |
| 12 | Impostazioni → Accessibilità → Testo più grande, al massimo; poi lo zoom della pagina in Safari al 200% | Niente tagliato né fuori dallo schermo | Una foto del punto |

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
| 9 | Come 9, 10 e 11 dell'iPhone | Uguale | Uguale |
| 10 | Impostazioni → Schermo → Dimensioni carattere al massimo, poi apri Home, Programma e un modulo | Niente tagliato né fuori dallo schermo | Una foto del punto |

### Con tutti e due

| Passi | Deve succedere |
| --- | --- |
| Stessa visita: uno cambia l'ora, l'altro il luogo, il secondo in modalità aereo | Restano tutte e due le modifiche, uguali sui due telefoni |
| Stessa visita, due orari, uno in modalità aereo | Compare la scelta; «Decidi dopo» resta anche riaprendo |
| Togli una persona dal viaggio mentre ha l'app chiusa | Riaprendo con la rete il viaggio non c'è più, neanche dopo in modalità aereo |
| Esci e fai entrare l'altro account | Nessun dato del primo |
| Con una modifica non inviata, «Esci da tutti i dispositivi» | Dice quante modifiche perderesti, e lascia sincronizzare prima |
| Un biglietto al sole a mezzogiorno e al buio | Orario e codice si leggono |
| Mezz'ora di uso, scorrendo Biglietti e Mappa. Segna la batteria prima e dopo, e confrontala con mezz'ora di un'altra app di mappe | Niente scatti; consumo simile |
| Una mail inventata letta con Gemini | Compila il modulo, o dice perché no |
| Il file `.ics` in un calendario di prova Apple e Google | Orari giusti, hotel a giorni interi |
