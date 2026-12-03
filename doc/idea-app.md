# 🧳 Viaggi: idea e logica dell'app
---

## 1. La visione

> 💡 Spiega l'app in una frase, come se la raccontassi a un amico.

**In una frase:** _Un'app per organizzare le vacanze, da usare sul telefono e sul computer, da usare con amici per creare viaggi elli e indimenticabili_

**Il problema che risolve:**
> 💡 Oggi come organizzi un viaggio? Cosa ti dà fastidio? (note sparse, email delle prenotazioni perse, ecc.)

_..._

**Per chi è:**
- _Me e la mia disorganizzazione_
- _..._

---

## 2. Come la userò (scenari)

> 💡 Racconta momenti concreti in cui apri l'app. Ti aiuta a capire cosa serve davvero.

| Quando | Dove | Cosa voglio fare |
|---|---|---|
| _Prima del viaggio, a casa_ | _Computer_ | _Creo il viaggio, inserisco voli e hotel, preparo il programma_ |
| _Prima del viaggio, a casa_ | _computer_ | _trovare idee su cosa vedere_ |
| _Il giorno prima di partire_ | _Telefono_ | _Controllo la checklist delle cose da portare_ |
| _Durante il viaggio_ | _Telefono_ | _Guardo cosa ho in programma oggi e l'indirizzo dell'hotel_ |

---

## 3. Funzionalità

> 💡 Dividi tra quello che serve SUBITO (prima versione) e quello che può aspettare.
> Regola d'oro: la prima versione deve essere piccola.

### Prima versione (MVP)
- [ ] _Lista dei miei viaggi_
- [ ] _Creare, modificare ed eliminare un viaggio_
- [ ] _..._

### Più avanti
- [ ] _Mappa delle attività_
- [ ] _Budget e spese_
- [ ] _Condividere un viaggio con altre persone_
- [ ] _..._

---

## 4. I dati (cosa salva l'app)

> 💡 Per ogni "cosa" dell'app, elenca le informazioni che contiene.
> Queste tabelle diventeranno i tipi TypeScript e le tabelle del database.

### Viaggio
| Campo | Tipo | Obbligatorio | Esempio |
|---|---|---|---|
| id | numero | sì | _1_ |
| nome | testo | sì | _Estate in Grecia_ |
| destinazione | testo | _?_ | _Atene, Santorini_ |
| dataInizio | data | sì | _2027-07-10_ |
| dataFine | data | sì | _2027-07-20_ |
| _..._ | | | |

### Attività
| Campo | Tipo | Obbligatorio | Esempio |
|---|---|---|---|
| id | numero | sì | _1_ |
| viaggioId | numero | sì | _1 (a quale viaggio appartiene)_ |
| _..._ | | | |

### _Altra entità (Prenotazione, Checklist, Spesa...)_
| Campo | Tipo | Obbligatorio | Esempio |
|---|---|---|---|
| _..._ | | | |

### Relazioni
> 💡 Come sono collegate le cose tra loro?

- _Un viaggio ha tante attività; ogni attività appartiene a un solo viaggio_
- _..._

---

## 5. Schermate e navigazione

> 💡 Elenca le pagine dell'app e come si passa dall'una all'altra.
> Puoi anche fare uno schizzo su carta, fotografarlo e metterlo nella cartella `documentazione/`.

| Schermata | Cosa mostra | Da qui posso andare a... |
|---|---|---|
| _Home / Lista viaggi_ | _Tutti i miei viaggi, dal più vicino_ | _Dettaglio viaggio, Nuovo viaggio_ |
| _Dettaglio viaggio_ | _..._ | _..._ |
| _..._ | | |

```
Esempio di flusso:
Lista viaggi ──► Dettaglio viaggio ──► Programma del giorno
     │
     └──► Nuovo viaggio
```

---

## 6. Regole e logica

> 💡 Le "regole del gioco": cosa è permesso, cosa no, cosa succede automaticamente.

- _La data di fine non può essere prima della data di inizio_
- _Un'attività deve avere una data compresa nelle date del viaggio_
- _Se elimino un viaggio, si eliminano anche le sue attività_
- _I viaggi passati vanno mostrati separati da quelli futuri_
- _..._

---

## 7. Architettura tecnica

> 💡 Questa parte è già compilata con quello che hai impostato. Aggiornala quando aggiungi qualcosa.

| Parte | Tecnologia | Dove | Porta |
|---|---|---|---|
| Client (interfaccia) | React + Vite + TypeScript | `client/` | 5173 |
| Server (API) | Express + TypeScript (tsx) | `server/` | 3001 |
| Database | _da decidere (es. SQLite)_ | _..._ | — |

**Avvio in sviluppo:** due terminali, `npm run dev` dentro `server/` e dentro `client/`, poi aprire `http://localhost:5173`.

---

## 8. API (come client e server si parlano)

> 💡 Ogni riga è un "endpoint" del server. Aggiungine uno ogni volta che lo crei.

| Metodo | Indirizzo | Cosa fa | Stato |
|---|---|---|---|
| GET | `/api/trips` | Restituisce la lista dei viaggi | ✅ fatto |
| POST | `/api/trips` | Crea un nuovo viaggio | ⏳ da fare |
| DELETE | `/api/trips/:id` | Elimina un viaggio | ⏳ da fare |
| _..._ | | | |

---

## 9. Cosa NON fa l'app (per ora)

> 💡 Scrivere cosa resta fuori ti aiuta a non perderti.

- _Non prenota voli o hotel: serve solo a organizzarli_
- _..._

---

## 10. Domande aperte

> 💡 Dubbi ancora da risolvere. Quando decidi, sposta la risposta nella sezione giusta.

- [ ] _Serve il login fin da subito o solo più avanti?_
- [ ] _..._

---

## 11. Registro delle decisioni

> 💡 Annota le scelte importanti con la data e il perché: tra qualche mese ti ricorderai il motivo.

| Data | Decisione | Perché |
|---|---|---|
| 2026-12-03 | React + Vite + Express invece di Expo | Conosco già questo stack (progetto giappone-2027) e posso riusare librerie come Leaflet |
| 2026-12-03 | Partire da zero, senza copiare giappone-2027 | _..._ |
| _..._ | | |
