# 🧳 Viaggi: il documento dell'app

> **Versione attuale:** 0.1 (MVP), completata il 2026-12-04
> **Dove funziona:** solo in locale, sul Mac (vedi [Architettura](#8-architettura-tecnica))
> **Prossimo obiettivo:** Fase B, cioè aspetto curato e uso comodo da telefono

---

## Indice

1. [La visione](#1-la-visione)
2. [Come la userò: gli scenari](#2-come-la-userò-gli-scenari)
3. [Funzionalità attuali (v0.1)](#3-funzionalità-attuali-v01)
4. [Funzionalità future](#4-funzionalità-future)
5. [I dati](#5-i-dati)
6. [Schermate e navigazione](#6-schermate-e-navigazione)
7. [Regole e logica](#7-regole-e-logica)
8. [Architettura tecnica](#8-architettura-tecnica)
9. [API](#9-api)
10. [Cosa NON fa l'app](#10-cosa-non-fa-lapp)
11. [Problemi noti](#11-problemi-noti)
12. [Domande aperte](#12-domande-aperte)
13. [Registro delle decisioni](#13-registro-delle-decisioni)
14. [Glossario](#14-glossario)

---

## 1. La visione

### In una frase
Un'app per organizzare le vacanze, da usare sul telefono e sul computer, insieme agli amici, per creare viaggi belli e indimenticabili.

### Il problema che risolve
Le informazioni di un viaggio sono sparse ovunque:
- i biglietti stanno nelle email
- i codici di prenotazione negli screenshot
- il programma in una nota sul telefono
- la lista delle cose da portare... nella testa

Con questa app tutto sta **in un posto solo, diviso per viaggio**, e si ritrova in pochi secondi, anche in aeroporto.

### Per chi è
| Chi | Cosa gli serve |
|---|---|
| Io, con la mia disorganizzazione | Un posto unico dove mettere tutto, che mi ricordi cosa devo fare |
| Gli amici con cui viaggio | Vedere il programma e le prenotazioni senza chiedermele ogni volta (dalla Fase C) |

---

## 2. Come la userò: gli scenari

| Quando | Dove | Cosa voglio fare | Funzione che serve | Pronta? |
|---|---|---|---|---|
| Settimane prima, a casa | Computer | Creo il viaggio e inserisco voli e hotel appena li prenoto | Viaggi, Prenotazioni | ✅ |
| Settimane prima, a casa | Computer | Cerco idee su cosa vedere e preparo il programma giorno per giorno | Programma, Idee | 🟡 solo il programma |
| Il giorno prima di partire | Telefono | Controllo la checklist e spunto quello che ho messo in valigia | Checklist | ✅ ma scomoda da telefono |
| In aeroporto o in stazione | Telefono | Ritrovo al volo il codice della prenotazione | Prenotazioni | ✅ ma scomoda da telefono |
| Durante il viaggio | Telefono | Guardo cosa c'è in programma oggi e dove si trova | Vista "Oggi" | ❌ Fase B |
| Prima e durante | Telefono degli amici | Gli amici vedono il programma e aggiungono idee | Condivisione | ❌ Fase C |

---

## 3. Funzionalità attuali (v0.1)

Per ogni funzione: cosa fa, cosa puoi fare, quali regole valgono e dove sta nel codice.

### 3.1 Lista dei viaggi

**Cosa fa:** è la pagina iniziale (`/`). Mostra tutti i viaggi, dal più vicino al più lontano, con un modulo per crearne uno nuovo.

**Cosa puoi fare:**
- vedere tutti i viaggi, ognuno con nome e date
- creare un viaggio scrivendo nome, data di inizio e data di fine
- eliminare un viaggio con il bottone **Elimina**
- cliccare sul nome per aprire la pagina del viaggio

**Regole:**
- nome e date sono obbligatori: il browser non fa inviare il modulo se manca qualcosa
- il calendario della data di fine non lascia scegliere un giorno prima dell'inizio
- se il server rifiuta i dati, compare un messaggio con il motivo e la lista non cambia
- eliminando un viaggio si elimina anche tutto ciò che contiene: prenotazioni, programma e checklist

**Nel codice:** `client/src/pages/TripsPage.tsx` e `server/src/routes/trips.ts`

### 3.2 Pagina del viaggio e modifica

**Cosa fa:** ogni viaggio ha la sua pagina (`/trips/1`, `/trips/2`...). In alto ci sono nome e date, sotto le tre sezioni: Prenotazioni, Programma e Da portare.

**Cosa puoi fare:**
- tornare alla lista con **← Tutti i viaggi**
- premere **Modifica**: nome e date diventano un modulo già compilato
- premere **Salva** per confermare, o **Annulla** per tornare indietro senza cambiare niente

**Regole:**
- valgono gli stessi controlli della creazione: campi obbligatori, e la fine non può essere prima dell'inizio
- l'indirizzo della pagina si può ricaricare o salvare nei preferiti: riapre sempre lo stesso viaggio

**Nel codice:** `client/src/pages/TripDetailPage.tsx`

### 3.3 Prenotazioni

**Cosa fa:** raccoglie voli, hotel, treni e altre prenotazioni del viaggio, ordinate per data. Ogni prenotazione mostra l'icona del tipo, così si riconosce a colpo d'occhio:

```
🚆 Treno · 2027-05-14 · Frecciarossa Milano → Roma 8:00 — Codice: PNR4K7
🏨 Hotel · 2027-05-14 · Hotel vicino a Trastevere — Codice: 88213
```

**Cosa puoi fare:**
- aggiungere una prenotazione scegliendo il tipo dal menu a tendina (✈️ Volo, 🏨 Hotel, 🚆 Treno, 📌 Altro)
- scrivere una descrizione (es. "Ryanair FR1234"), la data e, se c'è, il codice di prenotazione
- eliminare una prenotazione

**Regole:**
- tipo, descrizione e data sono obbligatori; il codice è facoltativo
- la data deve cadere dentro le date del viaggio
- il tipo può essere solo uno dei quattro: lo controllano il server, il database (`CHECK`) e TypeScript (`BookingType`)
- dopo un'aggiunta, tipo e data restano quelli scelti: comodo se inserisci più prenotazioni dello stesso giorno

**Nel codice:** `client/src/components/Booking.tsx` e `server/src/routes/booking.ts`

### 3.4 Programma

**Cosa fa:** è il programma del viaggio, giorno per giorno: cosa fare, a che ora e dove.

```
2027-05-14 · 15:00  Colosseo e Fori Imperiali (Piazza del Colosseo)
2027-05-14 · 20:30  Cena a Trastevere (Trastevere)
2027-05-15 · 09:30  Musei Vaticani (Viale Vaticano)
```

**Cosa puoi fare:**
- aggiungere un'attività con titolo e giorno, più l'ora e il luogo se vuoi
- eliminare un'attività

**Regole:**
- titolo e giorno sono obbligatori; ora e luogo sono facoltativi
- il giorno deve cadere dentro le date del viaggio, e il calendario mostra solo quei giorni
- le attività sono ordinate per giorno e poi per ora (vedi [Problemi noti](#11-problemi-noti))

**Nel codice:** `client/src/components/Activities.tsx` e `server/src/routes/activities.ts`

### 3.5 Checklist: le cose da portare

**Cosa fa:** è la lista delle cose da mettere in valigia o da fare prima di partire, con la spunta. In alto c'è il conteggio, per esempio **"1 di 4 pronte"**.

**Cosa puoi fare:**
- aggiungere una voce (es. "Passaporto")
- spuntarla quando è pronta, o togliere la spunta: la voce pronta appare barrata
- eliminare una voce

**Regole:**
- il testo è obbligatorio
- ogni voce nuova parte "da fare"
- la spunta viene salvata subito nel database, e resta anche se ricarichi la pagina

**Nel codice:** `client/src/components/Checklist.tsx` e `server/src/routes/checklist.ts`

---

## 4. Funzionalità future

Legenda della difficoltà: 🟢 facile · 🟡 media · 🔴 impegnativa

### Fase B: aspetto e telefono
Obiettivo: un'app comoda e bella da usare sul telefono, da mostrare agli amici.

| Funzione | Cosa fa | Perché serve | Difficoltà |
|---|---|---|---|
| **Aspetto curato** | Colori, spaziature, schede per ogni sezione, bottoni chiari | Oggi è funzionale ma spoglia | 🟡 |
| **Installabile sul telefono (PWA)** | Icona nella schermata Home, si apre a schermo intero come un'app vera | Così non devi aprire il browser e scrivere l'indirizzo | 🟡 |
| **Date in italiano** | "ven 14 mag" invece di "2027-05-14" | Si leggono molto meglio | 🟢 |
| **Conto alla rovescia** | "Mancano 23 giorni!" sulla lista e nella pagina del viaggio | Fa venire voglia di partire, e ricorda le scadenze | 🟢 |
| **Viaggi futuri, in corso e passati** | La lista divisa in tre gruppi | I viaggi vecchi non si mischiano a quelli in arrivo | 🟢 |
| **Vista "Oggi"** | Durante il viaggio, in cima alla pagina, solo le attività e le prenotazioni di oggi | È lo scenario "durante il viaggio": non devi scorrere tutto | 🟡 |
| **Programma raggruppato per giorno** | Un titolo per ogni giorno ("Giorno 1 – ven 14 mag") con sotto le sue attività | Più chiaro di una lista unica | 🟢 |
| **Modificare le voci** | Correggere una prenotazione, un'attività o una voce della checklist senza eliminarla | Oggi un errore di battitura costringe a cancellare e riscrivere | 🟡 |
| **Conferma prima di eliminare** | "Sei sicuro di voler eliminare Weekend a Roma?" | Eliminare un viaggio cancella tutto, e non si torna indietro | 🟢 |

### Fase C: online e amici
Obiettivo: l'app funziona sempre, anche a Mac spento, e si usa in gruppo.

| Funzione | Cosa fa | Perché serve | Difficoltà |
|---|---|---|---|
| **App online** | Client, server e database su un servizio internet, con un indirizzo vero | Senza questo, gli amici non possono usarla | 🔴 |
| **Account e login** | Ognuno entra con il suo account e vede solo i suoi viaggi | Oggi chiunque apra l'app vede tutto | 🔴 |
| **Viaggi condivisi** | Inviti un amico in un viaggio con un link o con la sua email | È il cuore dell'idea "da usare con amici" | 🔴 |
| **Ruoli** | Chi organizza può modificare tutto; gli altri possono solo guardare, oppure anche aggiungere | Evita che qualcuno cancelli per sbaglio il programma | 🟡 |
| **Chi porta cosa** | Nella checklist ogni voce può avere una persona: "Tenda → Marco" | Non si portano tre phon e zero tende | 🟡 |

### Più avanti: idee per far crescere l'app

| Funzione | Cosa fa | Difficoltà |
|---|---|---|
| **Spese condivise** | Ognuno segna cosa ha pagato; l'app calcola "chi deve quanto a chi" alla fine del viaggio | 🟡 |
| **Budget** | Un tetto di spesa per il viaggio, con quanto hai già speso e quanto resta | 🟢 |
| **Idee da vedere** | Una lista di posti "forse", che gli amici possono votare; i più votati diventano attività del programma | 🟡 |
| **Mappa** | Le attività e l'hotel su una mappa (con Leaflet, già usato in giappone-2027) | 🟡 |
| **Link a Google Maps** | Toccando un luogo si apre la navigazione per arrivarci | 🟢 |
| **Destinazione e copertina** | Città o paese del viaggio, con una foto di copertina nella lista | 🟢 |
| **Ora nelle prenotazioni** | Orario di partenza del volo, orario di check-in dell'hotel | 🟢 |
| **Hotel su più notti** | Una prenotazione con data di arrivo e di partenza, invece di un giorno solo | 🟡 |
| **Checklist modello** | Una lista base (documenti, caricabatterie, medicine...) da copiare in ogni viaggio nuovo | 🟢 |
| **Note e documenti** | Allegare il PDF del biglietto o una foto della prenotazione | 🔴 |
| **Esporta nel calendario** | Scarica il programma come file `.ics` da aprire nel calendario del telefono | 🟡 |
| **Meteo** | Le previsioni per i giorni del viaggio, nella destinazione | 🟡 |
| **Funziona senza internet** | Programma e prenotazioni restano consultabili anche in aereo o all'estero senza rete | 🔴 |

---

## 5. I dati

I nomi dei campi sono quelli veri: li trovi nelle tabelle di `server/src/db.ts` e nei tipi di `client/src/types.ts`.
Le date sono testo nel formato `AAAA-MM-GG`: in questo formato l'ordine alfabetico coincide con quello cronologico, quindi si possono confrontare con `<` e `>`.

### Viaggio, tabella `trips` (tipo `Trip`)
| Campo | Tipo | Obbligatorio | Esempio | Note |
|---|---|---|---|---|
| id | numero | automatico | 4 | lo assegna il database |
| name | testo | sì | Weekend a Roma | |
| start | data | sì | 2027-05-14 | |
| end | data | sì | 2027-05-16 | non prima di `start` |

### Prenotazione, tabella `bookings` (tipo `Booking`)
| Campo | Tipo | Obbligatorio | Esempio | Note |
|---|---|---|---|---|
| id | numero | automatico | 2 | |
| trip_id | numero | sì | 4 | il viaggio a cui appartiene |
| type | testo | sì | treno | solo `volo`, `hotel`, `treno`, `altro` |
| title | testo | sì | Frecciarossa Milano → Roma | |
| date | data | sì | 2027-05-14 | dentro le date del viaggio |
| code | testo | no | PNR4K7 | se manca, è `null` |

### Attività, tabella `activities` (tipo `Activity`)
| Campo | Tipo | Obbligatorio | Esempio | Note |
|---|---|---|---|---|
| id | numero | automatico | 5 | |
| trip_id | numero | sì | 4 | |
| date | data | sì | 2027-05-15 | dentro le date del viaggio |
| time | ora | no | 09:30 | se manca, è `null` |
| title | testo | sì | Musei Vaticani | |
| place | testo | no | Viale Vaticano | se manca, è `null` |

### Voce della checklist, tabella `checklist` (tipo `ChecklistItem`)
| Campo | Tipo | Obbligatorio | Esempio | Note |
|---|---|---|---|---|
| id | numero | automatico | 4 | |
| trip_id | numero | sì | 4 | |
| text | testo | sì | Carta d'identità | |
| done | numero | automatico | 0 | 0 = da fare, 1 = pronta (SQLite non ha vero/falso) |

### Come sono collegati
Un viaggio contiene tante prenotazioni, tante attività e tante voci di checklist. Ognuna appartiene a un solo viaggio, attraverso il campo `trip_id` (una **chiave esterna**). Se elimini il viaggio, il database elimina da solo tutto il resto (`ON DELETE CASCADE`).

```
                 ┌──► bookings    (tante)
trips (uno) ─────┼──► activities  (tante)
                 └──► checklist   (tante)
```

---

## 6. Schermate e navigazione

### Oggi
| Schermata | Indirizzo | Cosa mostra | Da qui vai a... |
|---|---|---|---|
| Lista viaggi | `/` | Tutti i viaggi e il modulo per crearne uno | Pagina di un viaggio |
| Pagina del viaggio | `/trips/:id` | Nome e date (modificabili), prenotazioni, programma, checklist | Lista viaggi |

```
┌──────────────────────┐         ┌───────────────────────────┐
│  Lista viaggi   (/)  │ ──────► │  Pagina del viaggio       │
│                      │         │  (/trips/:id)             │
│  • Giappone 2027     │         │   ├─ Prenotazioni         │
│  • Weekend a Roma    │ ◄────── │   ├─ Programma            │
│  [ nuovo viaggio ]   │         │   └─ Da portare           │
└──────────────────────┘         └───────────────────────────┘
                     "← Tutti i viaggi"
```

### In futuro
| Schermata | Fase | Cosa mostra |
|---|---|---|
| Accesso | C | Login e registrazione |
| Invita amici | C | Chi partecipa al viaggio e il link d'invito |
| Spese | più avanti | Chi ha pagato cosa, e il conto finale |
| Mappa | più avanti | Attività e hotel sulla mappa |

---

## 7. Regole e logica

| Regola | Stato | Chi la controlla |
|---|---|---|
| Nome, inizio e fine del viaggio sono obbligatori | ✅ | client (`required`) e server (`checkTripData` in `routes/trips.ts`) |
| La fine del viaggio non può essere prima dell'inizio | ✅ | client (`min` sul calendario) e server (`checkTripData`) |
| Un'attività deve cadere dentro le date del viaggio | ✅ | client (`min`/`max`) e server (`routes/activities.ts`) |
| Una prenotazione deve cadere dentro le date del viaggio | ✅ | client (`min`/`max`) e server (`routes/booking.ts`) |
| Il tipo di prenotazione è solo volo, hotel, treno o altro | ✅ | server, database (`CHECK`) e TypeScript (`BookingType`) |
| Eliminando un viaggio si elimina anche tutto ciò che contiene | ✅ | database (`ON DELETE CASCADE` in `db.ts`) |
| Il server ricontrolla sempre i dati, anche se il client l'ha già fatto | ✅ | tutte le rotte |
| Se il server rifiuta, l'utente vede il motivo | ✅ | client (`if (!res.ok)` + `alert`) |
| I viaggi passati vanno separati da quelli futuri | 💡 idea | Fase B |
| Un viaggio non può durare più di N giorni | ❓ da decidere | vedi [Domande aperte](#12-domande-aperte) |

**Perché i controlli sono doppi?** Il client controlla per comodità: avvisa subito, senza aspettare il server. Il server controlla per sicurezza: chiunque può mandargli richieste senza passare dall'app (per esempio con `curl`), quindi è lui l'ultima difesa.

---

## 8. Architettura tecnica

| Parte | Tecnologia | Cartella | Porta |
|---|---|---|---|
| Client (l'interfaccia) | React + Vite + TypeScript, React Router per le pagine | `client/` | 5173 |
| Server (le API) | Express + TypeScript, avviato con tsx | `server/` | 3001 |
| Database | SQLite, con `node:sqlite` già incluso in Node | file `server/viaggi.db` | — |

### Come si parlano
```
Browser ──► client (5173) ──/api/...──► server (3001) ──► viaggi.db
                    proxy di Vite
```
Il browser parla solo con il client. Quando il client chiede qualcosa che inizia con `/api`, il proxy (configurato in `client/vite.config.ts`) passa la richiesta al server.

### Come sono organizzati i file
```
client/src/
├── main.tsx            avvio dell'app + BrowserRouter
├── App.tsx             l'elenco delle pagine (Routes)
├── App.css             lo stile dei moduli
├── types.ts            i tipi: Trip, Booking, Activity, ChecklistItem
├── pages/
│   ├── TripsPage.tsx         lista viaggi
│   └── TripDetailPage.tsx    pagina del viaggio
└── components/
    ├── Booking.tsx           sezione Prenotazioni
    ├── Activities.tsx        sezione Programma
    └── Checklist.tsx         sezione Da portare

server/src/
├── index.ts            crea il server e aggancia le rotte
├── db.ts               apre il database e crea le tabelle
└── routes/
    ├── trips.ts
    ├── booking.ts
    ├── activities.ts
    └── checklist.ts
```

### Come si avvia
Servono **due terminali**, uno per parte:
1. nella cartella `server/`: `npm run dev`
2. nella cartella `client/`: `npm run dev`
3. nel browser: `http://localhost:5173`

---

## 9. API

Ogni riga è una "porta" del server: il client ci bussa con un metodo e un indirizzo, il server risponde con dei dati.

### Viaggi
| Metodo | Indirizzo | Cosa fa |
|---|---|---|
| GET | `/api/trips` | Tutti i viaggi, ordinati per data di inizio |
| GET | `/api/trips/:id` | Un viaggio |
| POST | `/api/trips` | Crea un viaggio |
| PUT | `/api/trips/:id` | Modifica nome e date di un viaggio |
| DELETE | `/api/trips/:id` | Elimina un viaggio, con tutto ciò che contiene |

### Prenotazioni
| Metodo | Indirizzo | Cosa fa |
|---|---|---|
| GET | `/api/trips/:id/bookings` | Le prenotazioni di un viaggio, per data |
| POST | `/api/trips/:id/bookings` | Aggiunge una prenotazione |
| DELETE | `/api/bookings/:id` | Elimina una prenotazione |

### Programma
| Metodo | Indirizzo | Cosa fa |
|---|---|---|
| GET | `/api/trips/:id/activities` | Le attività di un viaggio, per giorno e ora |
| POST | `/api/trips/:id/activities` | Aggiunge un'attività |
| DELETE | `/api/activities/:id` | Elimina un'attività |

### Checklist
| Metodo | Indirizzo | Cosa fa |
|---|---|---|
| GET | `/api/trips/:id/checklist` | Le voci di un viaggio |
| POST | `/api/trips/:id/checklist` | Aggiunge una voce |
| PATCH | `/api/checklist/:id` | Spunta o toglie la spunta |
| DELETE | `/api/checklist/:id` | Elimina una voce |

### Le risposte del server
| Codice | Significato | Quando |
|---|---|---|
| 200 | Ok | Lettura o modifica riuscita |
| 201 | Creato | Dopo un POST riuscito |
| 204 | Fatto, niente da rimandare | Dopo un DELETE riuscito |
| 400 | Dati sbagliati | Manca un campo, date impossibili, tipo non valido; arriva con `{ "error": "..." }` |
| 404 | Non trovato | L'id non esiste |

---

## 10. Cosa NON fa l'app

### Per scelta
- **Non prenota** voli o hotel: serve a organizzarli, non a comprarli

### Per ora (arriverà più avanti)
- non ha utenti né login: chi apre l'app vede tutti i viaggi
- non è online: funziona solo sul Mac dove girano client e server
- non si possono modificare prenotazioni, attività e voci della checklist, ma solo aggiungerle ed eliminarle
- non chiede conferma prima di eliminare

---

## 11. Problemi noti

| Problema | Dove | Come si risolve |
|---|---|---|
| Nel programma, le attività senza ora compaiono **prima** di quelle con l'ora dello stesso giorno, perché SQLite mette i valori vuoti (`NULL`) per primi | `server/src/routes/activities.ts` | Ordinare con `ORDER BY date, time IS NULL, time`, e fare lo stesso nell'ordinamento del client in `Activities.tsx` |

---

## 12. Domande aperte

### Online e amici (Fase C)
- [ ] Dove metto l'app online, perché funzioni anche a Mac spento?
- [ ] Come funziona il login? Email e password, o "accedi con Google"?
- [ ] Come invito un amico? Con un link o con la sua email?
- [ ] Un amico invitato può modificare il viaggio o solo guardarlo?
- [ ] SQLite va bene anche online, o serve un altro database?

### Regole
- [ ] Aggiungo un limite alla durata di un viaggio? Se sì, quanto?
- [ ] Un hotel deve avere una data di arrivo e una di partenza?

### Dati
- [ ] Aggiungo il campo "destinazione" al viaggio?

---

## 13. Registro delle decisioni

| Data | Decisione | Perché |
|---|---|---|
| 2026-12-03 | React + Vite + Express invece di Expo | Conosco già questo stack (progetto giappone-2027) e posso riusare librerie come Leaflet |
| 2026-12-03 | Partire da zero, senza copiare giappone-2027 | Per capire davvero come funziona ogni pezzo |
| 2026-12-04 | Database SQLite con `node:sqlite` | È un solo file e non serve installare niente; per un'app piccola basta e avanza |
| 2026-12-04 | React Router per le pagine | Ogni viaggio ha il suo indirizzo (`/trips/4`), che si può ricaricare o salvare nei preferiti |
| 2026-12-04 | Rotte del server divise in un file per argomento | `index.ts` stava diventando troppo lungo; così ogni file ha un solo compito |
| 2026-12-04 | Il tipo di prenotazione è una lista fissa (`CHECK` + `BookingType`) | Evita valori a caso, e TypeScript avvisa se ne scrivo uno sbagliato |
| 2026-12-04 | Il server controlla sempre i dati e risponde 400 con un messaggio | Il client si può aggirare: il server è l'ultima difesa |
| 2026-12-04 | Ordine delle fasi: A (chiusura MVP) → B (aspetto e telefono) → C (online e amici) | Prima una base pulita e piacevole da usare, poi il salto più grande |

---

## 14. Glossario

| Parola | Cosa vuol dire |
|---|---|
| **MVP** | Minimum Viable Product: la versione più piccola dell'app che funziona davvero |
| **Client** | La parte che vedi e tocchi: le pagine nel browser |
| **Server** | La parte nascosta che riceve le richieste, controlla i dati e parla con il database |
| **API** | L'insieme delle "porte" del server (metodo + indirizzo) che il client può usare |
| **CRUD** | Create, Read, Update, Delete: le quattro operazioni base sui dati |
| **Database** | Il posto dove i dati restano salvati, anche a computer spento |
| **Tabella** | Un elenco di righe con le stesse colonne, come un foglio di calcolo |
| **Chiave esterna** | Una colonna che punta a una riga di un'altra tabella (es. `trip_id`) |
| **CASCADE** | "A cascata": se elimini il viaggio, il database elimina anche ciò che gli appartiene |
| **Proxy** | Un intermediario: Vite passa al server le richieste che iniziano con `/api` |
| **Componente** | Un pezzo di interfaccia riutilizzabile in React (es. `Checklist`) |
| **Stato** | I dati che un componente ricorda (`useState`); se cambiano, React ridisegna |
| **PWA** | Progressive Web App: un sito che si installa sul telefono come un'app vera |
