# Pagina Account: design breve

> 2026-12-07 · da approvare

## Perché
Due motivi, tutti e due tuoi:
1. **Farsi riconoscere:** quando i viaggi saranno condivisi, gli amici devono vedere chi sei (nome e foto).
2. **Sentire l'app tua:** colore e sfondo scelti da te.

## Cosa c'è (obiettivi)
- **Profilo:** foto di Google (non caricabile: nessuno spazio extra), email, **nome**, **cognome**, **Parto da** (città/aeroporto di casa, es. "Milano · MXP").
  Al primo accesso nome e cognome partono da quelli di Google.
- **Aspetto:**
  - **Colore d'accento** tra 6 provati: rosso Kippu (attuale), indaco, muschio, glicine, cachi, ciliegio (colori tradizionali giapponesi; scelti dall'anteprima del 2026-12-07). Ognuno ha due toni, come oggi `--rosso` / `--rosso-testo`, così le scritte restano leggibili.
  - **Tema** chiaro / scuro / come il telefono.
  - **Sfondo della Home** tra: nessuno, puntini, righe da biglietto, onde, griglia da mappa. Disegnati in CSS, niente immagini.
- **Cose carine:** "Ciao Federico" in cima alla Home; nella pagina Account "4 viaggi · 23 giorni in giro".
- **Navigazione:** nella Home, in alto a destra, la tua foto → apre `/account`. "Esci" si sposta nella pagina Account.

## Cosa non c'è (non obiettivi)
- Caricare una foto propria.
- Colori liberi (strada C scartata: testi illeggibili).
- Sfondi dentro le pagine del viaggio: restano pulite come chiede `design-pagina-viaggio.md`.
- "Ognuno vede solo i suoi viaggi": è un lavoro a parte, insieme ai viaggi condivisi.

## Strade considerate
| Strada | Pro | Contro | Scelta |
|---|---|---|---|
| **1. Tutto sul server** (tabella `utenti`) | stesso aspetto su telefono e Mac; il nome serve ai viaggi condivisi | un po' più di lavoro | ✅ scelta da te |
| 2. Profilo sul server, aspetto nel browser | meno lavoro | ogni dispositivo da configurare da capo | ✗ |

## Come si costruisce
**Server**
- Tabella `utenti`: `uid` (Google, chiave), `email`, `nome`, `cognome`, `parto_da`, `accento`, `tema`, `sfondo`; `CHECK` sui valori ammessi.
- `login.ts` mette in `req.utente` uid, email, nome e foto presi dal pass di Google.
- `GET /api/me`: il tuo profilo; se non esiste lo crea dai dati Google.
- `PUT /api/me`: salva le modifiche, con il controllo dei valori.

**Client**
- `pages/AccountPage.tsx` su `/account`: foto, campi del profilo, scelta di accento, tema e sfondo con anteprima immediata, "Esci".
- L'aspetto si applica cambiando le variabili CSS su `<html>` (`data-accento`, `data-tema`): tutti i colori sono già variabili in `index.css`, quindi le pagine non cambiano.
- Il numero di viaggi e di giorni è calcolato dai viaggi già caricati: viaggi finiti, e somma dei loro giorni.

## Decisioni mie (dimmi se non vanno)
1. **Tema scuro.** Era nella strada A, quindi anche nella B. È il pezzo più rischioso: `--nero` oggi è sia il colore del testo sia il fondo dei "biglietti" neri. Nel tema scuro li inverto e controllo pagina per pagina. Se vuoi meno rischio, lo tolgo e lo facciamo dopo.
2. **Una copia dell'aspetto anche nel browser** (`localStorage`), solo per applicarlo subito all'apertura, senza un lampo del colore rosso. La versione valida resta quella sul server.
3. **I numeri "viaggi · giorni"** oggi contano tutti i viaggi dell'app, perché ogni utente ammesso li vede tutti. Diventeranno solo tuoi con i viaggi condivisi.
