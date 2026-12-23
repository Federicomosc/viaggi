// La guida dice il vero? Confronta quello che elenca con il codice: rotte, tabelle, comandi, file, librerie, messaggi, colori, limiti.
// node controlla.mjs   (non accende niente e non legge nessun file .env)
import { existsSync, readdirSync, readFileSync } from "node:fs";
const R = new URL("../../", import.meta.url), leggi = (p) => readFileSync(new URL(p, R), "utf8");
const guida = leggi("doc/guida-kippu/guida.html"), decodifica = (t) => t.replace(/<[^>]+>/g, "").replace(/&rsquo;|&#39;|’/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const parte = (n) => { const i = guida.search(new RegExp(`<h2[^>]*>\\s*(<[^>]+>)*\\s*${n}\\b`)); if (i < 0) throw Error("manca il capitolo " + n); const j = guida.indexOf("<h2", i + 4); return guida.slice(i, j < 0 ? undefined : j); };
const righe = (html) => [...html.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((m) => [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/g)].map((c) => decodifica(c[1])));
const LIMITE = leggi("server/src/testo.ts").match(/MASSIMO_TESTO = (\d+)/)[1];
const guai = [], ok = {}, conta = (che, si, cosa) => { ok[che] = (ok[che] ?? 0) + 1; if (!si) guai.push(`${che}: ${cosa}`); };
const fonti = (d) => readdirSync(new URL(d, R), { recursive: true }).filter((f) => /\.(ts|js|sql)$/.test(f) && !/test\.ts$/.test(f)).map((f) => leggi(d + f)).join("\n");
const server = fonti("server/src/"), client = fonti("client/src/"), piatto = (t) => t.replace(/[’]/g, "'").replace(/\\"/g, '"').replace(/\s+/g, " ");

// Le rotte: quelle scritte ci sono, e quelle che ci sono sono scritte
const vere = new Set();
for (const f of readdirSync(new URL("server/src/routes/", R)).filter((n) => !/test/.test(n))) for (const m of leggi("server/src/routes/" + f).matchAll(/\.(get|post|put|patch|delete)\(\s*"(\/[^"]*)"/g)) vere.add(m[1].toUpperCase() + " " + m[2]);
for (const m of leggi("server/src/crea.ts").matchAll(/\bapp\.(get|post|put|patch|delete)\(\s*"([^"]+)"/g)) vere.add(m[1].toUpperCase() + " " + m[2]);
const forma = (r) => r.replace(/^\/api/, "").replace(/:\w+/g, ":x").replace(/\/$/, "");
const vereF = new Set([...vere].map((r) => { const [m, p] = r.split(" "); return m + " " + forma(p); })), scritte = new Set();
for (const [prima] of righe(parte(24)).slice(1)) { let metodi = [], strada = ""; for (const p of prima.split(/ · |\s+/)) { if (/^(GET|POST|PUT|PATCH|DELETE)$/.test(p)) { if (strada) { metodi = []; strada = ""; } metodi.push(p); } else if (p.startsWith("/")) { strada = p; for (const m of metodi) scritte.add(m + " " + forma(p)); } } }
for (const r of scritte) conta("rotte", vereF.has(r), r + " non c'è nel server");
for (const r of vereF) conta("rotte", scritte.has(r) || /mappa|ristoranti/.test(r), r + " non è nella guida");
// Le tabelle
const tabelle = new Set([...leggi("server/src/schema.sql").matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(\w+)/gi)].map((m) => m[1])), nominate = new Set(righe(parte(25)).slice(1).flatMap(([t]) => t.split(" · ")));
for (const t of tabelle) conta("tabelle", nominate.has(t), t + " non è nella guida"); for (const t of nominate) conta("tabelle", tabelle.has(t), t + " non esiste");
conta("tabelle", new RegExp(`(?<!\\d)${tabelle.size} tabelle`).test(decodifica(guida)), `sono ${tabelle.size}`);
// I comandi npm, i file, le librerie
const pacchi = Object.fromEntries(["client", "server"].map((d) => [d, JSON.parse(leggi(d + "/package.json"))]));
const comandi = [...parte(23).matchAll(/npm (?:run )?([\w:-]+)|<code>((?:test|prova):\w+)<\/code>/g)].map((m) => m[1] ?? m[2]);
for (const c of new Set(comandi)) conta("comandi", ["client", "server"].some((d) => pacchi[d].scripts[c]), "npm run " + c + " non esiste");
for (const d of ["client", "server"]) for (const c of Object.keys(pacchi[d].scripts)) conta("comandi", comandi.includes(c) || ["build", "start", "lint", "preview", "test"].includes(c), `npm run ${c} (${d}) non è nella guida`);
for (const m of decodifica(parte(23)).matchAll(/\b([\w/-]+\.(?:ts|js|css|sql|json))\b/g)) conta("file", ["client/", "client/src/", "client/src/lib/", "client/src/kippu/", "client/public/", "server/src/", "server/src/routes/"].some((d) => existsSync(new URL(d + m[1], R))), m[1] + " non esiste");
for (const d of Object.keys(pacchi.client.dependencies)) conta("librerie", decodifica(parte(23)).includes(d), d + " non è nella guida");
// I messaggi del server, i colori
for (const [, testo] of righe(parte(27)).slice(1)) for (const x of testo.split(" · ")) conta("messaggi", piatto((server + client).replaceAll("${MASSIMO_TESTO}", LIMITE)).includes(x.replace(/…$/, "").trim()), x);
const css = leggi("client/src/kippu/kippu.css").toLowerCase();
for (const m of decodifica(parte(22)).matchAll(/#[0-9a-f]{6}/gi)) conta("colori", css.includes(m[0].toLowerCase()), m[0]);
console.log(ok); for (const g of guai) console.log("✗", g);
if (guai.length) process.exitCode = 1; else console.log("La guida e il codice dicono le stesse cose.");
