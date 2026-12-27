# Mappa più veloce (27 dicembre 2026)

Obiettivo: aprirla subito e non farla scattare, senza cambiarne l'aspetto. Ogni numero viene da `client/strumenti/mappa-vera.mts`: app compilata, OpenFreeMap vero, viaggi inventati, Chrome su un Mac M4 Pro col processore rallentato quattro volte. **Nessun telefono vero.**

Prima = `093e6b7`. I valori sono mediana / p95, in millisecondi.

## Che cosa la rallentava, dal peso maggiore

1. **Cominciava al tocco.** Stando sulla Home non si preparava niente: libreria, cartina e piastrelle partivano tutte insieme dopo.
2. **Tornando si disegnava due volte**, la prima col mondo intero e tutti i segnaposti, poi al posto giusto. Con 5.000 luoghi erano 4,6 secondi.
3. **Misure chieste al browser decine di volte per tocco**, ognuna a pagina appena cambiata: lo obbligavano a impaginare da capo.
4. **Una prova della scheda grafica a ogni ritorno**, inutile a mappa già accesa.
5. **Conti rifatti per tutti i giorni** all'arrivo di ogni strada.
6. **Più di cento segnaposti insieme su un telefono**: ognuno costa a ogni fotogramma.

La memoria non era un problema: la cartina era già una sola e restava accesa.

## Che cosa è cambiato

- **Si prepara a riposo** (`preparaMappa` in `main.ts`, `mpPrepara` in `mappa-cartina.js`): dopo che l'app ha messo da parte i suoi pezzi, e quando nessuno tocca o scorre. Non col risparmio dati, con una rete 2G o con meno di 4 GB di memoria dichiarati.
- **Un disegno solo** al ritorno, con l'inquadratura già giusta.
- **Misure ricordate** (finestra e cartina), aggiornate quando cambiano.
- **Guai del giorno**: si ricontano solo per il giorno che si guarda.
- **Gruppi più larghi sul telefono** quando si vedrebbero più di 70 segnaposti. Nessun posto si perde.
- Col telefono di lato la ricerca copriva 4 punti del bottone della vista: spostato.

## Prima e dopo

### Apertura, 150 luoghi

| Rete e attesa sulla Home | Segnaposti | Mappa completa |
|---|---|---|
| Vera, prima volta, 0,5 s | 403 / 432 → **100 / 105** | 1.510 / 1.640 → **1.184 / 1.240** |
| Vera, prima volta, 5 s | 427 / 581 → **86 / 90** | 1.433 / 1.559 → **147 / 151** |
| Vera, già usata, 0,5 s | 410 / 412 → **82 / 95** | 696 / 715 → **146 / 161** |
| Vera, già usata, 5 s | 401 / 402 → **88 / 90** | 665 / 676 → **149 / 151** |
| Lenta (1,6 Mbit/s), prima volta, 0,5 s | 6.875 → 6.848 | 11.171 → 11.141 |
| Lenta, prima volta, 5 s | 707 → **92** | 4.893 → **3.365** |

Cinque aperture per riga; due con la rete lenta.

### Gesti: tempo di elaborazione

| Luoghi | Tornare sulla mappa, tutto visibile | Cambio di giorno | Tocco un segnaposto | Apro una scheda |
|---|---|---|---|---|
| 30 | 67 → **46** | 24 → **17** | 22 → **18** | 18 → **14** |
| 150 | 89 → **59** | 34 → **23** | 25 → **21** | 20 → **16** |
| 1.000 | 492 → **110** | 37 → **25** | 27 → **22** | 25 → **19** |
| 5.000 | 4.622 → **237** | 56 → **35** | 43 → **35** | 36 → **26** |

Mediane. Fino al fotogramma successivo il cambio di giorno passa da 53 a 47 (150 luoghi) e da 77 a 64 (5.000).

### Movimento

| Caso | Fotogrammi persi | Blocchi oltre 50 ms |
|---|---|---|
| Telefono, 150 luoghi, trascino e zoom | 1 → **0** | 0 → 0 |
| Telefono, 1.000 luoghi, zoom | 59 su 565 → **22 su 588** | 7 → **0** |
| Telefono, 1.000 luoghi, trascino | 10 su 502 → **4 su 500** | 0 → 0 |
| Computer, 1.000 luoghi, trascino | 27 su 210 → **17 su 213** | 1 → **0** |

Memoria dopo 5, 25 e 45 aperture: 12,9, 13,4 e 13,6 MB (prima 12,2, 12,8 e 13,1). Elementi e ascolti non crescono.

## Che cosa costa

- La prima visita scarica circa 320 KB in più anche a chi non apre la mappa (1.121 → 1.438 KB nei primi 6 secondi).
- La Home tiene circa 6 MB in più di memoria JavaScript, senza contare quella grafica, non misurata.
- Un blocco di circa 105 ms sulla Home, una volta, a riposo.
- OpenFreeMap riceve una richiesta all'avvio dell'app, non solo aprendo la mappa.

## Provato e scartato

- Isolare i segnaposti con `contain` e saltare quelli uguali: nessun guadagno misurabile.
- Preparare la mappa subito: con la rete lenta scaricava due volte gli stessi pezzi, e i segnaposti peggioravano da 707 a 2.345 ms.

## Che cosa resta

- **Rete lenta e tocco immediato**: 11 secondi, come prima. È tempo di scaricamento.
- **Trascinando mille luoghi sul computer** si perde ancora circa un fotogramma su dodici.
- **Telefoni veri**: da provare, compresa la batteria.

## Prove

`kippu.spec.ts`: «la mappa si prepara da sola…» sostituisce «la mappa si avvia solo quando serve»; nuove «chi risparmia dati non scarica la mappa…» e «con mille posti il telefono mostra gruppi più larghi…». `grafica.spec.ts` ora aspetta la mappa: prima guardava spesso «Apro la mappa…».

Giro intero: unità 76 su 76, browser 609 su 611. Le due che mancano sono intermittenti e c'erano già: Q13 (`versioni.vero.spec.ts`) e «cambiando vista tante volte gli elementi tolti…» (`mappa2.spec.ts`), che ripetuta sei volte fallisce 4 volte su 093e6b7 e 1 su questa versione. La causa di Q13 è stata trovata dopo: è la prova, non l'app (`registro.md`, R13). Quella dell'altra non ancora.
