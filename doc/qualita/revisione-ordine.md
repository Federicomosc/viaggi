# Kippu · Ordine visivo e interazioni
27 dicembre 2026

Il pacchetto completo parte dalla versione Kippu-Importa.zip. Per aggiornare quella versione, integrare kippu.js, kippu.css e mappa.css in client/src/kippu e la nuova prova client/e2e/ordine.spec.ts. Configurazioni, dati locali e credenziali rimangono nella propria installazione.

## Modifiche
- Home, Programma, Biglietti, Spese, Valigia e SideQuest usano spaziature e allineamenti al posto di alcune linee decorative. Le perforazioni dei biglietti e le linee dei percorsi rimangono visibili.
- Programma calcola la posizione delle linee e degli spostamenti dalle colonne degli orari e delle icone. I comandi per gli oggetti da portare hanno più spazio al tocco.
- La Mappa adatta il numero delle date alla larghezza disponibile. La centratura automatica mostra date intere. Durante lo scorrimento manuale possono apparire date parziali.
- La ricerca in Documenti aggiorna soltanto i risultati per mantenere la posizione dei filtri. La visibilità dei documenti è spiegata vicino al comando di gruppo.
- Spese conserva il dettaglio al passaggio tra gli elementi della stessa colonna e lo chiude all'uscita.

## Verifiche
Sono passati build, 76 test unitari e 48 prove in Chromium su dati simulati nei file grafica.spec.ts, fluidita.spec.ts, programma-rapido.spec.ts e ordine.spec.ts. I controlli comprendono sovrapposizioni di testi, aree di tocco, navigazione con tastiera, ingrandimenti simulati, viaggi vuoti e fino a 366 giorni. Le prove non coprono ogni dispositivo. Restano da verificare Safari, il tocco su hardware fisico e la cartografia in rete. Le vecchie schermate e misure dei documenti precedenti si riferiscono alle rispettive versioni.
