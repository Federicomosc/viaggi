# Spese di gruppo: design

> 2026-12-08 · da approvare · prototipo: https://claude.ai/artifact/Mw3Bkq9LuLcTQeyucUmrRR

## Perché
Ora che i viaggi sono condivisi, la cosa che un gruppo fa di più durante un viaggio è dividersi le spese. Oggi per farlo serve un'altra app (Splitwise, Tricount). Le spese diventano una scheda del viaggio, con quasi tutto quello che fa Splitwise e un aspetto all'altezza del resto di Kippu, grafici compresi.

## Obiettivi
- **Una spesa** ha titolo, importo, **valuta** (qualsiasi, la scegli tu), giorno e categoria (Cibo, Alloggio, Trasporti, Attività, Shopping, Altro).
- **Chi ha pagato:** una persona, oppure più persone, ognuna con la sua cifra ("io 7.000, Marco 23.000").
- **Chi c'entra e come si divide**, in quattro modi:
  - **Uguale** tra le persone spuntate (di partenza tutte);
  - **Importi** esatti per ognuno;
  - **Percentuali**;
  - **Quote** (es. una coppia conta 2, un singolo 1).

  I conti devono tornare: le cifre di chi ha pagato e gli importi fanno il totale, le percentuali fanno 100. Se non tornano, il modulo dice cosa manca e non salva.
- **I debiti restano nella loro valuta**, come su Splitwise: "Marco ti deve 40 € e 3.000 ¥". Una cena pagata in yen crea un debito in yen. Così un debito non cambia mai da solo con i cambi.
- **Vedi in:** in cima alla scheda scegli la valuta in cui vedere totali, medie, grafici e la lista (euro, yen, …). Ogni spesa viene convertita col cambio **del giorno della spesa**, fissato una volta per sempre.
- **Chi deve a chi**, per ogni valuta, col minor numero di pagamenti. **Salda** registra un pagamento ("Marco ti ha dato 3.000 ¥") e quel debito si chiude. Si può anche saldare un debito in yen pagando in euro: l'app converte col cambio di oggi e chiude il debito in yen.
- **Grafici:** per categoria e giorno per giorno.
- Tutti nel viaggio aggiungono, modificano ed eliminano le spese (come per il resto: tutti uguali).

## Non obiettivi (per ora)
- Foto dello scontrino: arriva con il progetto **biglietti allegati**, il prossimo.
- Notifiche ("Marco ha pagato la cena"): arrivano con il progetto **notifiche**, dopo gli allegati.
- Commenti sulle spese, spese ricorrenti, esportazione in Excel, storico delle modifiche.
- Saldi che sommano più viaggi insieme, pagamenti veri (PayPal, Satispay): Salda registra solo che vi siete pagati.

## Cosa non deve mai succedere
- Conti che non tornano: la somma delle parti diversa dal totale, anche di un centesimo.
- Un debito che cambia da solo perché è cambiato il cambio.
- Vedere o modificare le spese di un viaggio in cui non sei.
- Perdere le spese di una persona perché è uscita dal viaggio: i conti con lei restano.
- Colori fuori dalla palette di Kippu, ombre.

## Strade considerate
| Domanda | Strade | Scelta |
|---|---|---|
| Valuta | A. tutto in euro scritto a mano · B. valuta del posto con cambio fisso per il viaggio · **C. ogni valuta, col cambio del giorno** | **C**, scelta tua, con la valuta in cui vedere tutto a scelta |
| Quale giorno di cambio | **giorno della spesa** · oggi | **Giorno della spesa**, scelta tua, per totali e grafici |
| In che valuta sono i debiti | A. tutti in euro (ogni spesa convertita col cambio del suo giorno) · **B. ogni valuta per conto suo, come Splitwise** | **B**, scelta tua: con A un debito pari in euro poteva risultare aperto in yen; con B nessun debito dipende dai cambi |
| Come si divide | uguale tra tutti · uguale tra chi scegli · **tutti i modi di Splitwise** | **Tutti**, scelta tua: uguale, importi, percentuali, quote; più persone che pagano |
| Com'è la scheda | **A. tutto in una pagina** · B. tre sotto-schede · C. persona per persona | **A**, scelta tua sul prototipo, con una lista sola (niente blocchi per giorno) e il simbolo € al posto della parola "Spese" nella barra |
| Da dove arrivano i cambi | un servizio a pagamento con chiave · **un servizio gratuito senza chiave, salvato nel nostro database** | **Gratuito e salvato** (mia scelta): `fawazahmed0/currency-api` (oltre 150 valute, storico giorno per giorno, provato il 2026-12-08). Ogni giorno si chiede una volta sola; se un giorno il servizio sparisce, i conti fatti restano |
| Le persone nelle spese | `members.id` · **`uid` dell'account** | **uid** (mia scelta): se qualcuno esce dal viaggio la sua riga in `members` sparisce, ma i conti con lui devono restare |

