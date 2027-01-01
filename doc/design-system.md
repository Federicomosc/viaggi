# Design system di Kippu

I valori stanno in cima a `client/src/kippu/kippu.css`, dentro `:root`. Si cambiano solo lì. La mappa (`mappa.css`) usa gli stessi.

## L'idea

Kippu in giapponese vuol dire biglietto. Dal mondo dei treni prendiamo quello che serve, non la decorazione:

- **Il biglietto è la scelta.** Quello che hai scelto diventa un biglietto arancio con le due tacche. Vale per menu, filtri, giorni, viste e tipi. Nessun altro segno dice «scelto».
- **La linea è la giornata.** Le cose da fare sono fermate su una linea. Il colore è quello della città, lo stesso del calendario e della mappa. La notte è il capolinea.
- **Lo strappo separa.** Un biglietto ha una parte da leggere e una da staccare, dove stanno codice e stato.

## Sei regole

1. Un solo segno per «scelto»: il biglietto arancio (`--selected`).
2. Un solo comando arancio per pagina (`--action`). È il + in alto a destra (`.addtop`); in Mappa, Biglietti, Spese e Documenti lo sostituisce il comando della pagina. Nella barra in basso no: provato e bocciato. Gli altri comandi sono neri (`btn ink`) o chiari (`btn subtle`).
3. I riquadri solo per gli oggetti veri: biglietti, moduli, schede con foto. Gli elenchi stanno sulla pagina.
4. Le ore come su un tabellone: in colonna, con le cifre tutte larghe uguali (`tabular-nums`). In grassetto nel Programma, dove si cercano; normali sui biglietti, dove contano prima le sigle.
5. Il rosso (`--error-text`) solo per errori ed eliminazioni.
6. Il grassetto è per una cosa sola in ogni blocco: il nome, il totale o l'ora. Le voci di menu non scelte e i dettagli sono in peso normale.

## Colori

| Nome | Chiaro | Scuro | Dove |
|---|---|---|---|
| `--page` | `#f8f7f4` | `#141516` | sfondo della pagina |
| `--panel` | `#ffffff` | `#1f2123` | riquadri, finestre, barra in basso |
| `--faint` | `#f1efea` | `#2b2d30` | pulsanti chiari, binari dei selettori |
| `--soft` | `#fff0e7` | `#4a2c21` | treni, avvisi leggeri |
| `--salvia` | `#eef3ef` | `#24332f` | hotel, bus e auto |
| `--ink` | `#202321` | `#fff9ee` | testo |
| `--muted` | `#646863` | `#bdbab3` | testo secondario |
| `--line` | `#e7e5df` | `#36383b` | linee sottili |
| `--control-border` | `#827d75` | `#8f8c86` | bordo dei campi |
| `--brand` | `#ee5426` | `#ee5426` | marchio e figure, mai testo |
| `--action` | `#c24410` | `#ff8a5c` | comando principale |
| `--selected` | `#ffb27f` | `#ffb27f` | il biglietto della scelta |
| `--verde` | `#2f524c` | `#2f524c` | hotel, auto, conferme |
| `--avviso` | `#7a4a08` | `#f0c987` | «Da prenotare» |
| `--error-text` | `#b3261e` | `#ffac9a` | errori ed eliminazioni |
| `--focus` | `#005aa8` | `#8cd4ff` | contorno della tastiera |

Le tinte di partenza `#F56B32` e `#C94814` sono state scurite: sull'avorio facevano 2,8:1 e 4,4:1. `#EE5426` arriva a 3,3:1, abbastanza per una figura, e `#C24410` a 4,7:1, abbastanza per il testo.

### Tre famiglie di colore che non si mescolano

- **Città:** il colore della linea (`--city`, da `stopInk()`), uguale in Home, Programma e Mappa. Dice *dove*.
- **Biglietti:** scuro il volo, pesca il treno, salvia hotel, bus e auto. Dice *con che cosa*.
- **Segnaposti della mappa:** un colore per tipo di posto. Dice *che cos'è*, e c'è sempre anche l'icona o il numero.

Le categorie di spesa non hanno un colore: icona, nome e barra bastano.

I colori delle città vengono da `stopInk()` in `kippu.js`. Nel tema scuro il CSS li schiarisce.

## Testo

Due caratteri: **Kippu** (Gabarito Black) per titoli, sigle e numeri grandi, **DM Sans** per tutto il resto.

