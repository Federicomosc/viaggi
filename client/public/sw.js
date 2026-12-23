// Il "postino" dell'app: gira anche ad app chiusa, riceve le notifiche da Firebase e le mostra.
// È anche l'"archivista": tiene una copia di quello che arriva dal server, e senza rete dà la copia.
// Sta in public/ perché il browser lo vuole a un indirizzo fisso: /sw.js

const APP = "kippu-app";     // i pezzi dell'app: la pagina, il codice, i caratteri. I vecchi li butta main.ts, che sa quali servono
const DATI = "kippu-dati";   // i dati dei viaggi, una scatola per persona: kippu-dati-<uid> (src/lib/copie.ts)
const ASPETTA = 4000;        // con rete lenta, dopo 4 secondi dà la copia (se c'è) invece di far aspettare
// Solo quello che serve per riaprire l'app: niente inviti, niente errori, niente file che non hai scelto (quelli li salva copie.ts)
const DA_TENERE = /^\/api\/(me|trips|trips\/\d+\/(tutto|copertina|checklist))$/, FILE = /^\/api\/allegati\/\d+$/;

// Appena installato: salva la pagina e il codice che usa, così la prossima apertura funziona già senza rete.
// Un postino nuovo aspetta che le schede aperte si chiudano, o che main.ts gli dica "subito" (quando non c'è niente di scritto a metà)
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const pagina = await fetch("/").then((r) => r.text());
    const pezzi = [...pagina.matchAll(/\/assets\/[^"']+/g)].map((m) => m[0]);
    const scatola = await caches.open(APP);
    // È un aggiornamento: la prima apertura potrebbe essere senza rete, quindi servono già anche il resto del codice
    // e la versione nuova di quello che si usava (mappa, foto). Se manca un pezzo non si installa, e si riprova dopo
    if (self.registration.active) {
      const elenco = await fetch("/pezzi.json").then((r) => r.json()), ci = (await scatola.keys()).map((r) => new URL(r.url).pathname);
      const senzaSigla = (u) => u.replace(/-[\w-]{8}(\.\w+)$/, "$1"), usati = new Set(ci.map(senzaSigla));
      pezzi.push(...elenco.filter((u) => !ci.includes(u) && !pezzi.includes(u) && (usati.has(senzaSigla(u)) || (/\.(js|css)$/.test(u) && !u.includes("maplibre")))));
    }
    await scatola.addAll(["/", ...pezzi]);
  })());
});
self.addEventListener("message", (e) => {
  if (e.data === "subito") self.skipWaiting();
  if (e.data === "travasate") e.waitUntil(caches.delete(DATI));   // la scatola di una volta, senza nome: l'app l'ha già divisa (src/lib/copie.ts)
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;   // salvare, eliminare: sempre al server
  const url = new URL(req.url), chi = req.headers.get("x-utente");

  if (req.mode === "navigate") e.respondWith(primaLaRete(e, APP, "/"));   // ogni pagina dell'app è la stessa index.html
  else if (url.origin === location.origin && chi && (DA_TENERE.test(url.pathname) || FILE.test(url.pathname))) e.respondWith(primaLaRete(e, `${DATI}-${chi}`, url.pathname, FILE.test(url.pathname)));
  else if (url.origin === location.origin && url.pathname.startsWith("/assets/")) e.respondWith(primaLaCopia(req));
  else if (url.href.startsWith("https://www.gstatic.com/flights/airline_logos/")) e.respondWith(logo(e));
});

// I pezzi in /assets/ (codice, immagini, caratteri) hanno un nome nuovo a ogni versione: se c'è la copia, vale quella
async function primaLaCopia(req) {
  // Chi chiede un pezzo che non c'è più riceve la pagina iniziale con «200»: non è un pezzo, e non si tiene (come in src/lib/pronto.ts)
  const buono = (r) => r?.ok && !(r.headers.get("content-type") ?? "").startsWith("text/html");
  const copia = await caches.match(req, { ignoreVary: true });   // certi server aggiungono "Vary: Origin": il pezzo è lo stesso
  if (buono(copia)) return copia;
  const res = await fetch(req);
  if (buono(res)) (await caches.open(APP)).put(req, res.clone()).catch(() => {});   // niente spazio: il pezzo serve lo stesso
  return res;
}

// Il logo di una compagnia: la copia subito, e intanto se ne prende una fresca.
// Da un altro sito non si vede se la risposta è buona: se una volta era rotta, si aggiusta al giro dopo
async function logo(e) {
  const cassetto = await caches.open(APP), copia = await cassetto.match(e.request);
  const fresca = fetch(e.request).then(async (res) => { await cassetto.put(e.request, res.clone()).catch(() => {}); return res; });
  if (!copia) return fresca;
  e.waitUntil(fresca.catch(() => {}));
  return copia;
}

