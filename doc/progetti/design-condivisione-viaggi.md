# Viaggi condivisi: design

> 2026-12-08 · da approvare

## Perché
Kippu è nata per organizzare i viaggi **insieme agli amici**. Ora che è online, gli amici possono usarla davvero, ma oggi:
- i viaggi non sono di nessuno: chi entra li vede e li modifica **tutti**;
- per far entrare qualcuno bisogna aggiungere la sua email a mano su Vercel (`ALLOWED_EMAILS`);
- "In viaggio insieme" contiene solo nomi scritti a mano, non persone vere.

L'obiettivo finale è pubblicare Kippu sull'**App Store**: deve funzionare per chiunque la scarichi.

## Obiettivi
- Ognuno entra con il suo account e vede **solo i suoi viaggi**: quelli che ha creato e quelli in cui è stato invitato.
- Si invita un amico in un viaggio con un **link**, da mandare su WhatsApp o dove si vuole. Chi lo apre entra con Google e si ritrova il viaggio nella sua Home.
- **Tutti uguali:** chi è nel viaggio vede e modifica tutto (programma, prenotazioni, valigia, percorso, nome e date).
- Solo il **creatore** può eliminare il viaggio e togliere una persona. Gli altri possono **uscire** da soli.
- **Nuovo link:** chiunque nel viaggio può cambiare il link; quello vecchio smette di funzionare.
- Kippu è **aperta a tutti**: chiunque può registrarsi e creare i suoi viaggi. Sparisce `ALLOWED_EMAILS`.

## Non obiettivi (per ora)
- Notifiche sul telefono e storico di chi ha modificato cosa: sono il **progetto successivo**, subito dopo questo (con Firebase Cloud Messaging, che vale sia per il sito sia per l'app dell'App Store). Senza viaggi condivisi non c'è nessuno a cui mandarle.
- Ruoli diversi (organizzatore/ospite): scartati, vedi sotto.
- Persone "solo nome" senza account: tutti scaricano l'app. Per chi non la usa basta scriverlo nella voce della Valigia: "Tenda (la porta Marco)".
- "Entra con Apple": Apple lo chiede alle app con "Entra con Google", ma arriva insieme al lavoro per l'App Store.
- Passare la proprietà di un viaggio a un altro, eliminare il proprio account.

## Cosa non deve mai succedere
- Che qualcuno veda o modifichi, anche solo con una richiesta scritta a mano, un viaggio in cui non è.
- Che il passaggio al nuovo database perda dati dei viaggi di adesso.