| Nome | Misura | Dove |
|---|---|---|
| `--f0` | 12,6 px | solo le voci della barra in basso |
| `--f1` | 13 px | dettagli, etichette |
| `--f2` | 14,4 px | pulsanti, testo secondario |
| `--f3` | 16 px | testo e nomi |
| `--f4` | 19 px | titoli delle sezioni |
| `--f5` | 24 px | data del giorno, ora sugli ingressi |
| `--f6` | 32 px | titolo della pagina |

## Forma, spazio e movimento

- **Angoli:** `--r1` 4, `--r2` 8 (selezioni), `--r3` 12 (comandi e campi), `--r4` 16 (biglietti e riquadri), `--r5` 20 (finestre).
- **Spazi:** multipli di 4. 8 fra cose vicine, 12–16 dentro un blocco, 24 fra sezioni.
- **Ombre:** nessuna nelle pagine. Solo sopra la cartina, dove un comando deve staccarsi dallo sfondo.
- **Tempi:** `--t1` 100 ms pressione, `--t2` 180 ms scelta, `--t3` 240 ms menu, `--t4` 300 ms pannelli; 200 ms il cambio di pagina, una dissolvenza sola. Con «riduci movimento» si spegne tutto.
- **Si può interrompere:** il biglietto della scelta scivola con `scivola()`, che riparte dal punto in cui si trova. Un tocco non aspetta mai la fine di un movimento.
- **Da toccare:** almeno 44×44 px, anche quando il disegno è più piccolo.

## Schermi

| Da | Che cosa cambia |
|---|---|
| 320 px | selettori sotto il titolo se non ci stanno, solo l'icona della mappa |
| 541 px | comandi di un'attività in fila |
| 768 px | biglietti su due colonne |
| 861 px | menu a lato al posto della barra in basso |
| 1101 px | calendario e giornata uno accanto all'altra |

## Stati

| Stato | Come si vede |
|---|---|
| passaggio del mouse | fondo `--faint`, o titolo sottolineato nelle righe |
| premuto | la riga si schiarisce dopo 60 ms, così non lampeggia mentre scorri |
| usato | un biglietto già passato perde il tagliando (`.coupon.usato`) |
| tastiera | contorno `--focus` di 3 px |
| scelto | biglietto arancio |
| spento | opacità ridotta, niente cursore |
| in attesa | riquadro vuoto della stessa misura, così niente salta |
| vuoto | una frase e un solo comando |
| errore | `--error-text`, con che cosa fare |
| fatto | messaggio in basso, con «Annulla» se si può tornare indietro |
| senza rete | striscia in alto, si continua a usare l'app |

## I tre segni, da vicino

- **Biglietto arancio.** `--selected` con la maschera `--ticketCut` (due tacche a metà altezza). In più cambia il peso del testo: il colore non è mai l'unico indizio.
- **Linea.** 3 px, colore della città, fermate da 13 px. Piena fra due cose da fare, tratteggiata per uno spostamento o per una tappa da aggiungere.
- **Perforazione.** Forellini da 6 px ogni 14 px (`--denti…`), solo su biglietti e copertine. Nel chiaro il foro è `--foro`, nello scuro lascia vedere la pagina. Mai come decorazione di altri riquadri.

## Immagini

Illustrazioni a stampa piatta: niente contorni neri, niente sfumature, inchiostri presi dalla tavolozza (`#ee5426`, `#ffb27f`, `#2f524c`, `#fffdf8`, `#202321`). Foto solo per i posti veri. Icone Lucide, una misura per contesto.

## Aggiungere una pagina

1. Titolo con `.pagehead`. Il comando arancio sta a destra, sul telefono e sul computer.
2. Il file giusto: `base.js` (basi), `biglietti.js`, `programma.js`, `spese.js`, `moduli.js`, `carte.js`, `piani.js`, `kippu.js` (azioni e avvio). Condividono lo stesso spazio: un nome nuovo non deve esistere già.
3. Per scegliere fra due o tre viste usa `.modebar`, per filtrare usa `.typeTab`. La selezione arriva da sola.
4. Per un elenco usa `row()`. Niente riquadro se non è un oggetto vero.
5. Colori e misure solo con i nomi qui sopra.
6. Il comando che salva resta in vista: nei moduli lunghi la barra in fondo è fissa, anche sul computer.
7. Provala a 320 px e nel tema scuro, poi lancia `npm run test:browser`.
