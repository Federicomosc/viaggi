# Kippu · Fluidità e comandi

Il pacchetto contiene il progetto completo. Per integrare le modifiche in una copia locale con credenziali, conserva le tue configurazioni. Controlla le differenze se hai cambiato i sorgenti dopo la creazione dello ZIP. Per tornare indietro puoi ripristinare i file dal pacchetto originale. Non servono migrazioni né nuove dipendenze.

## Cosa cambia

| Area | Effetto e file sotto client/ | Controllo |
| --- | --- | --- |
| Biglietti | In src/kippu/kippu.js la ricerca dà precedenza ai primi otto risultati. Una sola coda per elenco completa le altre schede a gruppi di massimo 20 con un obiettivo di 4 ms per gruppo. Una pagina chiusa ferma il lavoro. In kippu.css i filtri hanno conteggi più leggibili, pulsanti da 44 px e spazi ridotti a 320 px. La lente diventa una X quando la ricerca è aperta. | e2e/qualita.spec.ts verifica i primi otto hotel e poi tutte le 250 schede. Prima richiedeva che anche le schede nascoste fossero complete al primo clic. e2e/fluidita.spec.ts controlla anche la ricerca e il ritorno alla pagina. |
| Programma | In src/kippu/kippu.js il cambio di giorno all’interno dello stesso calendario conserva i comandi e sostituisce agenda e anteprima geografica. I conteggi per data si calcolano in un passaggio. Dati e descrizioni vengono riutilizzati solo durante lo stesso aggiornamento. | e2e/fluidita.spec.ts controlla selezione, tastiera e cambio di mese. |
| Home | In src/kippu/kippu.js e kippu.css le frecce aggiornano il singolo biglietto, mantengono il focus e sono più grandi. Un gesto interrotto o con più dita non gira il biglietto. | e2e/fluidita.spec.ts verifica che la barra in alto resti montata e il focus rimanga sulla freccia. |
| Mappa | In src/kippu/mappa-viste.js la fila di date resta stabile al cambio di giorno. mappa-pannello.js e mappa-cartina.js evitano di ricostruire i segni a ogni spostamento automatico durante la tirata. Il calcolo delle sovrapposizioni usa indici già disponibili. mappa-pezzi.js indicizza i tragitti. src/lib/giro.ts riduce le allocazioni nella griglia. mappa.css rende più visibile la presa e rimanda parte del lavoro sulle giornate lunghe. | e2e/mappa.spec.ts, e2e/mappa2.spec.ts, e2e/fluidita.spec.ts e src/lib/giro.test.ts. |
| Mouse e dito | In src/kippu/kippu.js e kippu.css puoi trascinare in orizzontale date della mappa, città e suggerimenti della Valigia. I gesti nativi con dito e trackpad restano disponibili. | e2e/fluidita.spec.ts verifica che il trascinamento col mouse non selezioni per errore un giorno. |

Ho mantenuto le funzioni esistenti, i colori e i temi. Le schermate già nella cartella schermate documentano la versione iniziale. Server, dati, permessi, sincronizzazione offline e dipendenze sono invariati.

## Risultati

| Gesto | Originale | Aggiornata |
| --- | ---: | ---: |
| Frecce dei biglietti in Home | 21,0 ms | 3,0 ms |
| Apertura Biglietti | 20,0 ms | 19,5 ms |
| Primo filtro Hotel | 57,5 ms | 4,5 ms |
| Ritorno a Tutti | 6,5 ms | 3,5 ms |
| Apertura Programma | 23,5 ms | 24,0 ms |
| Cambio giorno nel Programma | 18,5 ms | 10,0 ms |
| Ritorno in Home | 21,5 ms | 21,5 ms |

Il vantaggio più netto riguarda i gesti ripetuti. Le aperture delle pagine sono sostanzialmente stabili. Differenze di mezzo millisecondo sono inferiori alla variabilità osservata.

## Collaudo

- Superati 76 test del client, 89 del server e 89 con PostgreSQL temporaneo in memoria. Compilazione, TypeScript e lint del client completati. Per il server ho usato Node con il caricatore tsx, perché qui l’avvio diretto di tsx non poteva creare il suo canale di comunicazione.
- Superate 18 prove mirate in Chromium con un solo esecutore, inclusi mouse, tastiera, touch emulato, contrasto, memoria della mappa, filtri, Valigia e Impostazioni. La batteria estesa di 214 prove è stata interrotta da un riavvio dell’ambiente. Ho ripetuto i casi problematici rilevati prima del riavvio. Il controllo della memoria ha avuto a disposizione 120 secondi e si è concluso in 29,8 secondi.
- Con 1.200 luoghi e 200 voci al giorno, 20 cambi consecutivi nella Mappa hanno avuto una mediana di 111,5 ms e un massimo di 218 ms nella prova finale. La soglia mediana di 200 ms è stata superata in alcune prove sotto carico. Su itinerari estremi restano possibili scatti.
- Controllo visivo a 320, 390 e 1.280 pixel, con dati di esempio. Da confermare su iPhone con Safari, Android e hardware reale. Nessuna prova con account reali, GPS fisico o servizi di produzione. Non è stato eseguito alcun rilascio.