## Come si costruisce

### 1. Database
Tabelle nuove (in `schema.sql`, e uno script `npm run aggiungi-spese` per il database vero: solo `CREATE TABLE IF NOT EXISTS`, si può lanciare più volte):

| Tabella | Cosa contiene |
|---|---|
| `cambi` | `data`, `valuta`, `per_euro` (quanto vale 1 € in quella valuta quel giorno). Chiave: `(data, valuta)`. Comune a tutti i viaggi |
| `spese` | `id`, `trip_id` (`ON DELETE CASCADE`), `titolo`, `categoria`, `data`, `importo`, `valuta`, `divisione` (`uguale`/`importi`/`percentuali`/`quote`), `cambio_del` (il giorno di cambio usato davvero), `creata_da` (uid) |
| `spese_pagatori` | `spesa_id` (`CASCADE`), `uid` (`REFERENCES utenti`), `importo`. Chiave `(spesa_id, uid)` |
| `spese_quote` | `spesa_id` (`CASCADE`), `uid`, `valore` (quello che hai scritto: 1 se spuntato, la cifra, la percentuale, le parti), `importo` (quanto gli spetta, nella valuta della spesa, calcolato dal server). Chiave `(spesa_id, uid)` |
| `rimborsi` | `id`, `trip_id` (`CASCADE`), `da` (uid), `a` (uid), `importo`, `valuta` (quella del debito), `data`, `creato_da` |

Gli importi sono `NUMERIC(14,2)`. **I centesimi:** il server calcola `spese_quote.importo` arrotondato alle cifre della valuta (yen: 0 decimali, euro: 2) e distribuisce l'avanzo un'unità alla volta alle prime persone, così la somma è sempre esattamente il totale (90 € in tre: 30 + 30 + 30; 100 € in tre: 33,34 + 33,33 + 33,33).

### 2. Server
**Il controllo "sei nel viaggio?"** (`viaggio.ts`): `spese` e `rimborsi` entrano nell'elenco delle tabelle con righe di un viaggio, così `/api/spese/:id` e `/api/rimborsi/:id` passano dal controllo unico come le altre. Con i test in `viaggio.test.ts` e `viaggio.dbtest.ts`.

**I cambi (`cambi.ts`, nuovo):** `cambiDel(data)` restituisce i cambi di quel giorno e il giorno usato davvero.
1. Se `cambi` ha già quel giorno, li prende da lì.
2. Altrimenti li chiede al servizio (`https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@<data>/v1/currencies/eur.json`, di riserva `https://<data>.currency-api.pages.dev/v1/currencies/eur.json`; per un giorno futuro `@latest`), con un tempo massimo di qualche secondo, e salva solo le valute che offriamo.
3. Se il servizio non risponde: l'ultimo giorno salvato prima di quella data. Se non c'è niente: 503 "Non riesco a sapere il cambio, riprova tra poco".

Una spesa con una data futura usa il cambio più recente; se poi la modifichi, il cambio si ricalcola (mia scelta: è raro, le spese si segnano quando si paga).

**I conti (`conti.ts`, nuovo, funzioni pure con i test):** controlla che una spesa torni (pagatori = totale; importi = totale; percentuali = 100; almeno una persona) e calcola le parti di ognuno con i centesimi giusti.

