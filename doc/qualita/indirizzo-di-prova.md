# L'indirizzo di prova

Serve a provare Kippu sui telefoni veri senza toccare il sito. È una seconda Kippu, separata in tutto: un altro progetto Vercel, un altro database, un altro accesso. Alla fine si butta.

Scritto il 24 dicembre 2026 leggendo le guide di Vercel, Neon e Firebase. **Nessun passo è stato fatto**: i menu possono avere nomi un po' diversi. I comandi della parte 2 e della parte 8 sono stati provati su un database finto.

**Perché tutto separato.** Le prove comprendono «Elimina account» ed «Esci da tutti i dispositivi». Con lo stesso Firebase del sito colpirebbero il tuo account vero.

**Tre regole**

- Solo viaggi, nomi e PDF inventati.
- Se su `kippu-prova` compare un tuo viaggio vero, **fermati**: è collegata al database sbagliato.
- Password, chiavi e indirizzi del database non si mandano in chat e non si scrivono nei file del progetto.

## 1. Proteggi il sito, prima di tutto

Quando mandi un ramo su GitHub, Vercel ne costruisce da solo un'anteprima **anche nel progetto del sito**. Quell'anteprima potrebbe usare il database vero.

1. Vercel → il progetto del **sito** → Settings → Build and Deployment → **Ignored Build Step**
2. Scegli **Only build production** e salva

*Fermati se* non trovi questa voce: senza, non fare il passo 5.

## 2. Il database

1. Neon → **New Project**, nome `kippu-prova`, regione Londra (o la più vicina). Un progetto nuovo, **non un ramo** di quello del sito: un ramo copia anche i dati veri
2. Dalla cartella principale di Kippu copia le tabelle negli appunti:

```bash
sed 's/--.*$//' server/src/schema.sql | pbcopy
```

3. Neon → `kippu-prova` → **SQL Editor** → incolla → Run
4. **Connect** → copia l'indirizzo così com'è (quello con `-pooler`). Serve al passo 4

## 3. L'accesso e le notifiche

