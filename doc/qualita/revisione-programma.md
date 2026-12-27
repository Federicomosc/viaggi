# Kippu · Programma e Mappa
27 dicembre 2026 · Aggiornamento di Kippu-Fluidita.zip

## Cosa cambia per chi usa Kippu

- **Programma** conserva calendario, immagini e posizione del focus quando si aprono i comandi di un'attività. Aggiorna solo le righe coinvolte. Anche passando per Oggi riusa il calendario nello stesso periodo e aggiorna la data locale al cambio di giornata.
- **Giornate piene**. Dopo le prime dieci attività di ogni sezione, il browser può rimandare il disegno delle righe lontane dallo schermo. Le righe rimangono nel documento per ricerca, tastiera e stampa.
- **Mouse e dito**. I comandi di modifica ed eliminazione sono raggruppati e più facili da raggiungere. Lo scorrimento interno dell'agenda è protetto dai cambi giorno involontari. Se si trattiene il pannello della Mappa prima di lasciarlo, la velocità precedente scade dopo 100 ms.
- **Mappa**. Al cambio di giorno l'elenco riparte dall'inizio. Il codice legge le dimensioni delle etichette prima di spostare i segnaposto e centra la data dopo gli aggiornamenti.
- **Biglietti**. Se si salta in fondo a una lista lunga, i biglietti visibili hanno la precedenza su quelli fuori schermo. La chiusura della ricerca ha un nome accessibile.

Colori e funzioni sono conservati. Nessuna nuova dipendenza di produzione. Server, dati e configurazione restano invariati.

## Risultati locali

Mediane in millisecondi dal comando al calcolo del layout. Valori più bassi sono migliori. Il confronto usa nuove misure sulla versione precedente nello stesso ambiente, quindi i valori possono differire dal piano iniziale.

| Scenario | Operazione | Prima (ms) | Adesso (ms) |
| --- | --- | ---: | ---: |
| normale | Apertura attività | 7,5 | 3 |
| normale | Chiusura attività | 8 | 2 |
| normale | Da o verso Oggi | 12,5 | 8 |
| normale | Cambio tra giorni ordinari | 7 | 8 |
| normale | Cambio giorno nella Mappa | 20 | 18 |
| lungo | Apertura attività | 10 | 3 |
| lungo | Chiusura attività | 10 | 1,5 |
| lungo | Da o verso Oggi | 14 | 10 |
| lungo | Cambio tra giorni ordinari | 10,5 | 9,5 |
| lungo | Cambio giorno nella Mappa | 39,5 | 34 |
| fitto | Apertura attività | 52 | 3 |
| fitto | Chiusura attività | 47,5 | 2 |
| fitto | Da o verso Oggi | 51 | 24 |
| fitto | Cambio tra giorni ordinari | 37 | 19,5 |
| fitto | Cambio giorno nella Mappa | 58,5 | 44,5 |

Chromium locale, 390 × 844, Vite, server simulato e dati sintetici. Il viaggio normale comprende 20 giorni, 25 prenotazioni e 80 attività. Il lungo ne comprende rispettivamente 90, 250 e 1.000. Il caso fitto concentra 1.200 attività in 6 giorni con 5 prenotazioni.

Programma ripete 12 volte la sequenza dal 17 luglio simulato come Oggi al 16 e al 15, apre e chiude la prima attività, poi torna al 16 e al 17. Ogni categoria di cambio giorno comprende 24 passaggi. La Mappa usa 12 cambi separati da fotogrammi, con data simulata al 10 luglio e una distribuzione distinta delle attività. La misura della Mappa precede l'ultimo ritocco CSS al Programma. I campioni della tabella sono in doc/qualita/tempi-programma.json.

## Limiti e prossime verifiche

I tempi escludono il completamento delle animazioni e il caricamento remoto. Il cambio ordinario nel viaggio normale è salito di 1 ms. Il tempo fino al callback del fotogramma successivo nella Mappa normale è passato da 72 a 83,5 ms. Ripetere la prova su telefono prima di trarre conclusioni sulla fluidità percepita.

La Mappa resta sopra gli obiettivi di 24 ms sul viaggio lungo e 40 ms su quello fitto. In una prova separata di 20 cambi rapidi con 200 attività al giorno si sono registrati picchi di 241 ms. La prossima verifica dovrebbe misurare separatamente il costo dell'elenco e dei segnaposto durante cambi consecutivi e controllare che l'ultimo giorno scelto prevalga sempre.

## Verifiche e integrazione

Build, lint e 76 test unitari superati. Sulla variante finale sono passati 23 test mirati in Chromium, inclusi i 6 nuovi in programma-rapido.spec.ts. Coprono fra l'altro riapertura rapida, focus, mezzanotte locale, salto all'ultimo biglietto, ritorno in cima nella Mappa e accesso da tastiera all'ultima attività. Controlli visivi a 320, 390 e 1280 px. La cartografia remota non era disponibile durante la prova, quindi è stata usata la base di riserva. Restano da verificare Safari, dispositivi fisici, GPS e servizi reali.

Il pacchetto contiene il progetto completo condiviso. Chi parte da Kippu-Fluidita.zip può integrare solo kippu.js, kippu.css, mappa-cartina.js, mappa-viste.js e mappa-pannello.js in client/src/kippu e il nuovo test in client/e2e. Conservare file locali, credenziali e configurazioni della propria installazione. REVISIONE.md e le immagini in schermate appartengono alla revisione precedente.

Per ripetere i controlli principali dalla cartella client con dipendenze e browser di test installati, eseguire

```sh
npm run build
npm run lint
npm test
npx playwright test --project=app --workers=1 e2e/programma-rapido.spec.ts
```
