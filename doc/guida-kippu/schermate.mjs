// Rifà le schermate della guida col viaggio finto: `node schermate.mjs [cartella]`, da questa cartella. Non tocca né il server né il database.
import { chromium } from "../../client/node_modules/@playwright/test/index.mjs";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { carta, partita, viaggi } from "./viaggio-finto.mjs";

const dove = resolve(process.argv[2] ?? "schermate"), solo = process.argv[3], porta = solo ? 5195 + (solo.charCodeAt(0) % 5) : 5195, client = new URL("../../client/", import.meta.url).pathname;
mkdirSync(dove, { recursive: true });
const accendi = (p, uid) => spawn("node", ["node_modules/vite/bin/vite.js", "--config", "e2e/vite.config.ts", "--port", p, "--strictPort", "--bypass-lock"], { cwd: client, stdio: "ignore", env: { ...process.env, VITE_LOGIN_LOCALE: uid, VITE_FIREBASE_API_KEY: "finta", VITE_FIREBASE_PROJECT_ID: "finto", VITE_FIREBASE_APP_ID: "finta" } });
const server = accendi(porta, "io"), testi = {};
const browser = await chromium.launch({ channel: "chrome", args: ["--use-angle=metal", "--enable-gpu"] });

// I documenti inventati sono file veri: così l'anteprima è quella dell'app, non un disegno
const carte = {};
{ const p = await browser.newPage(), foglio = (titolo, righe) => `<body style="font:17px system-ui;margin:60px;color:#202321"><small style="letter-spacing:.1em">DOCUMENTO INVENTATO PER LA GUIDA</small><h1 style="font-size:40px">${titolo}</h1>${righe.map((r) => `<p style="border-top:1px solid #ccc;padding-top:14px">${r}</p>`).join("")}`;
  await p.setContent(foglio("Assicurazione viaggio", ["Assicurata: Ada Prova", "Validità: 3 – 12 aprile 2027", "Paese: Giappone", "Polizza: ESEMPIO 000"])); carte.polizza = await p.pdf({ format: "A4" });
  await p.setContent(foglio("MXP → KIX", ["Volo KP 101 · sabato 3 aprile", "Imbarco 10:35 · Posto 22A", "Ada Prova"])); carte.volo = await p.pdf({ format: "A4" }); await p.close(); }

async function pagina(largo, alto, tema = "chiaro", p = porta, densita = 2) {
  const c = await browser.newContext({ viewport: { width: largo, height: alto }, deviceScaleFactor: densita, locale: "it-IT", timezoneId: "Europe/Rome", hasTouch: largo < 800 });
  const pg = await c.newPage();
  await pg.route((u) => u.pathname.startsWith("/api/"), (vera) => {
    const r = { request: () => vera.request(), abort: () => vera.abort(), fulfill: (f) => vera.fulfill({ headers: { "x-kippu": "1" }, ...f }) };   // firmate come quelle del server vero
    const url = new URL(r.request().url()).pathname, id = Number(url.match(/trips\/(\d+)/)?.[1]);
    if (url.endsWith("/quest")) return r.fulfill({ json: r.request().method() === "GET" ? partita : { ...partita, mano: carta } });
    if (r.request().method() !== "GET") return r.fulfill({ json: { id: 900, ok: true } });
    if (url === "/api/me") return r.fulfill({ json: { nome: "Ada", cognome: "Prova", email: "ada@esempio.it", tema } });
    if (url === "/api/trips") return r.fulfill({ json: viaggi.map((v) => v.trip) });
    if (url.startsWith("/api/inviti/")) return r.fulfill({ json: { trip: viaggi[0].trip, persone: [{ name: "Ada" }], ci_sei: false } });
    if (url.endsWith("/tutto")) return r.fulfill({ json: viaggi.find((v) => v.trip.id === id) });
    if (url.endsWith("/cambiato")) return r.fulfill({ json: { cambiato: "1", tu: true, nome: "Ada" } });
    if (/\/allegati\/\d+/.test(url)) return r.fulfill({ contentType: "application/pdf", body: url.endsWith("/1") ? carte.volo : carte.polizza });
    if (url.endsWith("/copertina")) return r.fulfill({ json: { dati: null } });
    return r.fulfill({ json: [] });
  });
  pg.setDefaultTimeout(6000);
  return pg;
}
const vai = async (pg, indirizzo, p = porta) => { await pg.goto(`http://localhost:${p}${indirizzo}`); await pg.waitForSelector(".stage, .accesso"); };
async function foto(pg, nome, attesa = 900) {
  await pg.waitForTimeout(attesa);
  await pg.evaluate(() => { const s = document.querySelector("#status,.status,[role=status]"); s?.classList.remove("visible"); });
  await pg.screenshot({ path: `${dove}/${nome}.jpg`, type: "jpeg", quality: 82 });
  testi[nome] = await pg.evaluate(() => (document.querySelector("dialog[open]") ?? document.querySelector("main"))?.innerText.replace(/\n+/g, " | "));
}
// Esegue un'azione dell'app come se si toccasse il suo bottone
const tocca = (pg, az) => pg.evaluate((d) => { const b = document.createElement("button"); b.dataset.do = d; (document.querySelector("dialog[open]") ?? document.querySelector("main")).append(b); b.click(); b.remove(); }, az);
const T1 = "/trips/1/";

