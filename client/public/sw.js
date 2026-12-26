// Il "postino" dell'app: gira anche ad app chiusa, riceve le notifiche da Firebase e le mostra.
// È anche l'"archivista": tiene una copia di quello che arriva dal server, e senza rete dà la copia.
// Sta in public/ perché il browser lo vuole a un indirizzo fisso: /sw.js

const APP = "kippu-app";     // i pezzi dell'app: la pagina, il codice, i caratteri. Ci scrive solo questo file
const DATI = "kippu-dati";   // i dati dei viaggi, una scatola per persona: kippu-dati-<uid> (src/lib/copie.ts)
const ASPETTA = 4000;        // con rete lenta, dopo 4 secondi dà la copia (se c'è) invece di far aspettare
const ASPETTA_PAGINA = 1000;   // la pagina dell'app invece è sempre la stessa: se tarda si apre quella in copia, e la versione nuova si prepara per la volta dopo
// Solo quello che serve per riaprire l'app: niente inviti, niente errori, niente file che non hai scelto (quelli li salva copie.ts)
const DA_TENERE = /^\/api\/(me|trips|trips\/\d+\/(tutto|copertina|checklist))$/, FILE = /^\/api\/allegati\/\d+$/;

// Un postino nuovo si installa solo se la sua versione è arrivata intera; se no ci si riprova, e intanto resta quello di prima.
// Poi aspetta che le schede aperte si chiudano, o che main.ts gli dica "subito" (quando non c'è niente di scritto a metà)
self.addEventListener("install", (e) => e.waitUntil(fetch("/", { cache: "no-cache" }).then((r) => preparaApp(r)).then((esito) => { if (esito !== "pronta") throw new Error(`Versione incompleta: ${esito}`); })));
self.addEventListener("message", (e) => {
  if (e.data === "subito") self.skipWaiting();
  if (e.data === "travasate") e.waitUntil(caches.delete(DATI));   // la scatola di una volta, senza nome: l'app l'ha già divisa (src/lib/copie.ts)
  if (e.data?.app) e.waitUntil(rispondiApp(e.data).then((r) => e.ports[0]?.postMessage(r)));
});
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;   // salvare, eliminare: sempre al server
  const url = new URL(req.url), chi = req.headers.get("x-utente");

  if (req.mode === "navigate") e.respondWith(apriPagina(e));   // ogni pagina dell'app è la stessa index.html
  else if (url.origin === location.origin && chi && (DA_TENERE.test(url.pathname) || FILE.test(url.pathname))) e.respondWith(primaLaRete(e, `${DATI}-${chi}`, url.pathname, FILE.test(url.pathname)));
  else if (url.origin === location.origin && url.pathname.startsWith("/assets/")) e.respondWith(pezzo(e, url.pathname));
  else if (url.href.startsWith("https://www.gstatic.com/flights/airline_logos/")) e.respondWith(logo(e));
  else if (req.destination === "image" && ((url.origin === "https://upload.wikimedia.org" || url.origin === "https://thumb.wikimedia.org") && !/\/(1280|1920)px-/.test(url.pathname) || url.origin === location.origin && url.pathname.startsWith("/mappa/"))) e.respondWith(foto(e));
});

// ---- L'app senza rete: o la versione di prima intera, o quella nuova intera.
// La pagina in copia sotto "/" è quella che si apre, e porta scritto l'inventario dei suoi pezzi (strumenti/pezzi.ts). I pezzi hanno un nome nuovo a ogni versione,
// quindi stanno tutti nella stessa scatola senza coprirsi. La pagina si cambia per ultima, con una scrittura sola, quando i suoi pezzi sono stati riletti tutti:
// se ci si ferma prima, in qualunque punto, si apre ancora quella che c'era. Quella che c'era resta poi sotto PRIMA, per quando a "/" il telefono ha tolto qualcosa
const PRIMA = "/prima", COM_E = { ignoreVary: true };   // certi server aggiungono "Vary: Origin": il pezzo è lo stesso
const inventario = (pagina) => { try { return JSON.parse(pagina.match(/id="pezzi">([^<]+)</)[1]); } catch { return undefined; } };
const inFila = (fai) => (self.navigator.locks ? self.navigator.locks.request("kippu-app", fai) : fai());
const intero = async (c, u, peso) => (await (await c.match(u, COM_E))?.blob())?.size === peso;
const tutti = async (cose, si) => (await Promise.all(cose.map(si))).every(Boolean);
const ciSono = (c, elenco) => tutti(Object.entries(elenco), ([u, peso]) => intero(c, u, peso));
let arrivando;   // l'inventario dell'ultima pagina arrivata dalla rete, che può non essere ancora quella in copia

