# Kippu · Mappa e programma del giorno

Aggiornamento del 29 dicembre 2026 a partire da Kippu-Testi.zip. Le modifiche interessano solo il client. Il server e il database rimangono invariati.

## Come provarlo
1. Apri Mappa, tocca una città e scegli una data. I numeri delle tappe corrispondono a quelli sulla cartina. Le righe più sottili descrivono gli spostamenti. Il nome del pasto dipende dall'orario.
2. Fai scorrere le tappe anche con il pannello a metà. Tocca una riga per aprirla. Per espandere o ridurre la lista, usa la barra in alto o il comando accanto.
3. Per cambiare giorno, tocca la data o scorri in orizzontale sul titolo. Un movimento obliquo nell'elenco non deve cambiare giorno.
4. Su un telefono fisico, verifica anche il comportamento con il testo ingrandito e durante uno scorrimento veloce.

## Controlli locali
Build, ESLint e 87 test del client superati. In più, 87 casi browser distinti superati tra le varie esecuzioni, inclusi i 5 nuovi in client/e2e/mappa-giorno.spec.ts. Le verifiche usano Chromium con touch emulato e dati di prova. Restano da verificare i dispositivi fisici e l'ambiente di produzione. Le altre relazioni di qualità nell'archivio documentano revisioni precedenti.

## File aggiornati nel client
- viaggi/client/src/kippu/mappa-cartina.js
- viaggi/client/src/kippu/mappa-comandi.js
- viaggi/client/src/kippu/mappa-pannello.js
- viaggi/client/src/kippu/mappa-pezzi.js
- viaggi/client/src/kippu/mappa-viste.js
- viaggi/client/src/kippu/mappa.css
- viaggi/client/e2e/mappa-giorno.spec.ts
