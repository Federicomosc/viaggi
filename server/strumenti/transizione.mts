// La prova del passaggio dalla versione di prima a questa, tutta su database in memoria: npm run prova:transizione -- <versione di prima>
// App e database vecchi e nuovi in tutte le combinazioni, la migrazione interrotta e ripresa, la copia rimessa in un secondo database.
// Al posto della versione di prima, se si torna indietro, si usa il «ritorno compatibile» (ritorno.patch): il controllo di idoneità decide se è ammesso.
// La versione di prima la prende da Git; di finto c'è solo l'accesso (l'intestazione dice chi sei). Stampa la tabella, ed esce con 1 se qualcosa non va.
import { execFile, execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const qui = fileURLToPath(new URL("..", import.meta.url)), radice = join(qui, ".."), TSX = import.meta.resolve("tsx");
const COMMIT = process.argv[2] ?? "a8f06fb";
const base = mkdtempSync(join(tmpdir(), "kippu-transizione-")), vecchia = join(base, "vecchia"), ritorno = join(base, "ritorno");
// Il database vive in questo processo: i comandi che lo usano non devono fermarlo ad aspettarli
const nodo = promisify(execFile);
const accesi: ChildProcess[] = [], db: { chiudi(): Promise<void> }[] = [];
// Niente ambiente di chi lancia: qui dentro non deve arrivare nessun indirizzo vero
const ambiente = (di: Record<string, string>) => ({ PATH: process.env.PATH!, HOME: base, TMPDIR: tmpdir(), ...di });

// Come il server parte in ognuna delle due versioni, con lo stesso accesso finto
const ACCESSO = `export const googleNonRisponde = () => false;
export async function richiediLogin(req: any, res: any, next: any) { const uid = req.get("x-chi"); if (!uid) return void res.status(401).json({ error: "Entra" }); res.locals.utente = { uid, email: uid + "@test.it", name: uid, foto: null }; next(); }\n`;
function preparaVecchia(dove: string, toppa?: string) {
  execFileSync("mkdir", ["-p", dove]);
  const tar = execFileSync("git", ["-C", radice, "archive", COMMIT, "--", "server/src", "server/package.json", "client/src/lib", "client/src/main.ts", "client/package.json"], { maxBuffer: 1e9 });
  execFileSync("tar", ["-xf", "-", "-C", dove], { input: tar });
  if (toppa) execFileSync("git", ["apply", toppa], { cwd: dove });
  for (const d of ["server", "client"]) symlinkSync(join(radice, d, "node_modules"), join(dove, d, "node_modules"));
  writeFileSync(join(dove, "server/src/login.ts"), ACCESSO);
  const indice = join(dove, "server/src/index.ts"), testo = readFileSync(indice, "utf8");
  if (!testo.includes("app.listen(PORT,")) throw new Error("La versione di prima parte in un altro modo");
  writeFileSync(indice, testo.replace(/app\.listen\(PORT,.*/, 'const s = app.listen(0, "127.0.0.1", () => console.log("PORTA " + (s.address() as any).port));'));
}
function preparaNuova() {
  writeFileSync(join(base, "nuova.mts"), `import { creaApp } from ${JSON.stringify(join(qui, "src/crea.ts"))};
${ACCESSO.replaceAll("export ", "")}
const s = creaApp(richiediLogin).listen(0, "127.0.0.1", () => console.log("PORTA " + (s.address() as any).port));\n`);
}
async function database(schema: string) {
  const p = await PGlite.create();
  await p.exec(readFileSync(schema, "utf8"));
  const s = new PGLiteSocketServer({ db: p, port: 0, host: "127.0.0.1", maxConnections: 20 });
  const porta = new Promise<number>((ok) => s.addEventListener("listening", (e) => ok((e as CustomEvent<{ port: number }>).detail.port)));
  await s.start();
  const d = { url: `postgresql://postgres@127.0.0.1:${await porta}/postgres?sslmode=disable`, q: async (sql: string, v: unknown[] = []) => (await p.query<any>(sql, v)).rows, chiudi: async () => { await s.stop(); await p.close(); } };
  db.push(d);
  return d;
}
type Db = Awaited<ReturnType<typeof database>>;
async function accendi(quale: "vecchia" | "ritorno" | "nuova", d: Db, altro: Record<string, string> = {}) {
  const f = spawn(process.execPath, ["--import", TSX, quale === "nuova" ? join(base, "nuova.mts") : join(base, quale, "server/src/index.ts")], { cwd: base, env: ambiente({ DATABASE_URL: d.url, ...altro }), stdio: ["ignore", "pipe", "pipe"] });
  accesi.push(f);
  let errori = "";
  f.stderr!.on("data", (x) => { errori += x; });
  const porta = await new Promise<string>((ok, no) => { f.stdout!.on("data", (x) => { const m = String(x).match(/PORTA (\d+)/); if (m) ok(m[1]); }); f.on("exit", () => no(new Error("Non parte: " + errori))); });
  return { url: `http://127.0.0.1:${porta}`, spegni: () => new Promise<void>((ok) => { f.removeAllListeners("exit"); f.on("exit", () => ok()); f.kill(); }) };
}
const migra = (d: Db) => nodo(process.execPath, ["--import", TSX, join(qui, "src/aggiungi-tabelle.ts")], { cwd: base, env: ambiente({ DATABASE_URL: d.url }) });
const colonne = async (d: Db) => (await d.q("SELECT table_name AS t, column_name AS c, data_type AS d, is_nullable AS n FROM information_schema.columns WHERE table_schema = 'public' ORDER BY 1, 2")).map((r) => Object.values(r).join(" ")).join("\n");
const semina = async (d: Db) => { for (const u of ["ada", "bea", "eva"]) await d.q("INSERT INTO utenti (uid, email, nome, ammesso) VALUES ($1, $1 || '@test.it', $1, TRUE)", [u]);
  await d.q(`INSERT INTO cambi (data, valuta, per_euro) SELECT to_char(now() + g * interval '1 day', 'YYYY-MM-DD'), v, c FROM generate_series(-1, 1) g, (VALUES ('EUR', 1), ('JPY', 160)) x (v, c) ON CONFLICT DO NOTHING`);   // se no una spesa chiede i cambi a internet
};

// ---- Il telefono: la sincronizzazione vera di quella versione, contro il server che c'è
const moduli = async (quale: "vecchia" | "nuova") => {
  const lib = join(quale === "vecchia" ? vecchia : radice, "client/src/lib");
  return { quale, ...(await import(join(lib, "sincro.ts"))), ...(await import(join(lib, "dati.ts"))), ...(await import(join(lib, "errore.ts"))) } as any;
};
type App = Awaited<ReturnType<typeof moduli>>;
async function telefono(app: App, server: string, chi: string, viaggio: number, ripresa?: unknown) {
  const rete = { su: true, persa: false };
  const chiedi = async (url: string, metodo = "GET", corpo?: unknown, codice?: string): Promise<any> => {
    if (!rete.su) throw new app.ErroreServer("Senza rete", 0);
    const r = await fetch(server + url, { method: metodo, headers: { "x-chi": chi, "Content-Type": "application/json", ...(codice ? { "X-Richiesta": codice } : {}) }, body: corpo === undefined ? undefined : JSON.stringify(corpo) });
    const testo = await r.text(), dati = testo ? JSON.parse(testo) : null;
    if (rete.persa) throw new app.ErroreServer("Risposta persa", 0);
    if (!r.ok) throw new app.ErroreServer(dati?.error ?? "", r.status, dati?.conflitti ?? undefined, { riga: dati?.riga });   // la versione di prima ha solo tre argomenti
    return dati;
  };
  const leggi = async () => app.daServer(await chiedi(`/api/trips/${viaggio}/tutto`), chi);
  const T = (ripresa as any)?.T ?? (await leggi()), no: string[] = [];
  const s: any = app.quale === "vecchia" ? new app.Sincro(T, chiedi, (m: string) => no.push(m), () => {}, ripresa) : new app.Sincro(T, chiedi, { inAttesa: () => s.ferma(), ricarica: () => {} }, ripresa);
  return { T, s, no, rete, leggi, salva: async () => { if (app.quale === "nuova") s.chiusa = false; await s.salva(); } };
}
const visita = (nome: string) => ({ id: "nuova-" + nome.replaceAll(" ", "-"), name: nome, date: "2027-07-10", time: "09:00", until: "", place: "Osaka", kind: "visit", via: "", reserve: "", next: "" });
const nomi = (T: any) => T.activities.map((a: any) => a.name).sort();
const PDF = Buffer.from([...Buffer.from("%PDF-1.4 "), 0, 255, 10, 92]);
const manda = (server: string, chi: string, url: string, metodo = "GET", corpo?: unknown, tipo = "application/json") =>
  fetch(server + url, { method: metodo, headers: { "x-chi": chi, ...(corpo === undefined ? {} : { "Content-Type": tipo }) }, body: corpo === undefined ? undefined : Buffer.isBuffer(corpo) ? new Uint8Array(corpo) : JSON.stringify(corpo) });

// ---- Quello che una persona fa in un viaggio. Ogni prova torna "" se va, o che cosa non torna
type Esito = Record<string, string>;
const esiti: Record<string, Esito> = {};
async function prova(e: Esito, nome: string, fn: () => Promise<string | void>) { try { e[nome] = (await fn()) || "ok"; } catch (x) { e[nome] = "NO: " + (x as Error).message.slice(0, 160); } }
const se = (bene: boolean, altrimenti: unknown) => (bene ? "" : "NO: " + JSON.stringify(altrimenti));

async function giro(nome: string, app: App, server: string, d: Db) {
  const e: Esito = (esiti[nome] ??= {});
  let v = 0;
  await prova(e, "crea un viaggio", async () => { const r = await manda(server, "ada", "/api/trips", "POST", { name: nome, start: "2027-07-01", end: "2027-07-20" }); v = (await r.json()).id; return se(r.ok && v > 0, r.status); });
  await prova(e, "invito e ingresso", async () => {
    const { invito } = (await d.q("SELECT invito FROM trips WHERE id = $1", [v]))[0], r = await manda(server, "bea", `/api/inviti/${invito}`, "POST", {});
    return se(r.ok && (await d.q("SELECT 1 FROM members WHERE trip_id = $1 AND uid = 'bea'", [v])).length === 1, r.status);
  });
  await prova(e, "chi non c'è non entra", async () => { const r = await manda(server, "eva", `/api/trips/${v}/tutto`); return se(r.status === 404, r.status); });
  await prova(e, "attività e prenotazione", async () => {
    const a = await telefono(app, server, "ada", v);
    a.T.activities.push(visita("Museo"));
    await a.salva();
    const r = await manda(server, "ada", `/api/trips/${v}/bookings`, "POST", { type: "treno", title: "Shinkansen", date: "2027-07-10", depart_time: "18:00", origin_city: "Osaka", destination_city: "Kyoto", prenotato: true });
    return se(!a.s.inSospeso && r.ok && nomi(await a.leggi()).join() === "Museo", [a.no, r.status, await r.text()]);
  });
  await prova(e, "file: su, giù, gli stessi byte", async () => {
    const r = await manda(server, "ada", `/api/trips/${v}/allegati?nome=t.pdf`, "POST", PDF, "application/pdf"), { id } = await r.json();
    const giu = Buffer.from(await (await manda(server, "bea", `/api/allegati/${id}`)).arrayBuffer()), fuori = await manda(server, "eva", `/api/allegati/${id}`);
    return se(giu.equals(PDF) && fuori.status === 404, [r.status, giu.length, fuori.status]);
  });
  await prova(e, "spesa divisa", async () => {
    const a = await telefono(app, server, "ada", v);
    a.T.money.push({ id: "nuova-cena", name: "Cena", cat: "Cibo", data: "2027-07-10", paid: true, value: 30, cur: "EUR", rate: 1, who: 0, parts: [0, 1] });
    await a.salva();
    return se(!a.s.inSospeso && (await a.leggi()).money.length === 1, a.no);
  });
  await prova(e, "due persone, campi diversi", async () => {
    const [a, b] = [await telefono(app, server, "ada", v), await telefono(app, server, "bea", v)];
    a.T.activities[0].time = "11:00"; b.T.activities[0].place = "Nara";
    await a.salva(); await b.salva();
    const x = (await a.leggi()).activities[0];
    return se(x.time === "11:00" && x.place === "Nara", [x.time, x.place, b.no]);
  });
  await prova(e, "due persone, stesso campo: nessuno copre l'altro da solo", async () => {
    const [a, b] = [await telefono(app, server, "ada", v), await telefono(app, server, "bea", v)];
    a.T.activities[0].time = "14:00"; b.T.activities[0].time = "15:00";
    await a.salva(); await b.salva();
    return se((await a.leggi()).activities[0].time === "14:00", (await a.leggi()).activities[0].time);
  });
  await prova(e, "senza rete, risposta persa, ripresa: un effetto solo", async () => {
    const a = await telefono(app, server, "ada", v);
    a.rete.su = false; a.T.activities.push(visita("Castello")); await a.salva();
    a.rete.su = true; a.rete.persa = true; await a.salva();
    const b = await telefono(app, server, "ada", v, a.s.ripresa());
    await b.salva();
    const n = nomi(await b.leggi()).filter((x: string) => x === "Castello").length;
    return se(n === 1 && !b.s.inSospeso, [n, b.s.inSospeso, b.no]);
  });
  return v;
}
// Le bozze rimaste nel telefono quando la versione dell'app cambia sotto
async function passaggio(nome: string, da: App, a: App, server: string, dopo: string, v: number) {
  await prova((esiti[nome] ??= {}), `bozze scritte dall'app ${da.quale}, aperte dalla ${a.quale}`, async () => {
    const titolo = `Bozza ${da.quale} ${a.quale}`, uno = await telefono(da, server, "ada", v);
    uno.rete.su = false; uno.T.activities.push(visita(titolo)); uno.T.activities.find((x: any) => x.name === "Museo").place = titolo; await uno.salva();
    const due = await telefono(a, dopo, "ada", v, uno.s.ripresa());
    await due.salva();
    const T = await due.leggi();
    return se(nomi(T).filter((x: string) => x === titolo).length === 1 && T.activities.find((x: any) => x.name === "Museo").place === titolo, [nomi(T), due.no]);
  });
}
// Può stare sul sito? No, se fa entrare qualcuno da un link scaduto o cambiato. Chi apre e chi entra, con ogni tipo di link; e chi resta fuori non deve restare neanche «ammesso»
let ospiti = 0;
async function inviti(e: Esito, server: string, d: Db) {
  const { id, invito } = (await d.q("INSERT INTO trips (name, start, \"end\", creato_da, invito, invito_scade) VALUES ('Inviti', '2027-07-01', '2027-07-20', 'ada', $1, now() + interval '30 days') RETURNING id, invito", ["link-" + ++ospiti]))[0];
  for (const u of ["ada", "bea"]) await d.q("INSERT INTO members (trip_id, uid) VALUES ($1, $2)", [id, u]);
  const scadenza = (giorni: number) => d.q(`UPDATE trips SET invito_scade = now() + $2 * interval '1 day' WHERE id = $1`, [id, giorni]);
  const caso = (nome: string, codice: () => string, atteso: { chi?: string; get: number; post: number }) => prova(e, nome, async () => {
    const chi = atteso.chi ?? `ospite${++ospiti}`, dentro = async () => (await d.q("SELECT (SELECT count(*)::int FROM members WHERE trip_id = $1 AND uid = $2) AS membro, (SELECT count(*)::int FROM utenti WHERE uid = $2 AND ammesso) AS ammesso", [id, chi]))[0];
    const get = (await manda(server, chi, `/api/inviti/${codice()}`)).status, soloAperto = await dentro(), post = (await manda(server, chi, `/api/inviti/${codice()}`, "POST", {})).status, dopo = await dentro();
    const entra = atteso.post === 200 ? 1 : 0, prima = atteso.chi ? 1 : 0;
    return se(get === atteso.get && post === atteso.post && soloAperto.membro === prima && soloAperto.ammesso === prima && dopo.membro === entra && dopo.ammesso === entra, { get, post, soloAperto, dopo }) || `apre ${get}, entra ${post}`;
  });
  await caso("link valido, persona nuova", () => invito, { get: 200, post: 200 });
  await caso("link valido, chi c'è già", () => invito, { chi: "bea", get: 200, post: 200 });
  await scadenza(-1);
  await caso("link scaduto, persona nuova", () => invito, { get: 410, post: 410 });
  await caso("link scaduto, chi c'è già", () => invito, { chi: "bea", get: 200, post: 200 });
  const nuovo = (await (await manda(server, "ada", `/api/trips/${id}/nuovo-link`, "POST", {})).json()).invito as string;
  await caso("link cambiato, quello di prima", () => invito, { get: 404, post: 404 });
  await caso("link cambiato, quello nuovo", () => nuovo, { get: 200, post: 200 });
  await caso("un codice qualunque", () => "mai-esistito", { get: 404, post: 404 });
}
const idonea = (e: Esito) => Object.values(e).every((r) => !r.startsWith("NO"));

async function impronta(d: Db) {
  const tabelle = (await d.q("SELECT table_name AS t FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1")).map((r) => r.t as string), righe: Record<string, string> = {};
  for (const t of tabelle) { const r = (await d.q(`SELECT to_jsonb(x)::text AS r FROM "${t}" x ORDER BY 1`)).map((x) => x.r); righe[t] = `${r.length} righe ${createHash("sha256").update(r.join("\n")).digest("hex").slice(0, 12)}`; }
  return righe;
}
const vincoli = async (d: Db) => (await d.q("SELECT conrelid::regclass::text || ' ' || conname || ' ' || pg_get_constraintdef(oid) AS v FROM pg_constraint WHERE connamespace = 'public'::regnamespace ORDER BY 1")).map((r) => r.v).join("\n");

try {
  preparaVecchia(vecchia);
  preparaVecchia(ritorno, join(qui, "strumenti/ritorno.patch"));
  preparaNuova();
  const S = { vecchio: join(vecchia, "server/src/schema.sql"), nuovo: join(qui, "src/schema.sql") };
  const [prima, ora] = [await moduli("vecchia"), await moduli("nuova")];

  // 1. vecchia app, vecchio database
  const d = await database(S.vecchio);
  await semina(d);
  let s = await accendi("vecchia", d);
  const v1 = await giro("1. app vecchia, database vecchio", prima, s.url, d);
  await s.spegni();

  // 3. nuova app, vecchio database: è l'ordine sbagliato. Non deve salvare a metà né perdere le bozze
  const e3: Esito = (esiti["3. app nuova, database vecchio (ordine sbagliato)"] = {}), prima3 = JSON.stringify(await impronta(d));
  s = await accendi("nuova", d);
  await prova(e3, "leggere un viaggio", async () => { const r = await manda(s.url, "ada", `/api/trips/${v1}/tutto`); return r.ok ? "" : `risponde ${r.status}: «${(await r.json()).error}»`; });
  await prova(e3, "aprire l'app (profilo)", async () => { const r = await manda(s.url, "ada", "/api/me"); return r.ok ? "" : `risponde ${r.status}: «${(await r.json()).error}»`; });
  let ferma: unknown;
  await prova(e3, "una modifica: niente a metà, la bozza resta nel telefono", async () => {
    const a = await telefono(ora, s.url, "ada", v1);
    a.T.activities.push(visita("Scritta troppo presto"));
    await a.salva();
    ferma = a.s.ripresa();
    const arrivata = (await d.q("SELECT 1 FROM activities WHERE title = 'Scritta troppo presto'")).length;
    return se(a.s.inSospeso && !arrivata && JSON.stringify(await impronta(d)) === prima3, [a.s.inSospeso, arrivata]) || "resta in attesa, il database non cambia";
  });
  await s.spegni();

  // La migrazione cade tre volte in punti diversi, poi si rifà. Il punto si sceglie contando i comandi mandati a Postgres
  const em: Esito = (esiti["Migrazione"] = {}), schema0 = await colonne(d) + await vincoli(d), righe0 = JSON.stringify(await impronta(d));
  const spia = join(base, "spia.cjs");
  writeFileSync(spia, `const { Client } = require(${JSON.stringify(join(qui, "node_modules/pg"))}), vera = Client.prototype.query; let n = 0;
Client.prototype.query = function (...a) { if (++n === Number(process.env.MUORI)) process.kill(process.pid, "SIGKILL"); process.env.CONTA && require("node:fs").writeFileSync(process.env.CONTA, String(n)); return vera.apply(this, a); };`);
  const conto = join(base, "conto"), altro = await database(S.vecchio), spiata = (x: Db, di: Record<string, string>) => nodo(process.execPath, ["--import", TSX, "-r", spia, join(qui, "src/aggiungi-tabelle.ts")], { cwd: base, env: ambiente({ DATABASE_URL: x.url, ...di }) });
  await spiata(altro, { CONTA: conto });
  const tot = Number(readFileSync(conto, "utf8"));
  for (const n of [Math.round(tot / 3), Math.round((2 * tot) / 3), tot]) await prova(em, `interrotta al comando ${n} di ${tot}`, async () => {
    let morta = false;
    try { await spiata(d, { MUORI: String(n) }); } catch { morta = true; }
    // Il database in memoria ha una sessione sola: annulla quando si accorge che il collegamento è caduto, poco dopo
    for (let i = 0; i < 40 && (await colonne(d)) + (await vincoli(d)) !== schema0; i++) await new Promise((ok) => setTimeout(ok, 50));
    return se(morta && (await colonne(d)) + (await vincoli(d)) === schema0 && JSON.stringify(await impronta(d)) === righe0, "è rimasta a metà") || "torna tutto com'era";
  });

  // Copia del database vecchio, prima di toccarlo; poi si migra
  const copia = async (x: Db) => { await nodo(process.execPath, ["--import", TSX, join(qui, "src/copia.ts")], { cwd: base, env: ambiente({ DATABASE_URL: x.url }) }); const f = readdirSync(join(base, "copie")).sort().at(-1)!; const p = join(base, f); renameSync(join(base, "copie", f), p); return p; };
  const primaDellaMigrazione = await copia(d);
  await prova(em, "ripresa fino in fondo, e rifatta", async () => {
    await migra(d); const una = await colonne(d); await migra(d);
    const fresco = await database(S.nuovo);
    return se(una === (await colonne(d)) && una === (await colonne(fresco)) && (await vincoli(d)) === (await vincoli(fresco)), "lo schema non è quello di un database nuovo") || "schema identico a un database nuovo";
  });

  // 2. vecchia app, nuovo database (il sito fra la migrazione e il rilascio), e chi ha ancora la vecchia PWA dopo il rilascio
  s = await accendi("vecchia", d);
  const v2 = await giro("2. app vecchia, database nuovo", prima, s.url, d);
  const vecchioServer = s;
  s = await accendi("nuova", d);
  const v2b = await giro("2 bis. vecchia PWA, server e database nuovi", prima, s.url, d);
  await passaggio("2 bis. vecchia PWA, server e database nuovi", prima, ora, vecchioServer.url, s.url, v2b);
  // 4. tutto nuovo
  const v4 = await giro("4. app nuova, database nuovo", ora, s.url, d);
  await prova(esiti["4. app nuova, database nuovo"], "la bozza fermata al punto 3 parte adesso", async () => { const a = await telefono(ora, s.url, "ada", v1, ferma); await a.salva(); return se(nomi(await a.leggi()).includes("Scritta troppo presto") && !a.s.inSospeso, a.s.inSospeso); });
  await prova(esiti["4. app nuova, database nuovo"], "invito scaduto rifiutato", async () => { await d.q("UPDATE trips SET invito_scade = now() - interval '1 day' WHERE id = $1", [v4]); const { invito } = (await d.q("SELECT invito FROM trips WHERE id = $1", [v4]))[0]; const r = await manda(s.url, "eva", `/api/inviti/${invito}`, "POST", {}); return se(r.status === 410, r.status); });

  // Gli inviti, versione per versione. Quella di prima è qui per memoria: si sa che non è idonea, e non è lei che si pubblica tornando indietro
  await inviti((esiti["Inviti: questa versione"] = {}), s.url, d);
  const storica: Esito = {};
  await inviti(storica, vecchioServer.url, d);
  await vecchioServer.spegni();
  esiti["Inviti: la versione di prima così com'era (per memoria)"] = Object.fromEntries(Object.entries(storica).map(([k, r]) => [k, r.replace(/^NO: /, "sbagliato: ")]));
  const indietro = await accendi("ritorno", d);
  await inviti((esiti["Inviti: ritorno compatibile (versione di prima + ritorno.patch)"] = {}), indietro.url, d);

  // 5. si torna indietro (col ritorno compatibile) dopo che la nuova ha scritto. Il database non torna indietro
  const N5 = "5. ritorno compatibile dopo scritture nuove", e5: Esito = (esiti[N5] = {});
  await passaggio(N5, ora, prima, s.url, indietro.url, v4);
  // Una scelta rimandata e una modifica rifiutata, aperte dall'app di prima: può non saperle mostrare, ma non deve scrivere sopra agli altri
  let rimasta: unknown;
  await prova(e5, "conflitto rimandato: l'app di prima non copre quello dell'altro", async () => {
    const [a, b] = [await telefono(ora, s.url, "ada", v4), await telefono(ora, s.url, "bea", v4)], di = (T: any) => T.activities.find((x: any) => x.name === "Museo");
    di(b.T).time = "07:30"; await b.salva();
    di(a.T).time = "08:30"; await a.salva();
    if (a.s.conflitti.size !== 1) return se(false, "il conflitto non è nato");
    rimasta = a.s.ripresa();
    const c = await telefono(prima, indietro.url, "ada", v4, rimasta);
    await c.salva();
    const vede = di(await c.leggi()).time;
    return se(vede === "07:30", vede) || "resta quello già salvato; la scelta va rifatta";
  });
  const v5 = await giro(N5, prima, indietro.url, d);
  await prova(e5, "quello che ha scritto la nuova si legge", async () => { const a = await telefono(prima, indietro.url, "ada", v4); return se(nomi(a.T).includes("Castello") && a.T.money.length === 1 && a.T.docs.length === 1, nomi(a.T)); });
  await prova(e5, "app nuova rimasta aperta: le risposte sono firmate, la revoca si riconosce", async () => {
    const [si, no] = [await manda(indietro.url, "ada", `/api/trips/${v4}/tutto`), await manda(indietro.url, "eva", `/api/trips/${v4}/tutto`)];
    return se(si.headers.get("x-kippu") === "1" && no.headers.get("x-kippu") === "fuori" && no.status === 404, [si.headers.get("x-kippu"), no.headers.get("x-kippu")]);
  });
  // 6. si rientra nella versione corrente
  const N6 = "6. rientro nella versione corrente", e6: Esito = (esiti[N6] = {});
  await passaggio(N6, prima, ora, indietro.url, s.url, v5);
  await prova(e6, "il conflitto rimandato è ancora da scegliere", async () => { const a = await telefono(ora, s.url, "ada", v4, rimasta); await a.salva(); return se(a.s.conflitti.size === 1 && a.s.inSospeso, [a.s.conflitti.size, a.s.inSospeso]); });
  await giro(N6, ora, s.url, d);
  await inviti(e6, s.url, d);
  await s.spegni(); await indietro.spegni();   // il database in memoria regge pochi collegamenti: un server in più non ci sta
  const fermi = await accendi("nuova", d, { INVITI_FERMI: "1" });
  await prova((esiti["Inviti: fermati a mano (INVITI_FERMI)"] = {}), "nessuno apre né entra, il resto funziona", async () => {
    const { invito } = (await d.q("SELECT invito FROM trips WHERE id = $1", [v4]))[0], c = [await manda(fermi.url, "ospite0", `/api/inviti/${invito}`), await manda(fermi.url, "ospite0", `/api/inviti/${invito}`, "POST", {}), await manda(fermi.url, "ada", `/api/trips/${v4}/tutto`)].map((r) => r.status);
    return se(c.join() === "503,503,200" && !(await d.q("SELECT 1 FROM utenti WHERE uid = 'ospite0'")).length, c);
  });
  await fermi.spegni();
  void v2;
  if (idonea(storica)) esiti["Inviti: la versione di prima così com'era (per memoria)"]["attenzione"] = "NO: la versione di prima risulta idonea: il controllo non vede più il difetto che deve vedere";

  // Copia e ripristino in un secondo database
  const er: Esito = (esiti["Copia e ripristino in un secondo database"] = {});
  const VUOTO = join(base, "vuoto.sql"); writeFileSync(VUOTO, "SELECT 1;");
  const rimetti = (x: Db, f: string) => nodo(process.execPath, ["--import", TSX, join(qui, "src/copia.ts"), f], { cwd: base, env: ambiente({ DATABASE_URL: x.url }) });
  const secondo = await database(VUOTO), file = await copia(d);
  await prova(er, "conteggi e contenuto, tabella per tabella", async () => { await rimetti(secondo, file); const [x, y] = [await impronta(d), await impronta(secondo)]; return se(JSON.stringify(x) === JSON.stringify(y), [x, y]) || Object.entries(y).filter(([, r]) => !r.startsWith("0 ")).map(([t, r]) => `${t} ${r.split(" ")[0]}`).join(", "); });
  await prova(er, "vincoli e relazioni", async () => se((await vincoli(d)) === (await vincoli(secondo)), "vincoli diversi"));
  await prova(er, "i file hanno gli stessi byte", async () => { const r = await secondo.q("SELECT dati FROM allegati"); return se(r.length > 0 && r.every((x) => Buffer.from(x.dati).equals(PDF)), r.length) || `${r.length} file`; });
  const due = await accendi("nuova", secondo);
  await prova(er, "permessi: chi c'era entra, chi non c'era no", async () => { const [a, b] = [await manda(due.url, "bea", `/api/trips/${v4}/tutto`), await manda(due.url, "eva", `/api/trips/${v4}/tutto`)]; return se(a.ok && b.status === 404, [a.status, b.status]); });
  await prova(er, "si continua a scrivere, con numeri nuovi", async () => { const r = await manda(due.url, "ada", "/api/trips", "POST", { name: "Dopo", start: "2027-07-01", end: "2027-07-02" }), t = await r.json(); return se(r.ok && t.id > v5, [r.status, t.id]); });
  await due.spegni();
  await prova(er, "non si ripristina sopra a dei dati", async () => { try { await rimetti(secondo, file); return "NO: ha scritto sopra"; } catch (x) { return se(/non è vuoto/.test(String((x as { stderr: Buffer }).stderr)), String((x as { stderr: Buffer }).stderr)); } });
  const terzo = await database(VUOTO);
  await prova(er, "la copia fatta prima della migrazione, nello schema nuovo", async () => { await rimetti(terzo, primaDellaMigrazione); const [n] = await terzo.q("SELECT (SELECT count(*)::int FROM trips) AS viaggi, (SELECT count(*)::int FROM allegati) AS file, (SELECT count(*)::int FROM trips WHERE invito_scade > now()) AS inviti"); return se(n.viaggi === 1 && n.file === 1 && n.inviti === 1, n); });
} finally {
  for (const f of accesi) f.kill();
  for (const x of db) await x.chiudi().catch(() => {});
  rmSync(base, { recursive: true, force: true });
}
let male = 0;
for (const [nome, e] of Object.entries(esiti)) { console.log("\n" + nome); for (const [k, r] of Object.entries(e)) { if (r.startsWith("NO")) male++; console.log(`  ${r.startsWith("NO") ? "✘" : "✓"} ${k}${r === "ok" ? "" : " — " + r}`); } }
console.log(`\nTornare indietro: ${idonea(esiti["Inviti: ritorno compatibile (versione di prima + ritorno.patch)"] ?? { x: "NO" }) && !male ? "AMMESSO solo il ritorno compatibile" : "NON DISPONIBILE, il rilascio è bloccato"}. La versione ${COMMIT} così com'era: NON AMMESSA (fa entrare dai link scaduti).`);
console.log(`\n${male ? male + " cose non vanno" : "Tutto a posto"}`);
process.exit(male ? 1 : 0);