**Rotte nuove**
| Rotta | Cosa fa |
|---|---|
| `GET /api/trips/:id/spese` | `{ spese, rimborsi, cambi, persone }`: ogni spesa con i suoi pagatori e le sue parti; `cambi` = i cambi di ogni giorno usato più quelli di oggi (per Vedi in e per saldare in un'altra valuta); `persone` = nome e foto di tutti quelli che compaiono, anche se sono usciti dal viaggio |
| `POST /api/trips/:id/spese` | crea la spesa: controlla i conti, che le persone siano nel viaggio e valuta/categoria/data, prende i cambi, salva tutto in una transazione |
| `PUT /api/spese/:id` | modifica, con gli stessi controlli; il viaggio della spesa viene dal database, mai dalla richiesta. Chi è uscito dal viaggio può restare in una spesa che lo conteneva già, ma non può esserci aggiunto |
| `DELETE /api/spese/:id` | elimina |
| `POST /api/trips/:id/rimborsi` | registra un pagamento tra due persone che sono o sono state nel viaggio (chi è uscito con dei debiti si può ancora saldare) |
| `DELETE /api/rimborsi/:id` | lo annulla |

### 3. App
Come il prototipo, versione A.
- **Barra delle schede:** una quinta scheda con l'icona € (nome per i lettori di schermo: "Spese").
- **Scheda Spese (`schede/Spese.tsx`)**, dall'alto:
  1. il blocco nero: totale, "a testa" e "al giorno" nella valuta di **Vedi in** (la valuta scelta si ricorda su quel telefono per quel viaggio; di partenza euro), e sotto la riga a puntini **Devi** / **Ti devono** per ogni valuta ("40 € · 3.000 ¥"), con accanto, piccolo, quanto fa in tutto nella valuta di Vedi in al cambio di oggi;
  2. **Chi deve a chi**: una riga per ogni pagamento, nella sua valuta ("Giulia → Tu 3.000 ¥"), con **Salda**. Salda chiede conferma della cifra, che si può cambiare, e della valuta con cui paghi: se è un'altra, l'app mostra la conversione al cambio di oggi e registra il pagamento nella valuta del debito;
  3. **Per categoria** (barre, la prima in rosso);
  4. **Giorno per giorno** (colonne dei giorni del viaggio, il più caro in rosso; sotto, quanto si è speso prima di partire);
  5. **Spese:** una lista sola dalla più recente, le prime 6 e poi "Vedi tutte"; ogni riga con data, chi ha pagato, la cifra nella valuta scelta, quella originale e la tua parte. **+ Aggiungi** nella testa della sezione. I pagamenti registrati con Salda stanno nella lista anche loro, e si possono annullare.

  Se nel viaggio sei solo tu, "Chi deve a chi" non c'è: la scheda serve per tenere i conti tuoi.
- **Nuova spesa / modifica (`spese/nuova`, `spese/:id`):** il modulo del prototipo (valuta e importo grandi, con "≈ 87,40 € al cambio del 19 aprile"; cosa, categoria, giorno; chi ha pagato, con **Più persone**; come si divide, con Uguale / Importi / % / Quote e quanto va a ognuno). Toccando una spesa della lista si apre lo stesso modulo, con **Elimina**. Valuta di partenza: l'ultima usata in quel viaggio.
- **Calcoli sul telefono (`lib/spese.ts`, funzioni pure con i test):** saldi per valuta (nessuna conversione), chi deve a chi per valuta (il più in debito paga il più in credito, finché tutti sono pari), conversione col cambio del giorno per totali, grafici e lista. Le parti di una spesa le calcola il server; il modulo ha una copia piccola dello stesso calcolo solo per mostrarle mentre scrivi.
- Solo colori di Kippu, niente ombre, tema chiaro e scuro.

### 4. Online
- Prima tutto sul Mac con il branch "sviluppo" di Neon; poi, con il tuo ok, `npm run aggiungi-spese` sul database vero e il push. Lo script aggiunge solo tabelle: il codice vecchio online continua a funzionare, quindi l'ordine tra script e push non conta.

## L'ordine del lavoro
Ogni passo lascia l'app funzionante:
1. **Database e cambi:** tabelle, script, `cambiDel` con i test.
2. **Server:** conti con i test, le sei rotte, il controllo unico esteso.
3. **Scheda Spese:** testa, chi deve a chi, grafici, lista (solo lettura), con `lib/spese.ts` e i test.
4. **Modulo:** aggiungere, modificare, eliminare.
5. **Salda:** pagamenti registrati e annullabili.
6. **Prova sul Mac** con Bruno (l'amico finto) sul branch; poi database vero e push.

## Rischi
- **Il servizio dei cambi è gratuito e di una persona sola:** potrebbe smettere. Per questo i cambi si salvano nel nostro database (i conti fatti restano) e c'è un indirizzo di riserva; se sparisce del tutto si cambia solo `cambi.ts`.
- **Arrotondamenti:** con le conversioni i totali nella valuta di vista possono differire di qualche centesimo dalla somma delle righe. I debiti invece non si convertono mai: si calcolano dalle parti salvate, nella loro valuta, e sono esatti al centesimo (o allo yen).
- **Molte valute in un viaggio** (es. Giappone e Corea): "Chi deve a chi" ha più righe. È il prezzo di debiti che non cambiano con i cambi.
- **Una persona esce dal viaggio con dei debiti:** resta nei conti con il suo nome e la scritta "non è più nel viaggio"; Salda funziona anche con lei. Lei però non vede più il viaggio (il controllo unico non ha eccezioni). Per questo, se esci o il creatore ti toglie mentre hai ancora da dare o da ricevere, l'app lo avvisa prima ("Hai ancora 42 € da dare a Marco: vuoi uscire lo stesso?").

## Lasciato a chi costruisce
- L'elenco esatto delle valute offerte (circa 30, le più comuni per viaggiare).
- Testi esatti di messaggi e bottoni, e il disegno della conferma di Salda.
- Nomi delle funzioni e dei file nuovi, a parte quelli scritti sopra.