## Strade considerate
| Domanda | Strade | Scelta |
|---|---|---|
| Cosa può fare un invitato | **A. Tutti uguali**, solo il creatore elimina e toglie · B. Organizzatore e ospiti (gli ospiti guardano e spuntano) | **A**, scelta tua: è un'app tra amici, la condivisione serve a dividersi il lavoro. B voleva dire più regole e più schermate |
| Come si invita | **Link del viaggio** · invito con l'email Google dell'amico | **Link**, scelta tua: si manda su WhatsApp, non serve sapere l'email esatta, e con l'App Store lo stesso link potrà aprire l'app |
| Chi può usare Kippu | solo su invito · **aperta a tutti** | **Aperta**: un'app sull'App Store deve far registrare chiunque |
| Amici senza app | nomi scritti a mano collegabili dopo ("Chi sei?") · **solo persone con account** | **Solo account**, scelta tua: tutti scaricano l'app |
| Dove controllare "sei nel viaggio?" | controllo scritto a mano in ognuna delle ~25 rotte · **un controllo unico** davanti a tutte | **Controllo unico** (mia scelta, approvata con l'organizzazione): basta dimenticare una rotta per far vedere i viaggi di altri; un punto solo si controlla e si testa |

## Come si costruisce

### 1. Database
Si riusano le tabelle che ci sono, con qualche colonna in più:

| Tabella | Cambia |
|---|---|
| `utenti` | + `foto` (indirizzo della foto Google), aggiornata a ogni accesso: così gli altri vedono la tua foto |
| `trips` | + `creato_da` (uid del creatore, `REFERENCES utenti`) · + `invito` (codice casuale di 12 caratteri, `UNIQUE`, `NOT NULL`) |
| `members` | diventa "chi è nel viaggio": + `uid` (`REFERENCES utenti`, `NOT NULL`), `UNIQUE (trip_id, uid)`. Spariscono `name` e `is_me` |

`checklist.member_id` continua a puntare a `members.id`: "chi porta cosa" funziona come prima. Se una persona esce dal viaggio, le sue voci restano senza nessuno (`ON DELETE SET NULL`, c'è già).

Il codice d'invito: `crypto.randomBytes(9).toString("base64url")`, cioè 12 lettere e numeri impossibili da indovinare.

**Il passaggio dai dati di adesso** lo fa uno script, `npm run passa-a-condivisione` (in `server/src/`), una volta sola e tutto in una transazione: se qualcosa va storto non cambia niente.
1. Aggiunge le colonne nuove.
2. Trova il tuo uid in `utenti` (l'email gliela passi tu come argomento).
3. Tokyo e Roma: `creato_da` = tu, e un codice d'invito ciascuno.
4. La riga `is_me = 1` di ogni viaggio diventa tua (`uid` = tu); dove manca, la crea. Così le voci della Valigia assegnate a te restano tue.
5. Le persone "solo nome" (Giulia, Marco): il loro nome finisce nel testo delle voci assegnate a loro ("Biglietti stampati (Giulia)", "Scarpe comode (Marco)"), poi le righe vengono tolte.
6. Toglie `name` e `is_me`, mette `NOT NULL` e `UNIQUE`.

Lo script prima si prova su una **copia** del database (un "branch" di Neon, vedi Rischi), poi su quello vero. `schema.sql` si aggiorna con le tabelle nuove.

### 2. Server
**Login (`login.ts`):** controlla solo che il pass di Google sia vero. Via `ALLOWED_EMAILS` e il 403 "non sei tra gli ammessi". In `res.locals.utente` mette anche la foto (`picture` del pass).

**Il profilo esiste sempre:** il codice che oggi crea il profilo in `GET /api/me` diventa una funzione `assicuraProfilo(utente)`. La usano `GET /api/me`, la creazione di un viaggio e l'accettazione di un invito, perché `members.uid` punta a `utenti` e un amico nuovo potrebbe accettare l'invito prima che l'app abbia chiesto `/api/me`.

**Il controllo unico (`viaggio.ts`, nuovo):** un middleware agganciato in `index.ts` dopo il login e prima delle rotte.
- `/trips/:id` e `/trips/:id/...` → il viaggio è `:id`.
- `/activities/:id`, `/bookings/:id`, `/checklist/:id`, `/stops/:id`, `/members/:id` → cerca il `trip_id` della riga nella sua tabella (nome della tabella da un elenco fisso, mai dall'indirizzo così com'è).
- Se non c'è una riga in `members` con quel viaggio e il tuo uid → **404 "Viaggio non trovato"**, senza dire che esiste. Se sei dentro, mette in `res.locals.viaggio` l'id del viaggio e se sei il creatore.
- Le altre rotte (`/me`, `GET`/`POST /trips`, `/inviti/...`) passano senza controllo.

La parte che dall'indirizzo ricava "quale viaggio" è una funzione pura, con i suoi test (tutti gli indirizzi sopra, più quelli che devono passare oltre).

**Rotte che cambiano**
| Rotta | Dopo |
|---|---|
| `GET /api/trips` | solo i viaggi in cui sei (`JOIN members ... WHERE uid = tu`) |
| `GET /api/trips/:id` | come oggi, + `invito` e `sei_creatore` |
| `POST /api/trips` | crea il viaggio con `creato_da` e un codice d'invito, e ti mette in `members`, in una transazione |
| `DELETE /api/trips/:id` | solo il creatore (altrimenti 403 "Solo chi ha creato il viaggio può eliminarlo") |
| `GET /api/trips/:id/members` | ogni persona con `id`, `uid`, `name` (da `utenti.nome`), `foto`, `is_me` (calcolato: è il tuo uid?) e `creatore`. Tu per primo |
| `POST /api/trips/:id/members` | **tolta**: si entra solo con l'invito |
| `DELETE /api/members/:id` | se sei tu → esci (il creatore non può: 403 "Il creatore può solo eliminare il viaggio"); se è un altro → solo il creatore lo può togliere |

**Rotte nuove**
| Rotta | Cosa fa |
|---|---|
| `GET /api/inviti/:codice` | nome e date del viaggio, chi c'è (nomi e foto), e se ci sei già. Codice sbagliato o vecchio → 404 "Questo invito non è più valido" |
| `POST /api/inviti/:codice` | ti aggiunge al viaggio (se ci sei già non fa niente) e restituisce l'id del viaggio |
| `POST /api/trips/:id/nuovo-link` | nuovo codice d'invito; il vecchio smette di funzionare |

### 3. App
- **`/invito/:codice` (pagina nuova):** se non sei entrato vedi la pagina di login come oggi; dopo il login resti sullo stesso indirizzo e vedi l'invito: "Tokyo · 12–20 aprile", i cerchietti di chi c'è, e il bottone **Unisciti**. Se ci sei già: **Apri il viaggio**. Codice non valido: il messaggio e un link alla Home. `vercel.json` manda già ogni indirizzo all'app, quindi il link funziona anche online.
- **"In viaggio insieme" (`Insieme.tsx`):** persone vere con la foto (`Avatar` accetta una foto passata da fuori, non solo la tua). Via il modulo del nome. **Invita**: il link `https://<indirizzo dell'app>/invito/<codice>`; sul telefono apre il menu di condivisione (WhatsApp ecc.), sul computer lo copia (con `copia.ts`, che c'è già). Accanto, **Nuovo link**. Toccando una persona: "Togli dal viaggio" solo se sei il creatore.
- **Pagina del viaggio (`TripDetailPage.tsx`):** "Elimina viaggio" solo per il creatore; per gli altri **Esci dal viaggio**, che riporta alla Home.
- **Valigia (`Checklist.tsx`):** si assegna alle persone del viaggio; il codice usa già `name` e `is_me`, che il server continua a mandare.
- **Tipi (`types.ts`):** `Member` + `uid`, `foto`, `creatore`; `Trip` + `invito`, `sei_creatore`.

### 4. Online
- Su Vercel: si può togliere `ALLOWED_EMAILS` (dopo non serve più).
- Il push lo fai tu solo alla fine, dopo aver provato tutto sul Mac con due account Google.

## L'ordine del lavoro
Ogni passo lascia l'app funzionante:
1. **Copia del database** su Neon per lavorare senza toccare i dati veri, e script di passaggio provato lì.
2. **Server:** controllo unico con i test, rotte cambiate, `assicuraProfilo`, login senza lista.
3. **Inviti:** le tre rotte nuove e la pagina `/invito/:codice`.
4. **Schermate:** "In viaggio insieme", esci/togli, elimina solo per il creatore.
5. **Prova a due:** tu e un secondo account Google, sul Mac. Poi lo script sul database vero e il push.

## Rischi
- **Oggi il Mac usa il database vero.** `server/.env` punta al Neon online, quindi provare in locale cambierebbe i dati veri. Prima di cominciare: un branch di Neon (una copia gratuita del database) e il suo indirizzo nel `.env` del Mac.
- **Una rotta dimenticata** mostrerebbe viaggi di altri: per questo il controllo è unico e testato, e ogni rotta con un id passa da lì.
- **Link inoltrato:** chi riceve il link entra nel viaggio. È voluto (si condivide su WhatsApp). Il rimedio è "Nuovo link", e il creatore può togliere chi non deve esserci.

## Lasciato a chi costruisce
- Testi esatti dei messaggi e dei bottoni, e come appare la pagina d'invito (stile Kippu come le altre).
- Nomi delle funzioni e dei file nuovi, a parte quelli già scritti sopra.