// ---- Chi può scrivere nella scatola di una persona: le stesse regole di src/lib/copie.ts, con gli stessi nomi. Se cambi qui, cambia anche là
const SEGNI = "/segni", IN_VIAGGIO = /^\/api\/trips\/(\d+)\//;
const inOrdine = (come, fai) => (self.navigator.locks ? self.navigator.locks.request("kippu-copie", { mode: come }, fai) : fai());
const segni = async (archivio) => (await caches.match(SEGNI, { cacheName: archivio }))?.json();
// Quello che non deve cambiare fra la domanda e la scrittura: la sessione, e per un viaggio (o per l'elenco) che non ne sia uscito nessuno
const generazione = (s, chiave) => (s ? `${s.sessione}|${chiave === "/api/trips" ? s.ultimo : s.via[chiave.match(IN_VIAGGIO)?.[1]] ?? ""}` : "");
// Kippu dice che un viaggio non c'è più: via tutto il suo, e l'elenco resta con gli altri. Le code e le preferenze le toglie l'app, avvisata qui sotto
async function togliViaggio(archivio, id) {
  await inOrdine("exclusive", async () => {
    if (!(await caches.has(archivio))) return;
    const c = await caches.open(archivio), s = (await segni(archivio)) ?? { sessione: crypto.randomUUID(), ultimo: "", via: {} }, u = `/api/trips/${id}`;
    const scrivi = () => c.put(SEGNI, new Response(JSON.stringify(s))).catch(() => {});
    s.via[id] = s.ultimo = crypto.randomUUID();
    await scrivi();
    const suoi = (await (await c.match(`${u}/tutto`, { ignoreVary: true }))?.json().catch(() => null))?.allegati ?? [];
    for (const k of [`${u}/tutto`, `${u}/copertina`, `${u}/checklist`, ...suoi.map((a) => `/api/allegati/${a.id}`)]) await c.delete(k, { ignoreVary: true });
    await scrivi();   // se prima non c'era spazio, adesso sì
    const elenco = await c.match("/api/trips", { ignoreVary: true }), righe = await elenco?.clone().json().catch(() => null);
    if (elenco && Array.isArray(righe)) await c.put("/api/trips", new Response(JSON.stringify(righe.filter((r) => String(r.id) !== id)), { headers: elenco.headers })).catch(() => c.delete("/api/trips", { ignoreVary: true }));
  });
  await avvisa({ fuori: id, chi: archivio.slice(DATI.length + 1) });
}

// Prima chiede al server e salva la risposta con l'ora ("x-salvato"); senza rete, se ci mette troppo o se si rompe, dà la copia.
// `chiave`: dove salvarla (le pagine finiscono tutte sotto "/"). `soloLeggi`: la copia si usa ma non si scrive qui.
// Mettere da parte è un di più: se non riesce (spazio finito) la risposta fresca vale lo stesso
async function primaLaRete(e, archivio, chiave, soloLeggi = false) {
  const dati = archivio !== APP, prima = dati ? generazione(await segni(archivio).catch(() => undefined), chiave) : "", tentativo = e.request.headers.get("x-richiesta");
  const dalServer = fetch(e.request, dati ? { cache: "no-store" } : undefined).then((res) => {   // come in src/lib/api.ts: mai la memoria del browser
    // Le risposte di Kippu sono firmate (server/src/crea.ts). Una pagina, un testo o un JSON di qualcun altro (l'hosting che si aggiorna, il Wi-Fi di un albergo) valgono come un guasto
    const di = res.headers.get("x-kippu");
    if (dati && !di) return new Response(null, { status: 503 });
    // La risposta vale lo stesso, ma se la copia non si è scritta (telefono pieno) la persona deve saperlo prima di restare senza rete
    if (res.ok && !soloLeggi) e.waitUntil(metti(archivio, chiave, res.clone(), prima).then((si) => si, () => false).then((salvata) => dati && avvisa({ copia: chiave, salvata, tentativo })));
    // Non è più tuo, o non c'è più: la copia di prima non deve restare, neanche se è già stata mostrata perché il server ci metteva troppo
    if (dati && di === "fuori" && IN_VIAGGIO.test(chiave)) e.waitUntil(togliViaggio(archivio, chiave.match(IN_VIAGGIO)[1]));
    else if (dati && [403, 404, 410].includes(res.status)) e.waitUntil(inOrdine("shared", async () => (await caches.has(archivio)) && (await caches.open(archivio)).delete(chiave, { ignoreVary: true })));
    return res;
  });
  e.waitUntil(dalServer.catch(() => {}));   // se vince la copia, la risposta in ritardo serve ancora: aggiorna la copia, o dice che il viaggio non è più tuo
  const copia = await caches.match(chiave, { cacheName: archivio, ignoreVary: true }).catch(() => undefined);
  if (!copia) return dalServer;   // niente copia: si aspetta il server (e senza rete, errore come prima)
  const lento = new Promise((ok) => setTimeout(() => ok(copia), ASPETTA));
  // il server che risponde con un errore suo (500, 503…) vale come niente rete: meglio la copia
  return Promise.race([dalServer.then((res) => (res.status >= 500 ? copia : res), () => copia), lento]);
}
async function avvisa(cosa) {
  for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(cosa);
}
// true = scritta. undefined = non si doveva più: la persona è uscita, o ha lasciato il viaggio, mentre si aspettava la risposta
async function metti(archivio, chiave, res, prima) {
  const intestazioni = new Headers(res.headers);   // anche quelle di sicurezza della pagina
  intestazioni.set("x-salvato", String(Date.now()));
  const copia = new Response(await res.blob(), { headers: intestazioni });
  if (archivio === APP) return (await copia.clone().text()).includes('id="app"') ? void (await (await caches.open(APP)).put(chiave, copia)) : undefined;   // solo la pagina di Kippu, non quella di un Wi-Fi
  return inOrdine("shared", async () => {
    // La scatola di una persona la crea l'app quando entra, non il postino
    if (!(await caches.has(archivio)) || generazione(await segni(archivio), chiave) !== prima) return undefined;
    await (await caches.open(archivio)).put(chiave, copia);
    return true;
  });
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
