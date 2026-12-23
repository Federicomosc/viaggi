# Collaudo, rilascio e ritorno indietro

Breve guida per portare sul sito la revisione di qualità del 23 dicembre 2026. Finché non fai i passi della parte 2, il sito resta com'è.

## 1. Provarla sul Mac, senza toccare dati veri

Dalla cartella `client/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run lint` e `npm run build` | regole e tipi |
| `npm test` | le regole dell'app (date, conti, sincronizzazione) |
| `npm run test:browser` | l'app in Chrome, con server finto; anche la versione finale senza rete |

Dalla cartella `server/`:

| Comando | Che cosa prova |
| --- | --- |
| `npm run controlla`, `npm run lint` | tipi e regole |
| `npm test` | conti, letture, cambi |
| `npm run test:db` | il server vero su un database in memoria che poi sparisce, compresi due telefoni insieme, copia e ripristino |

`npm run build` usa la configurazione del sito che hai sul Mac: durante la revisione non è stato lanciato apposta. La versione finale è stata compilata con `e2e/finale.config.ts`, che non legge nessun file `.env`.

## 2. Pubblicare, in quest'ordine

1. **Copia di sicurezza**, da `server/`: `npm run copia:sito`. Il file finisce in `server/copie/` e contiene dati veri: resta sul Mac.
2. **Aggiorna il database del sito**, da `server/`: `npm run aggiungi-tabelle:sito`. Aggiunge quattro colonne e non cancella niente. Si può rilanciare senza danni, e se si ferma a metà annulla tutto.
   - `trips.invito_scade`: gli inviti già mandati valgono altri 30 giorni
   - `notifiche_token.dettagli`: di base le notifiche non mostrano dettagli
   - `utenti.eliminazione`: per completare un'eliminazione interrotta
   - `richieste.impronta`: per riconoscere i doppioni
3. **Salva e pubblica** il codice (commit e push).
4. **Controlla**: apri il sito, crea una visita di prova e cancellala. Se compare «Kippu si sta aggiornando» manca il passo 2.

L'app vecchia continua a funzionare con il database aggiornato: tra il passo 2 e il 3 non c'è fretta.

## 3. Tornare alla versione precedente

- **Il codice**: su Vercel, Deployments → la versione di prima → Promote to Production. Le colonne nuove possono restare: la versione vecchia non le guarda.
- **Le modifiche rimaste sui telefoni**: prima di tornare indietro chiedi a tutti di aprire Kippu con la rete e di controllare che la striscia in alto non dica «da inviare». La versione vecchia non conosce il nuovo formato delle modifiche in attesa.
- **I dati**: il ripristino (`npm run ripristina -- copie/nome-file`) funziona solo su un database **vuoto**. Crea un ramo nuovo su Neon, ripristina lì, controlla, e solo dopo cambia l'indirizzo. Non svuotare mai quello in uso. Quello che è stato scritto dopo la copia non c'è.

## 4. Da provare sui telefoni veri

Il computer non può dimostrare queste cose. Bastano un iPhone e un Android, con un viaggio inventato.

| Prova | Come | Va bene se |
| --- | --- | --- |
| Senza rete da zero | Installa, apri il viaggio, Impostazioni → Prepara per l'uso offline, e tocca il bottone. Modalità aereo, chiudi l'app, riaprila | Il titolo si apre dalla Home |
| Poco spazio | Lo stesso, col telefono quasi pieno | Dice «Spazio insufficiente», mai un segno verde |
| Due persone | Stessa visita, orari diversi, uno dei due in modalità aereo | Compare la scelta tra le due versioni |
| Notifiche | Attivale, blocca lo schermo, fai cambiare qualcosa a un compagno | Arriva, senza dettagli |
| Uscita | Esci e fai entrare un altro account | Nessun dato del primo |
| Voce | VoiceOver e TalkBack: trova il treno, apri il titolo, correggi due errori in un modulo | Si fa tutto senza guardare |
| Sole e buio | Un biglietto all'aperto a mezzogiorno e di notte | Orario e codice si leggono |
| Batteria e fluidità | Mezz'ora di uso, scorrimento di Biglietti e Mappa | Niente scatti, consumo normale |
| Lettura con Gemini | Una mail inventata | Compila il modulo, o dice perché no |
| Calendario | Importa il file `.ics` in un calendario di prova Apple e Google | Orari giusti, hotel a giorni interi |