// Una risposta buona, ma di un altro (la pagina iniziale al posto di un pezzo che non c'è più) o tagliata, ha un altro peso
async function prendi(c, u, peso) {
  if (await intero(c, u, peso)) return "c'era";
  const r = await fetch(u, { cache: "no-cache" }).catch(() => undefined);
  if (!r?.ok || (await r.clone().blob().catch(() => undefined))?.size !== peso) return "rete";
  return (await c.put(u, r).then(() => intero(c, u, peso), () => false)) ? "preso" : "spazio";
}
// Dice com'è andata: "pronta", "rete" o "spazio". Con le ultime due la versione che si apriva prima si apre ancora
const preparaApp = (res, conMappa = false) => inFila(async () => {
  const pagina = await res.text(), pezzi = res.ok && pagina.includes('id="app"') && inventario(pagina);
  if (!pezzi) return "rete";   // la pagina di un Wi-Fi, un guasto, o una versione che non dice di che cosa è fatta
  arrivando = pezzi;
  const c = await caches.open(APP), vecchia = await c.match("/", COM_E), ci = (await c.keys()).map((r) => new URL(r.url).pathname);
  const avvio = Object.entries(pezzi.avvio), esiti = await Promise.all(avvio.map(([u, peso]) => prendi(c, u, peso)));
  const male = ["spazio", "rete"].find((x) => esiti.includes(x));
  if (male) {
    if (male === "spazio") for (const [i, [u]] of avvio.entries()) if (esiti[i] === "preso") await c.delete(u, COM_E);   // da soli non servono, e lo spazio può servire a una modifica
    return male;
  }
  // Un di più, prima di cambiare pagina: la mappa se si usava già o se la si chiede, e le foto che si usavano. Se non arrivano si va avanti lo stesso
  const senzaSigla = (u) => u.replace(/-[\w-]{8}(\.\w+)$/, "$1"), usati = new Set(ci.map(senzaSigla));
  for (const [u, peso] of [...Object.entries(pezzi.altri), ...Object.entries(pezzi.mappa)]) if (usati.has(senzaSigla(u)) || u.endsWith(".js") && u in pezzi.altri || conMappa && u in pezzi.mappa) await prendi(c, u, peso);
  if (vecchia && (await vecchia.clone().text()) === pagina) return "pronta";
  if (vecchia && await siApre(c, vecchia.clone())) await c.put(PRIMA, vecchia).catch(() => {});
  return c.put("/", new Response(pagina, { headers: res.headers })).then(() => "pronta", () => "spazio");
});
// La pagina di una versione di dicembre 2026 o di prima non ha l'inventario: si guarda almeno quello che nomina
async function siApre(c, res) {
  const pagina = await res.text(), pezzi = inventario(pagina);
  return pezzi ? ciSono(c, pezzi.avvio) : tutti(pagina.match(/\/assets\/[^"']+/g) ?? [], async (u) => (await c.match(u, COM_E))?.ok);
}
async function paginaInCopia() {
  const c = await caches.open(APP);
  for (const k of ["/", PRIMA]) {
    const r = await c.match(k, COM_E);
    if (r && await siApre(c, r.clone())) return r;
  }
}

const NON_PRONTA = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Kippu</title>
<style>:root{color-scheme:light dark}body{font:1.05rem/1.5 system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1.25rem}a{display:inline-block;padding:.8rem 0}</style>
<h1>Kippu non è pronto senza rete</h1><p>Su questo dispositivo manca una parte dell'app. I biglietti già scaricati e le modifiche non inviate non sono stati toccati.</p><p>Riapri Kippu quando torna la rete.</p><a href="">Riprova</a></html>`;
// Prima il sito; senza rete, se ci mette troppo o se si rompe, la copia che si apre davvero
async function apriPagina(e) {
  const dalServer = fetch(e.request).then((res) => {
    if (res.ok) e.waitUntil(preparaApp(res.clone()).catch(() => {}));
    return res;
  });
  e.waitUntil(dalServer.catch(() => {}));
  const res = await Promise.race([dalServer.then((r) => (r.status >= 500 ? undefined : r), () => undefined), new Promise((ok) => setTimeout(ok, ASPETTA_PAGINA))]);
  return res ?? (await paginaInCopia().catch(() => undefined)) ?? dalServer.catch(() => new Response(NON_PRONTA, { status: 503, headers: { "content-type": "text/html; charset=utf-8" } }));
}

// Un pezzo dell'app: se c'è la copia vale quella, il nome cambia a ogni versione. Quello che arriva si tiene solo se pesa quanto dice l'inventario
async function pezzo(e, u) {
  const c = await caches.open(APP), copia = await c.match(u, COM_E);
  if (copia?.ok && !(copia.headers.get("content-type") ?? "").startsWith("text/html")) return copia;
  const res = await fetch(e.request);
  if (res.ok) e.waitUntil(tieniPezzo(c, u, res.clone()).catch(() => {}));   // niente spazio: il pezzo serve lo stesso
  return res;
}
const inventari = async (c) => [arrivando, ...await Promise.all(["/", PRIMA].map(async (k) => inventario((await (await c.match(k, COM_E))?.text()) ?? "")))].filter(Boolean);
async function tieniPezzo(c, u, res) {
  const peso = (await inventari(c)).map((i) => ({ ...i.avvio, ...i.mappa, ...i.altri })[u]).find(Boolean);
  if (peso && (await res.clone().blob()).size === peso) await c.put(u, res);
}

// Quello che la pagina chiede con pronto.ts. La risposta è sempre riletta dalle copie, con le stesse regole con cui si apre senza rete
async function rispondiApp({ app, usati = [] }) {
  let esito;
  if (app === "prepara") esito = await fetch("/", { cache: "no-cache" }).then((r) => preparaApp(r, true)).catch(() => "rete");
  const c = await caches.open(APP);
  if (app === "riordina") {
    for (const u of usati) if (!(await c.match(u, COM_E))) await fetch(u).then((r) => r.ok && tieniPezzo(c, u, r)).catch(() => {});
    await butta(c, usati);
  }
  const pagina = await paginaInCopia(), pezzi = pagina && inventario(await pagina.text());
  return { esito, avvio: !!pagina, mappa: !!pezzi && await ciSono(c, pezzi.mappa) };
}
// Via i pezzi che non servono più a nessuno: restano quelli delle due pagine in copia e quelli della pagina che lo chiede. Con un'altra scheda aperta non si butta niente: può essere più vecchia
const butta = (c, usati) => inFila(async () => {
  const pagine = await inventari(c);
  if (!pagine.length || (await self.clients.matchAll({ type: "window", includeUncontrolled: true })).length > 1) return;
  const servono = new Set([...usati, ...pagine.flatMap((i) => Object.values(i).flatMap(Object.keys))]);
  for (const r of await c.keys()) { const u = new URL(r.url).pathname; if (u.startsWith("/assets/") && !servono.has(u)) await c.delete(r); }
});

// Il logo di una compagnia: la copia subito, e intanto se ne prende una fresca.
// Da un altro sito non si vede se la risposta è buona: se una volta era rotta, si aggiusta al giro dopo
async function logo(e) {
  const cassetto = await caches.open(APP), copia = await cassetto.match(e.request);
  const fresca = fetch(e.request).then(async (res) => { await cassetto.put(e.request, res.clone()).catch(() => {}); return res; });
  if (!copia) return fresca;
  e.waitUntil(fresca.catch(() => {}));
  return copia;
}

// Le foto dei luoghi: una volta viste restano, anche senza rete. Le ultime 500, non quelle a tutto schermo (sono pesanti): poche decine di MB; si svuota quando si esce (main.ts)
const FOTO = "kippu-foto", MASSIME_FOTO = 500;
async function foto(e) {
  const c = await caches.open(FOTO), copia = await c.match(e.request.url);
  if (copia) return copia;
  // "cors": così si vede se è arrivata bene, e lo spazio contato è quello vero
  const res = await fetch(e.request.url, { mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" }).catch(() => undefined);
  if (!res) return fetch(e.request);
  if (res.ok) {
    const da = res.clone();
    e.waitUntil(c.put(e.request.url, da).then(async () => { const k = await c.keys(); if (k.length > MASSIME_FOTO) await Promise.all(k.slice(0, k.length - MASSIME_FOTO * 0.9).map((r) => c.delete(r))); }).catch(() => {}));
  }
  return res;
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
// `chiave`: dove salvarla. `soloLeggi`: la copia si usa ma non si scrive qui.
// Mettere da parte è un di più: se non riesce (spazio finito) la risposta fresca vale lo stesso
async function primaLaRete(e, archivio, chiave, soloLeggi = false) {
  const prima = generazione(await segni(archivio).catch(() => undefined), chiave), tentativo = e.request.headers.get("x-richiesta");
  const dalServer = fetch(e.request, { cache: "no-store" }).then((res) => {   // come in src/lib/api.ts: mai la memoria del browser
    // Le risposte di Kippu sono firmate (server/src/crea.ts). Una pagina, un testo o un JSON di qualcun altro (l'hosting che si aggiorna, il Wi-Fi di un albergo) valgono come un guasto
    const di = res.headers.get("x-kippu");
    if (!di) return new Response(null, { status: 503 });
    // La risposta vale lo stesso, ma se la copia non si è scritta (telefono pieno) la persona deve saperlo prima di restare senza rete
    if (res.ok && !soloLeggi) e.waitUntil(metti(archivio, chiave, res.clone(), prima).then((si) => si, () => false).then((salvata) => avvisa({ copia: chiave, salvata, tentativo })));
    // Non è più tuo, o non c'è più: la copia di prima non deve restare, neanche se è già stata mostrata perché il server ci metteva troppo
    if (di === "fuori" && IN_VIAGGIO.test(chiave)) e.waitUntil(togliViaggio(archivio, chiave.match(IN_VIAGGIO)[1]));
    else if ([403, 404, 410].includes(res.status)) e.waitUntil(inOrdine("shared", async () => (await caches.has(archivio)) && (await caches.open(archivio)).delete(chiave, { ignoreVary: true })));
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
  const intestazioni = new Headers(res.headers);
  intestazioni.set("x-salvato", String(Date.now()));
  const copia = new Response(await res.blob(), { headers: intestazioni });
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
