// Il "postino" dell'app: gira anche ad app chiusa, riceve le notifiche da Firebase e le mostra.
// È anche l'"archivista": tiene una copia di quello che arriva dal server, e senza rete dà la copia.
// Sta in public/ perché il browser lo vuole a un indirizzo fisso: /sw.js

const APP = "kippu-app";     // i pezzi dell'app: la pagina, il codice, i caratteri
const DATI = "kippu-dati";   // le risposte del server (viaggi, prenotazioni, documenti): firebase.ts la svuota all'uscita
const ASPETTA = 4000;        // con rete lenta, dopo 4 secondi dà la copia (se c'è) invece di far aspettare

// Appena installato: salva la pagina e il codice che usa, così la prossima apertura funziona già senza rete
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const pagina = await fetch("/").then((r) => r.text());
    const pezzi = [...pagina.matchAll(/\/assets\/[^"']+/g)].map((m) => m[0]);
    await (await caches.open(APP)).addAll(["/", ...pezzi]);
    self.skipWaiting();   // il postino nuovo prende subito il posto del vecchio
  })());
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;   // salvare, eliminare: sempre al server
  const url = new URL(req.url);

  if (req.mode === "navigate") e.respondWith(primaLaRete(req, APP, "/"));   // ogni pagina dell'app è la stessa index.html
  else if (url.origin === location.origin && url.pathname.startsWith("/api/")) e.respondWith(primaLaRete(req, DATI));
  // shortcut: i pezzi delle versioni vecchie restano nell'archivio; se diventa pesante, svuotare APP quando cambia la pagina
  else if (url.origin === location.origin && url.pathname.startsWith("/assets/")) e.respondWith(primaLaCopia(req));
  else if (url.href.startsWith("https://www.gstatic.com/flights/airline_logos/")) e.respondWith(logo(e));
});

// I pezzi in /assets/ (codice, immagini, caratteri) hanno un nome nuovo a ogni versione: se c'è la copia, vale quella
async function primaLaCopia(req) {
  const copia = await caches.match(req, { ignoreVary: true });   // certi server aggiungono "Vary: Origin": il pezzo è lo stesso
  if (copia) return copia;
  const res = await fetch(req);
  if (res.ok) (await caches.open(APP)).put(req, res.clone());
  return res;
}

// Il logo di una compagnia: la copia subito, e intanto se ne prende una fresca.
// Da un altro sito non si vede se la risposta è buona: se una volta era rotta, si aggiusta al giro dopo
async function logo(e) {
  const cassetto = await caches.open(APP), copia = await cassetto.match(e.request);
  const fresca = fetch(e.request).then(async (res) => { await cassetto.put(e.request, res.clone()); return res; });
  if (!copia) return fresca;
  e.waitUntil(fresca.catch(() => {}));
  return copia;
}

// Prima chiede al server e salva la risposta con l'ora ("x-salvato"); senza rete, se ci mette troppo o se si rompe, dà la copia.
// `chiave`: dove salvarla (le pagine finiscono tutte sotto "/")
async function primaLaRete(req, archivio, chiave = req) {
  const cassetto = await caches.open(archivio);
  const dalServer = fetch(req).then(async (res) => {
    if (res.ok) {
      const intestazioni = new Headers(res.headers);
      intestazioni.set("x-salvato", String(Date.now()));
      await cassetto.put(chiave, new Response(await res.clone().blob(), { status: res.status, headers: intestazioni }));
    }
    return res;
  });
  const copia = await cassetto.match(chiave, { ignoreVary: true });   // il pass del login cambia ogni ora: la copia vale lo stesso
  if (!copia) return dalServer;   // niente copia: si aspetta il server (e senza rete, errore come prima)
  const lento = new Promise((ok) => setTimeout(() => ok(copia), ASPETTA));
  // il server che risponde con un errore suo (500, 503…) vale come niente rete: meglio la copia
  return Promise.race([dalServer.then((res) => (res.status >= 500 ? copia : res), () => copia), lento]);
}

self.addEventListener("push", (e) => {
  const { notification = {}, data = {} } = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(notification.title ?? "Kippu", {
    body: notification.body,
    icon: "/icona-512.png",
    data,
  }));
});

// Tocchi la notifica: si apre l'app, alla pagina indicata (es. /trips/7/spese) o alla home
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(self.clients.openWindow(e.notification.data?.link ?? "/"));
});