const passi = {
  async a() {
    const pg = await pagina(390, 844);
    await vai(pg, "/"); await tocca(pg, "go:trips"); await foto(pg, "viaggi", 1500);
    await tocca(pg, "newtrip"); await foto(pg, "nuovo-viaggio"); await tocca(pg, "close");
    await vai(pg, T1 + "panoramica"); await foto(pg, "home", 2500);
    for (const [i, y] of [[2, 720], [3, 1440]]) { await pg.evaluate((y) => scrollTo(0, y), y); await foto(pg, "home-" + i, 1200); }
    for (const [n, az] of [["aggiungi", "add"], ["da-sistemare", "tasks"], ["invita", "invite"], ["altro", "more"], ["impostazioni", "settings"], ["mio-profilo", "settings:tu"], ["alternativa", "piani"], ["cerca", "search"], ["passaporto", "passport"], ["cambia-viaggio", "trips"], ["mail", "import"], ["video", "video"]]) { await tocca(pg, az); await foto(pg, n); await tocca(pg, "close"); }
    await tocca(pg, "emergenze"); await foto(pg, "emergenze"); await tocca(pg, "close");
    await pg.evaluate(() => { go("plan"); selectDay("2027-04-07"); }); await tocca(pg, "spostagiorno"); await foto(pg, "sposta-giorno"); await tocca(pg, "close");
    await pg.evaluate(() => { const h = T.books.find((b) => b.type === "hotel"); h.locale = "大阪市中央区難波 1-1"; taxi(h); }); await foto(pg, "taxi"); await tocca(pg, "close"); await pg.evaluate(() => go("home"));
    await pg.evaluate(() => { KIPPU.creaPiani(T, { a: "Classico", b: "Con Nara" }); go("plan"); }); await foto(pg, "piani", 1500);
    await tocca(pg, "piani"); await foto(pg, "piani-scelta");
  },
  async b() {
    const pg = await pagina(390, 844);
    await vai(pg, T1 + "programma"); await pg.evaluate(() => selectDay("2027-04-07")); await pg.evaluate(() => scrollTo(0, 0)); await foto(pg, "programma", 1500);
    await pg.evaluate(() => scrollTo(0, 240)); await foto(pg, "programma-giorno");
    await pg.evaluate(() => scrollTo(0, 0)); await tocca(pg, "calendar:month"); await foto(pg, "programma-mese");
    await tocca(pg, "newact"); await foto(pg, "modulo-attivita"); await tocca(pg, "close");
    await tocca(pg, "newstop"); await foto(pg, "modulo-tappa"); await tocca(pg, "close");
    await tocca(pg, "city:1"); await foto(pg, "citta", 4000); await tocca(pg, "close");
    await tocca(pg, "places"); await foto(pg, "cerca-posto"); await tocca(pg, "close");
    await vai(pg, T1 + "prenotazioni"); await foto(pg, "biglietti", 1500);
    await pg.evaluate(() => scrollTo(0, 600)); await foto(pg, "biglietti-2");
    await tocca(pg, "ticket:1"); await foto(pg, "biglietto"); await tocca(pg, "close");
    await tocca(pg, "refine"); await foto(pg, "filtri"); await tocca(pg, "close");
    await tocca(pg, "newbook"); await foto(pg, "modulo-volo");
    await pg.click('dialog[open] [data-k=hotel]'); await foto(pg, "modulo-hotel"); await tocca(pg, "close");
  },
  async c() {
    const pg = await pagina(390, 844);
    await vai(pg, T1 + "spese"); await foto(pg, "spese", 1500);
    await pg.evaluate(() => scrollTo(0, 700)); await foto(pg, "spese-2");
    await tocca(pg, "newmoney"); await foto(pg, "modulo-spesa"); await tocca(pg, "close");
    await vai(pg, T1 + "valigia"); await foto(pg, "valigia", 1500); await pg.evaluate(() => scrollTo(0, 700)); await foto(pg, "valigia-2");
    await pg.evaluate(() => { go("quest"); scrollTo(0, 0); }); await foto(pg, "sidequest", 1200); await tocca(pg, "quest:pesca"); await foto(pg, "sidequest-carta"); await pg.evaluate(() => { qsParte = "timbri"; qsD.mano = null; render(); scrollTo(0, 560); }); await foto(pg, "sidequest-timbri");
    await vai(pg, T1 + "documenti"); await foto(pg, "documenti", 1200); await tocca(pg, "newdoc"); await foto(pg, "modulo-documento"); await tocca(pg, "close");
    await vai(pg, T1 + "mappa"); await foto(pg, "mappa", 6000);
    await pg.evaluate(() => { mpVista("giorno"); mpGiornoVai("2027-04-07"); }); await foto(pg, "mappa-giorno", 5000);
    await pg.evaluate(() => mpVista("idee")); await foto(pg, "mappa-idee", 4000); await pg.evaluate(() => mpVista("esplora")); await foto(pg, "mappa-scelta", 5000);
    await vai(pg, "/invito/ESEMPIO").catch(() => {}); await foto(pg, "invito");
  },
  // I casi che nelle altre pagine non si vedono: l'attività aperta, il giorno del volo, tutti i tipi di biglietto, il tablet, il computer in scuro
  async e() {
    const pg = await pagina(390, 844);
    await vai(pg, T1 + "programma"); await pg.evaluate(() => { selectDay("2027-04-03"); scrollTo(0, 0); }); await foto(pg, "giorno-volo", 1500);
    await pg.evaluate(() => { selectDay("2027-04-07"); document.querySelectorAll(".eventrow")[1].click(); scrollTo(0, 200); }); await foto(pg, "attivita-aperta");
    await vai(pg, T1 + "mappa"); await pg.waitForTimeout(4000); for (const n of ["ricordi", "aspetto"]) { await tocca(pg, "mpstrumento:" + n); await foto(pg, "mappa-" + n, 2500); await pg.evaluate(() => mpTorna()); }
    const cp = await pagina(1440, 1240);
    await vai(cp, T1 + "prenotazioni"); await cp.evaluate(() => { const h = T.books.find((b) => b.type === "train"), n = (o) => T.books.push({ ...structuredClone(h), id: "z" + T.books.length, code: "ESEMP9", note: "", xy: null, ...o });
      n({ type: "car", name: "Noleggio auto", a: "Osaka", b: "Kyoto", date: "2027-04-06", end: "2027-04-08", dep: "10:30", arr: "18:00" }); n({ type: "bus", name: "Bus per Nara", a: "Osaka", b: "Nara", date: "2027-04-05", end: "2027-04-05", dep: "08:40", arr: "09:50" });
      n({ type: "other", name: "Cena sushi da Hanako", a: "Kyoto", b: "Kyoto", date: "2027-04-06", end: "2027-04-06", dep: "19:30", arr: "" }); n({ type: "other", name: "Acquario", a: "Osaka", b: "Osaka", date: "2027-04-05", end: "2027-04-05", dep: "14:00", arr: "", status: "Da prenotare" }); go("home"); go("book"); }); await foto(cp, "computer-tipi", 1500);
    const tab = await pagina(768, 1024); await vai(tab, T1 + "panoramica"); await foto(tab, "tablet-home", 2500); await tab.evaluate(() => { go("book"); scrollTo(0, 0); }); await foto(tab, "tablet-biglietti", 1200);
    const cs = await pagina(1440, 900, "scuro"); await vai(cs, T1 + "panoramica"); await foto(cs, "computer-scuro-home", 2500); await cs.evaluate(() => { go("plan"); selectDay("2027-04-07"); }); await foto(cs, "computer-scuro-programma", 4500);
    const cd = await pagina(1440, 900); await vai(cd, T1 + "documenti"); await foto(cd, "computer-documenti", 1200); await cd.evaluate(() => go("quest")); await foto(cd, "computer-sidequest", 1200);
    const ms = await pagina(390, 844, "scuro"); await vai(ms, T1 + "mappa"); await ms.waitForTimeout(3000); await ms.evaluate(() => { mpVista("giorno"); mpGiornoVai("2027-04-07"); }); await foto(ms, "scuro-mappa", 4000); await ms.evaluate(() => { go("money"); scrollTo(0, 0); }); await foto(ms, "scuro-spese", 1200); await ms.evaluate(() => { go("bag"); scrollTo(0, 0); }); await foto(ms, "scuro-valigia", 1200);
  },
  // Durante e dopo il viaggio: l'ora del browser è finta
  async f() {
    for (const [nome, ora] of [["home-durante", "2027-04-07T10:50:00+09:00"], ["home-dopo", "2027-04-20T10:00:00+02:00"]]) {
      const pg = await pagina(390, 844); await pg.clock.install({ time: new Date(ora) });
      await vai(pg, T1 + "panoramica"); await pg.clock.runFor(2000); await foto(pg, nome, 1500);
      if (nome === "home-durante") { await pg.evaluate(() => go("map")); await foto(pg, "mappa-durante", 6000); }
    }
    const cp = await pagina(1440, 900); await vai(cp, T1 + "programma");
    await cp.evaluate(() => { KIPPU.creaPiani(T, { a: "Classico", b: "Con Nara", c: "Hiroshima" }); go("plan"); selectDay("2027-04-07"); scrollTo(0, 0); }); await foto(cp, "computer-piani", 4000);
  },
  // Quello che è arrivato col terzo giro: la giornata da cambiare, i piani a confronto e in archivio, i controlli, le copie, l'anteprima
  async g() {
    const pg = await pagina(390, 844);
    await vai(pg, T1 + "programma"); await pg.evaluate(() => { selectDay("2027-04-07"); scrollTo(0, 0); }); await tocca(pg, "giornata"); await foto(pg, "giorno-strumenti"); await tocca(pg, "close");
    await pg.evaluate(() => { K.creaPiani(T, { a: "Classico", b: "Con Hiroshima" }); const s = T.stops[1]; s.city = "Hiroshima"; s.xy = [34.39, 132.45]; T.activities.splice(0, 2); T.activities[0].time = "17:00"; K.salva(T); K.creaPiani(T, { ...T.piani, c: "Più lento" }); T.activities.splice(1, 1); K.salva(T); render(); });
    await tocca(pg, "confronta"); await foto(pg, "piani-confronto"); await tocca(pg, "close");
    await pg.evaluate(() => { K.archiviaPiani(T, "a"); render(); }); await tocca(pg, "piani"); await foto(pg, "piani-archivio");
    const dc = await pagina(390, 844, "chiaro", porta, 1);   // a densità doppia Chrome rimpicciolisce il lettore PDF: succede solo nelle foto
    await vai(dc, T1 + "documenti"); await dc.evaluate(() => document.querySelector(".docitem").click()); await foto(dc, "documento", 2500);
    for (const [nome, ora, dopo] of [["home-treno", "2027-04-09T09:40:00+09:00"], ["controlli", "2027-03-30T10:00:00+02:00", async (p) => { await p.evaluate(() => { T.stops[1].city = "Hiroshima"; T.stops[1].xy = [34.39, 132.45]; render(); }); await tocca(p, "tasks"); }], ["biglietti-usati", "2027-04-07T10:50:00+09:00", (p) => p.evaluate(() => go("book"))]]) {
      const p = await pagina(390, 844); await p.clock.install({ time: new Date(ora) }); await vai(p, T1 + "panoramica"); await p.clock.runFor(2500); if (dopo) { await dopo(p); await p.clock.runFor(1500); } await foto(p, nome, 1200);
    }
  },
  async d() {
    const pg = await pagina(1440, 900);
    await vai(pg, T1 + "panoramica"); await foto(pg, "computer-home", 3000);
    await pg.evaluate(() => { go("plan"); selectDay("2027-04-07"); }); await foto(pg, "computer-programma", 5000);
    for (const [n, p, t] of [["computer-biglietti", "book", 1500], ["computer-spese", "money", 1200], ["computer-valigia", "bag", 1200], ["computer-mappa", "map", 5000]]) { await pg.evaluate((p) => go(p), p); await foto(pg, n, t); }
    const sc = await pagina(390, 844, "scuro");
    await vai(sc, T1 + "panoramica"); await foto(sc, "scuro-home", 2000);
    await sc.evaluate(() => { go("plan"); selectDay("2027-04-07"); scrollTo(0, 0); }); await foto(sc, "scuro-programma"); await sc.evaluate(() => go("book")); await foto(sc, "scuro-biglietti");
    const senza = accendi(5189, ""); await new Promise((r) => setTimeout(r, 1500));
    try { const l = await pagina(390, 844, "chiaro", 5189); await vai(l, "/", 5189); await foto(l, "accesso"); await l.click("[data-modo=crea]"); await foto(l, "accesso-crea"); } finally { senza.kill(); }
  },
};
try {
  await new Promise((r) => setTimeout(r, 1500));
  await Promise.all(Object.entries(passi).filter(([k]) => !solo || k === solo).map(([k, f]) => f().catch((e) => { console.error(k, e.message.split("\n").slice(0, 4).join(" ")); process.exitCode = 1; })));
} finally { await browser.close(); server.kill(); }
if (process.env.TESTI) writeFileSync(process.env.TESTI, Object.entries(testi).map(([k, v]) => `## ${k}\n${v}`).join("\n\n"));
console.log(Object.keys(testi).length, "schermate in", dove);