1. [Console di Firebase](https://console.firebase.google.com) → crea un progetto `kippu-prova`. Analytics non serve
2. **Authentication** → Sign-in method → attiva **Google** ed **Email/Password**
3. Nella pagina del progetto aggiungi un'app **Web**. Firebase mostra sei valori: ne servono cinque (`apiKey`, `authDomain`, `projectId`, `messagingSenderId`, `appId`)
4. Impostazioni del progetto → **Cloud Messaging** → Web Push certificates → **Generate Key Pair**. È il sesto valore
5. Impostazioni del progetto → **Service accounts** → **Generate New Private Key**. Scarica un file: è una chiave, trattala come una password

## 4. Il progetto su Vercel

1. Vercel → Add New → Project → lo stesso repository `viaggi` → nome `kippu-prova`
2. Se chiede il tipo di progetto, scegli **Services**
3. **Prima di premere Deploy** aggiungi queste variabili:

| Nome | Valore |
| --- | --- |
| `DATABASE_URL` | l'indirizzo del passo 2 |
| `FIREBASE_CHIAVE` | tutto il contenuto del file del passo 3.5 |
| `CRON_SECRET` | una parola lunga a caso: la crea `openssl rand -hex 32` |
| `VITE_FIREBASE_API_KEY` | `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `VITE_FIREBASE_VAPID_KEY` | la chiave del passo 3.4 |

   Le sei `VITE_` ci vogliono tutte: per una che manca, Kippu usa quella del sito. `GEMINI_API_KEY` si aggiunge solo quando vuoi provare la lettura vera, con la fatturazione già controllata ([collaudo, parte 2](collaudo-e-rilascio.md#2-pubblicare-in-questordine)). Non collegare il database del sito dalla scheda Storage

4. **Deploy**. Vercel parte da `main`, quindi pubblica **la versione di adesso del sito**. È voluto: serve per provare l'aggiornamento
5. Copia l'indirizzo che ti dà, e in Firebase aggiungilo in Authentication → Settings → **Authorized domains** (senza `https://`)
6. Cancella dal Mac il file della chiave

**Controlla**: apri l'indirizzo in una finestra privata. Deve comparire l'accesso di Kippu. Se compare quello di Vercel: progetto `kippu-prova` → Settings → Deployment Protection → spegni Vercel Authentication, **solo lì**.

**Fatti entrare.** Kippu è su invito, e in un database vuoto nessuno può invitarti. Crea un account sull'indirizzo di prova, poi in Neon → `kippu-prova` → SQL Editor:

```sql
UPDATE utenti SET ammesso = TRUE;
```

Ricarica e crea un viaggio inventato. La seconda persona entra dal link d'invito.

## 5. La versione nuova

Prima installa la vecchia sui telefoni, crea il viaggio e scarica due PDF inventati: è la prova 5 dell'iPhone, e dopo non si può più fare.

1. Manda il ramo su GitHub. Non cambia il sito, ma solo se hai fatto il passo 1:

```bash
git push -u origin quality/kippu-piano-maestro
```

2. Su GitHub, scheda **Actions**, partono i controlli con Node 24. Devono finire verdi
3. Vercel → `kippu-prova` → Settings → Environments → Production → **Branch Tracking** → scrivi `quality/kippu-piano-maestro` e salva
4. Deployments → **Create Deployment** → scrivi lo stesso nome → crea
5. Sul telefono apri Kippu con la rete, chiudila del tutto e riaprila: la seconda volta è la nuova

**Controlla**: Impostazioni → Il mio profilo → «Dove vanno i tuoi dati». Se c'è, è la versione nuova.

## 6. Le prove

Sono nella [parte 4 del collaudo](collaudo-e-rilascio.md#4-da-provare-sui-telefoni-veri). Se hai poco tempo, in quest'ordine:

1. iPhone 1, 2, 3 e 5: installare, preparare, riaprire in modalità aereo dopo un riavvio, aggiornare
2. Android 1, 2 e 3
3. due persone sulla stessa visita, una in modalità aereo
4. notifiche: iPhone 6 e Android 6
5. VoiceOver e TalkBack, sole e buio, calendario

Per i promemoria del mattino: metti un volo inventato per domani. Vercel li manda una volta al giorno, tra le 7 e le 8 di Greenwich.

Se fallisce una riga che riguarda la modalità aereo, non si pubblica.

## 7. Una persona nuova

Dalle il telefono e il link d'invito, e **non aiutarla**. Chiedile di: entrare, trovare a che ora parte il volo, aprire il biglietto, aggiungere una visita, spostarla a un altro giorno, segnare una spesa, dire chi deve soldi a chi. Scrivi dove si ferma e quanto ci mette.

## 8. La copia e il ripristino

Prova che una copia si possa davvero rimettere, con i dati inventati di `kippu-prova`.

1. In Neon → `kippu-prova` → Connect, spegni **Connection pooling** e copia l'indirizzo
2. Da `server/`, lancia questo, incolla l'indirizzo (non si vede) e premi Invio:

```bash
read -rs "U?Indirizzo di kippu-prova: " && DATABASE_URL="$U" npx tsx src/copia.ts; unset U
```

3. In Neon → Branches → New branch → **Schema only**, nome `ripristino`. Copia il suo indirizzo, sempre senza pooling
4. Metti al posto di `NOME.gz` il file detto dal passo 2, e incolla l'indirizzo di `ripristino`:

```bash
read -rs "U?Indirizzo di ripristino: " && DATABASE_URL="$U" npx tsx src/copia.ts copie/NOME.gz; unset U
```

Deve dire «Ripristinato.». Nell'SQL Editor, scegliendo il ramo `ripristino`, `SELECT count(*) FROM activities;` deve dare lo stesso numero di `kippu-prova`.

## 9. Quando hai finito

Scrivi gli esiti e mandameli: li metto nel registro e correggo quello che non va. Per rifare una prova dopo una correzione basta un altro push del ramo.

Alla fine togli Kippu di prova dai telefoni ed elimina i tre progetti `kippu-prova`: Vercel, Neon, Firebase. **Leggi il nome prima di confermare**: quelli del sito stanno negli stessi elenchi.
