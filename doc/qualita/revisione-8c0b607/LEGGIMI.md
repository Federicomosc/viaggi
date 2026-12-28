# Kippu · Testi aggiornati

Questa versione comprende l’intero progetto della revisione precedente. Le novità riguardano il client e le relative prove.

- In Panoramica e in Oggi il pulsante indica cosa trovi. Per un volo con un file compare «Apri biglietto», per hotel e auto «Apri conferma». Se ci sono più file puoi scegliere quale aprire. Senza file, la Panoramica apre la scheda con «Vedi prenotazione».
- «Hai già prenotato?» sostituisce «Importa una prenotazione». «Avanti» apre la finestra anche se la casella è vuota, così puoi scegliere un PDF o una foto. Solo «Leggi» avvia la richiesta a Gemini.
- Aggiornati anche i testi della scheda, dei Documenti e del menu Aggiungi. Restano espliciti la visibilità dei file e il momento dell’invio.

## Controlli di questo aggiornamento

42 prove mirate nel browser e 87 test client superati. Compilazione ed ESLint superati. I quattro nuovi scenari sono in `client/e2e/linguaggio.spec.ts`. I test usano dati simulati.

Il resoconto seguente e la cartella `doc/qualita/revisione-8c0b607` si riferiscono alla verifica più ampia della versione precedente. Il server è identico a quello di Kippu-Revisione.zip.

---

# Kippu · revisione del 28 dicembre 2026

Base di partenza `8c0b607`. La cartella contiene il progetto completo, comprese le risorse e le configurazioni originali. I pacchetti installati e le build locali restano esclusi.

## Come integrare le modifiche

1. Conserva l’originale e apri questa cartella in un ramo di prova. Se il progetto sul Mac è avanzato dopo `8c0b607`, confronta i file indicati sotto prima di integrare le modifiche.
2. Aggiorna il server insieme al client. Se i rilasci sono separati, pubblica il server per primo. La modifica agli allegati è retrocompatibile e non richiede migrazioni. I client precedenti non inviano le nuove precondizioni.
3. Prova con due utenti di test e un allegato senza dati personali. Lascia una modifica offline sul primo dispositivo, cambia la visibilità o il collegamento sul secondo e riattiva il primo. Controlla che il documento sia ancora disponibile al proprietario e che nessuno lo abbia ricondiviso. Per uno stato superato il server restituisce 412 e il client rilegge i dati del viaggio.
4. Verifica una prenotazione con PDF, il ritorno offline, la mappa con rete mobile e i flussi di accesso prima di procedere con un rilascio reale.

Nessun servizio di produzione è stato modificato. La revisione usa le dipendenze e il sistema di compilazione presenti nell’archivio.

## Controlli ripetibili

Ambiente usato per il collaudo locale con Node 24, npm e Chromium. Esegui i comandi dalla radice `viaggi`. La suite browser usa Chrome installato oppure il percorso dell’eseguibile indicato nella variabile d’ambiente `CHROME_BIN`.

```sh
npm ci --prefix client
npm ci --prefix server
npm run build --prefix client
npm run lint --prefix client
npm test --prefix client
npm run controlla --prefix server
npm run lint --prefix server
npm test --prefix server
npm run test:db --prefix server
npm run test:browser --prefix client -- --workers=2 --timeout=120000
```

Per ripetere una prova browser specifica, ad esempio quella che controlla il caricamento interrotto della mappa, usa il comando seguente.

```sh
npm run test:browser --prefix client -- --project=app --workers=1 e2e/mappa-ripresa.spec.ts
```

La suite completa usa autenticazione simulata, servizi di test su localhost e database in memoria. Nell’ambiente isolato di revisione le suite sono state eseguite in gruppi con Chromium headless, rendering software per WebGL e avvio diretto del caricatore TypeScript quando necessario. Il test di produzione reale con account, email, GPS e mappe esterne resta separato.

## Risultati

- Compilazione, TypeScript ed ESLint superati. 87 test client, 89 test server e 91 test con PGlite superati.
- 629 scenari Playwright distinti superati in più esecuzioni nei tre cicli. La lista è confrontata con `playwright test --list`. Per ciascuno è riportato l’ultimo esito osservato, senza duplicare i tentativi. Non tutti i casi sono stati ripetuti dopo ogni successiva modifica.
- La scansione dei comandi ha provato 585 voci in 10 sezioni, contando le ripetizioni fra sezioni e raggruppando le righe dello stesso tipo. Controlla raggiungibilità e reazione. Le prove degli esiti verificano separatamente il risultato atteso.
- I dati si trovano in `doc/qualita/revisione-8c0b607`. La cartella include gli esiti, i resoconti grafici, i comandi e i campioni dei tempi. Il rapporto interattivo e le schermate sono consegnati separatamente.

## Ripetere il confronto dei tempi

Estrai la versione originale in un’altra cartella e installa le dipendenze anche nel suo client. Dalla cartella `client` della revisione avvia il confronto sostituendo il primo percorso con quello dell’originale.

```sh
node --import ../server/node_modules/tsx/dist/loader.mjs strumenti/confronto-revisione.mts /percorso/originale/viaggi/client .
```

Il comando crea due build di prova e scrive i campioni in `client/test-results/confronto-revisione/misure.json`. Usa le porte 5257 e 5258, il browser di prova e un viaggio simulato. Evita altri carichi pesanti durante la misura.

Confronto finale con 16 contesti per versione. Valori in millisecondi, fino al calcolo del layout.

| Azione | Mediana iniziale | Mediana aggiornata | P95 iniziale | P95 aggiornato |
| --- | ---: | ---: | ---: | ---: |
| Avvio | 264,5 | 264 | 503 | 385 |
| Panoramica | 17 | 17 | 31 | 28 |
| Programma | 17 | 17,5 | 43 | 41 |
| Cambio giorno | 9 | 8 | 16 | 17 |
| Pannello mappa | 168,5 | 165,5 | 371 | 316 |
| Biglietti | 15 | 16 | 43 | 32 |
| Filtro Hotel | 4,5 | 4 | 7 | 7 |
| Filtro Tutti | 3 | 4 | 7 | 7 |
| Filtro spese | 14 | 4 | 20 | 12 |

Il tempo della mappa termina al titolo del pannello. Servono altre misure per la prima cartina utile con rete reale. Su 16 campioni il P95 è il massimo. Il file `pilota.json` conserva la prima serie da 6 contesti per versione, registrata prima di riutilizzare i calcoli del fuso orario al cambio di schermata.

## File modificati

- `client/e2e/finale.spec.ts`
- `client/e2e/vero.spec.ts`
- `client/playwright.config.ts`
- `client/src/accesso.ts`
- `client/src/kippu/guida.js`
- `client/src/kippu/kippu.css`
- `client/src/kippu/kippu.js`
- `client/src/kippu/mappa-cartina.js`
- `client/src/kippu/mappa-viste.js`
- `client/src/lib/sincro.test.ts`
- `client/src/lib/sincro.ts`
- `client/src/main.ts`
- `server/src/richiesta.dbtest.ts`
- `server/src/routes/allegati.ts`

## Nuovi test e strumenti

- `client/e2e/rifiniture.spec.ts`
- `client/e2e/percorsi.spec.ts`
- `client/e2e/mappa-ripresa.spec.ts`
- `client/strumenti/confronto-revisione.mts`
