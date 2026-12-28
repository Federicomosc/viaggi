# Kippu sul computer: design

> 2026-12-11 · approvato (le 4 decisioni come proposte) · prototipo: fatto (copia di prova, non nell'app)

## Perché
Oggi Kippu sul computer è il telefono in mezzo allo schermo: una colonna larga 480 px, con il resto della finestra vuoto (`#root { max-width: 480px }` in `index.css`). Anche la barra delle schede in basso, la mappa e i fogli che salgono dal basso sono quelli del telefono.

Il computer però è il posto dove un viaggio si **prepara**: si confrontano voli e hotel in altre schede del browser, si incollano codici di prenotazione, si guarda la mappa in grande mentre si scrive il programma. La versione da computer deve sfruttare lo spazio per far vedere **più cose insieme**: il programma accanto alla mappa, le spese accanto a chi deve a chi, la lista dei posti accanto alla cartina.

Il capitolo 10 di `design-pagina-viaggio.md` aveva già disegnato la pagina del viaggio a due e tre colonne, ma non è mai stato costruito e non conosceva Mappa, Spese, la Home nuova e il tutorial. Questo documento lo riprende e lo allarga a tutta l'app.

## Obiettivi
- **Sul telefono non cambia niente.** Ogni regola nuova sta dentro `@media (min-width: 840px)`. Sotto quella larghezza l'app è identica a oggi, pixel per pixel.
- **Tre misure di finestra**, le stesse del capitolo 10:

  | Finestra | Disposizione |
  |---|---|
  | sotto 840 px (telefono, tablet in verticale) | come oggi: una colonna centrata |
  | da 840 px | **computer**: colonna di navigazione a sinistra, contenuto largo |
  | da 1200 px | **computer largo**: in più, un pannello a destra dove serve |

- **Ogni pagina usa la larghezza** in un modo pensato per lei, non solo "allargata" (vedi *Come si costruisce*).
- **Navigazione a sinistra:** la barra delle schede in basso diventa una colonna fissa a sinistra. Spese, Valigia e Documenti escono da "Altro" e diventano voci della colonna, perché lo spazio c'è.
- **Fogli e moduli al centro:** quello che sul telefono sale dal basso (Nuovo viaggio, Metti nel programma, una spesa, il calendario) sul computer si apre in una **finestra al centro**, con lo sfondo scurito.
- **Mouse e tastiera:**
  - effetti al passaggio del mouse (`@media (hover: hover)`);
  - Esc chiude, come già fa;
  - ← → cambiano giorno in Programma e Mappa;
  - la rotella scorre in orizzontale le file di giorni;
  - il contorno di Tab si vede sempre.
- **Stesso aspetto:** stessi colori, caratteri, biglietti ed etichette, tema chiaro e scuro. Niente di nuovo da imparare.

## Non obiettivi (per ora)
- Un'app da installare (Mac, Windows): resta il sito, apribile nel browser.
- Trascinare con il mouse le attività da un giorno all'altro o da una lista alla mappa: utile, ma è un progetto a sé.
- Scorciatoie da tastiera avanzate (tipo "N" per nuova attività) oltre a Esc e alle frecce.
- Stampa del programma o esportazione in PDF.
- Disposizioni speciali per tablet in orizzontale: tra 840 e 1200 px vale quella "computer".

## Cosa non deve mai succedere
- Il telefono cambia aspetto per sbaglio: ogni fase si chiude confrontando le schermate a 375 px prima e dopo.
- Righe di testo lunghe come lo schermo: il testo non supera mai 720 px di larghezza (circa 70 caratteri per riga).
- Un pannello o una finestra che esce dallo schermo, o si sovrappone alla colonna di sinistra.
- Due modi diversi di fare la stessa cosa nella stessa schermata (per esempio la lista dei posti sia a sinistra sia sopra la mappa).
- Dati chiesti due volte al server perché la stessa cosa è mostrata in due colonne.
- Colori fuori dalla palette di Kippu, ombre.

## Strade considerate
| Domanda | Strade | Scelta |
|---|---|---|
| Come si fa | A. un'app separata per il computer · **B. la stessa app, con regole CSS in più sopra 840 px e piccoli ritocchi al codice** | **B** (mia proposta): un solo codice, il telefono non si tocca, ogni pagina guadagna la sua versione larga |
| Dove va la navigazione | barra in alto · **colonna a sinistra** · resta in basso | **A sinistra** (mia proposta): su uno schermo largo e basso lo spazio in verticale è prezioso; è anche quello che fanno Google Calendar, Notion, Wanderlog |
| "Altro" sul computer | resta una pagina · **le sue voci vanno nella colonna** | **Nella colonna** (mia proposta): Spese, Valigia e Documenti a un clic invece che due |
| La Mappa | cartina a tutto schermo come sul telefono · **lista a sinistra e cartina a destra, come Google Maps** | **Lista e cartina affiancate** (mia proposta), da decidere sul prototipo |
| Il pannello a destra da 1200 px | sempre · **solo dove aggiunge qualcosa** · mai | **Solo dove serve** (mia proposta): Programma (la mappa del giorno), Prenotazioni e Spese; non su Panoramica (ripeterebbe le stesse cose) né su Mappa (è già tutta cartina) |
| Punti di cambio | 768 / 1024 · **840 / 1200** | **840 / 1200**, come il capitolo 10 (classi di larghezza di Android): a 768 un tablet in verticale sta meglio col telefono |

## Come si costruisce

### 1. La struttura di tutte le pagine
- `#root` non è più largo 480 px sopra 840 px. Ogni pagina decide la sua larghezza, con un massimo di **1356 px** centrato (il conto del capitolo 10: 240 + 24 + 720 + 24 + 300 + 48 di margini).
- Gli elementi fissi oggi larghi 480 px e centrati vanno ripensati uno per uno. Sono sei: barra sottile e barra delle schede (`TripDetailPage.css`), Mappa, Benvenuto, Suggerimento, Foglio del programma.
- Un piccolo hook `useLargo()` (`matchMedia("(min-width: 1200px)")`) dice al codice quando montare il pannello di destra. Così sul telefono quel pannello non esiste e non chiede dati.

### 2. Accesso (`LoginPage`)
Una scheda di 400 px al centro, come oggi, ma su uno sfondo con la foto di una città (la stessa fonte della Home) e il logo grande sopra. Nessun'altra modifica.

### 3. Home (`TripsPage` + `Copertina`)
```
┌───────────────────────────────────────────────────────────────────────────────┐
│ K kippu                                              [+ Nuovo viaggio]  (F)   │
├───────────────────────────────────────────────────────────────────────────────┤
│ Ciao Federico                                                                 │
│ I miei viaggi                                                                 │
│ ┌───────────────────────────────────────────┐  ┌───────────────────────────┐  │
│ │  FOTO DELLA CITTÀ (copertina, 420 px)      │  │ Prima di partire          │  │
│ │  [TYO] Giappone                             │  │ ○ Manca l'hotel a Hakone  │  │
│ │  Tokyo · Hakone · Kyoto · Osaka             │  │ ○ Manca l'hotel a Kyoto   │  │
│ ├─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ┤  │ Vedi tutte ›              │  │
│ │ 23 giorni   │  FCO ✈ HND  sab 2 gen 13:15  │  └───────────────────────────┘  │
│ └───────────────────────────────────────────┘                                 │
│ Da scoprire a Tokyo   [foto] [foto] [foto] [foto] [foto]                      │
│ Più avanti            [cartolina] [cartolina] [cartolina]                     │
│ I tuoi viaggi         [ricordo] [ricordo] [ricordo] [ricordo]                 │
└───────────────────────────────────────────────────────────────────────────────┘
```
- La copertina occupa circa 2/3 della larghezza, con "Prima di partire" accanto invece che sotto.
- "Da scoprire" mostra più foto per riga, senza scorrere.
- Cartoline e ricordi passano da 1–2 colonne a 3–4.
- Il modulo **Nuovo viaggio** si apre in una finestra al centro, col calendario unico.

### 4. Pagina del viaggio: la cornice (`TripDetailPage`)
```
┌───────────────────┬──────────────────────────────────────────┬────────────────────┐
│ ‹ I miei viaggi   │                                          │  (solo da 1200 px, │
│ [TYO]             │   CONTENUTO DELLA SEZIONE                │   dove serve)      │
│ Giappone          │   largo al massimo 720 px                │                    │
│ 2–16 gennaio      │                                          │   pannello 300 px  │
│ 23 giorni         │                                          │                    │
│ (M)(G)(F) Invita  │                                          │                    │
│                   │                                          │                    │
│ ▌ Panoramica      │                                          │                    │
│   Programma       │                                          │                    │
│   Mappa           │                                          │                    │
│   Prenotazioni  3 │                                          │                    │
│   Spese    320 €  │                                          │                    │
│   Valigia    1/4  │                                          │                    │
│   Documenti       │                                          │                    │
│ ···               │                                          │                    │
└───────────────────┴──────────────────────────────────────────┴────────────────────┘
```
- **Colonna sinistra (240 px, ferma):**
  - la testata nera di oggi in piccolo (sigla, nome, date, conto alla rovescia, chi c'è);
  - sotto, le sezioni in verticale, con accanto un numero che dice cosa c'è dentro (3 prenotazioni, 1/4 in valigia);
  - in fondo il menu ···.
- La barra sottile in alto e la barra delle schede in basso **non ci sono**.
- La pagina "Altro" e la freccia "‹ Altro" sul computer spariscono: le loro voci sono nella colonna.
- Il codice resta uno solo: lo stesso elenco di link oggi in basso, spostato a sinistra dal CSS, più tre voci visibili solo sul computer.

### 5. Le sezioni
| Sezione | Sul computer | Pannello destro (da 1200 px) |
|---|---|---|
| **Panoramica** | Le sue sezioni in una griglia a due colonne: "Il prossimo" e "Da sistemare" in alto, "Da scoprire" e "Il percorso" sotto | — |
| **Programma** | Giorni in una fila con le frecce ‹ › (e ← →); mattina, pomeriggio e sera una sotto l'altra come oggi | **La mappa del giorno**: i numeri delle attività in ordine. Passando sopra un'attività si accende il suo segnaposto |
| **Mappa** | Vedi sotto | — |
| **Prenotazioni** | I biglietti in una colonna di 720 px; il modulo "Aggiungi" in una finestra al centro | Il prossimo viaggio in treno o aereo, con il codice da copiare |
| **Spese** | La lista delle spese | **Chi deve a chi e i grafici**, sempre visibili mentre aggiungi spese |
| **Valigia** | Le categorie in due colonne | — |
| **Documenti** | Le schede dei documenti in una griglia a due o tre colonne | — |
| **Account** | Una colonna di 720 px, centrata | — |

### 6. La Mappa
```
┌───────────────────┬─────────────────────┬───────────────────────────────────────────┐
│ (colonna viaggio) │ Cerca un posto…      │                                           │
│                   │ [Da vedere][Mangiare]│                                           │
│                   │ ‹ lun 12 · mar 13 ›  │              CARTINA                      │
│                   │ ──────────────────── │      (tutto lo spazio che resta)          │
│                   │ [foto] Hotel Gracery │                                           │
│                   │ [foto] 1 Tsukiji     │                                           │
│                   │ [foto] 2 Senso-ji    │                                           │
│                   │  …                   │                                           │
└───────────────────┴─────────────────────┴───────────────────────────────────────────┘
```
- **Un pannello di 360 px** tra la colonna del viaggio e la cartina, con dentro, in ordine:
  - la ricerca e le categorie;
  - i giorni;
  - la lista dei posti, in verticale invece della fila che scorre di lato.
- Funzionano come oggi:
  - un clic su un posto della lista accende il suo segnaposto;
  - un clic sul segnaposto evidenzia la riga nella lista.
- La **pagina di un posto** si apre **dentro il pannello**, al posto della lista, con "‹ Mappa" per tornare. La cartina resta visibile accanto, col segnaposto acceso.
- L'**Elenco** sul computer non serve più: la lista è già sempre aperta.
- Passando col mouse su una riga, il segnaposto pulsa.

### 7. Fogli, tutorial, suggerimenti
- **Finestre al centro**, larghe 480 px, con lo sfondo scurito:
  - Nuovo viaggio e Modifica viaggio;
  - Metti nel programma (`FoglioProgramma`);
  - Nuova spesa e Modifica spesa (`ModuloSpesa`, oggi una pagina);
  - il modulo Aggiungi prenotazione.

  Si chiudono con Esc o con un clic fuori (`useChiudiFuori`, che c'è già).
- **Benvenuto:** una scheda di 480 × 640 px al centro, non più a tutto schermo.
- **Suggerimento:** in basso a destra, accanto al contenuto, non sopra la barra (che sul computer non c'è).
- **Calendario unico:** sul computer mostra **due mesi affiancati**, così un viaggio a cavallo di due mesi si sceglie senza cambiare pagina.

### 8. Mouse e tastiera
- Al passaggio del mouse: righe e biglietti cambiano leggermente sfondo, i bottoni mostrano la manina.
- Le file che scorrono di lato (giorni, "Da scoprire") hanno le frecce ‹ › e si scorrono anche con la rotella.
- ← → cambiano giorno in Programma e Mappa, quando non stai scrivendo in un campo.
- Il contorno di Tab (`:focus-visible`) è sempre visibile, color accento.

## L'ordine del lavoro
Ogni fase si chiude con le schermate a 375 px (telefono uguale a prima), a 1280 px e a 1440 px, in tema chiaro e scuro, e un commit.

1. **Prototipo** (prima di toccare l'app): Home, pagina del viaggio con Programma, Mappa e Spese, a 1280 px, da guardare e correggere insieme.
2. **Fondamenta:**
   - `#root`;
   - la cornice del viaggio con la colonna sinistra (barre in alto e in basso tolte sul computer);
   - "Altro" spostato nella colonna;
   - `useLargo()`.
3. **Home e Accesso.**
4. **Mappa** con il pannello della lista e la pagina del posto dentro il pannello.
5. **Le sezioni:** Panoramica, Programma, Prenotazioni, Spese, Valigia, Documenti, Account.
6. **Pannello di destra** (da 1200 px): mappa del giorno nel Programma, chi deve a chi nelle Spese, il prossimo trasporto in Prenotazioni.
7. **Finestre al centro** per fogli e moduli, Benvenuto, Suggerimento, calendario a due mesi.
8. **Mouse e tastiera**, poi un giro completo con solo la tastiera.

## Come verificheremo che funziona
- **Misure:** 375 (telefono), 768 (tablet: deve restare come il telefono), 840, 1024, 1280, 1440, 1920 px. A ogni misura:
  - niente esce dallo schermo;
  - niente si sovrappone;
  - il testo non supera i 720 px.
- **Telefono:** confronto delle schermate a 375 px di ogni pagina prima e dopo ogni fase.
- **Dati:** nella scheda Rete del browser, una sezione aperta sul computer non fa più richieste di quante ne faccia sul telefono, a parte il pannello di destra.
- **Tastiera:** creare un viaggio, aggiungere un'attività e una spesa usando solo Tab, Invio, Esc e le frecce.
- I test di oggi (`npm test`) passano, più un test per `useLargo()`.

## Cosa ha insegnato il prototipo

- Le regole del computer devono vincere su quelle di ogni pagina: nel prototipo le ho scritte con `html` davanti. Nell'app vere conviene metterle in fondo a ogni file CSS della sua pagina, così l'ordine basta.
- La cartina va avvisata quando cambia misura (`ResizeObserver` → `invalidateSize`), altrimenti resta nera a pezzi. Serve anche sul telefono quando si gira.
- Sulla Mappa l'inquadratura tiene ancora conto delle schede in basso del telefono: sul computer i segnaposti finiscono un po' a sinistra. Da sistemare (padding diverso).
- "Chi deve a chi" a 300 px va su due righe (nomi sopra, cifra e Salda sotto): fatto.
- La Panoramica su due colonne funziona meglio di un pannello a destra: le sezioni hanno un ordine fisso (prossimo, da sistemare, da scoprire largo, il resto).
- Le foto dei ristoranti arrivano lente dal Giappone: nella lista lunga si vedono riempirsi piano piano. Non è un problema del computer.

## Richieste nate dal prototipo

- **Link alla prenotazione online** (vale anche per il telefono): un campo "Link alla prenotazione (facoltativo)" nel modulo, e un'etichetta "booking.com ↗" accanto ai biglietti allegati. Nell'app vera serve una colonna nuova `link` nella tabella `bookings` (da aggiungere al database, come le altre volte), e il server deve accettare solo indirizzi `http://` o `https://` (non lunghi più di 500 caratteri). Anche l'app mostra il link solo se inizia così, e lo apre in una scheda nuova.

## Rischi
- **La Mappa** è la parte più delicata: oggi è `position: fixed` con misure pensate per il telefono, e Leaflet va avvisato quando cambia la larghezza della cartina (`invalidateSize`), se no restano pezzi grigi.
- **Due disposizioni da tenere vive:** ogni modifica futura va provata a due larghezze. Per non dimenticarlo, una riga in questo documento e nelle descrizioni dei commit.
- **Le finestre al centro** cambiano come si chiudono i fogli. Va controllato che il "tocca fuori per chiudere" non chiuda per sbaglio una finestra mentre si sceglie una data nel calendario dentro di lei.

## Decisioni prese (2026-12-11)
1. **Mappa:** lista a sinistra e cartina a destra.
2. **Pannello di destra da 1200 px:** solo dove serve (Programma, Prenotazioni, Spese).
3. **"Altro":** sul computer le sue voci vanno nella colonna di sinistra.
4. **Prototipo** prima di toccare l'app.
