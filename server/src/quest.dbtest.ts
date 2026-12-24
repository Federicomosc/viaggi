// SideQuest col database: ognuno ha la sua missione e gli altri non la ricevono, due tocchi insieme valgono uno,
// e Gemini (finto) si chiama una volta sola per città
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { esegui, una } from "./db";
import { creaApp } from "./crea";
import { creaViaggio } from "./routes/trips";
import type { Partita } from "./quest";

const A = "quest-ada", B = "quest-bea";
let server: Server, viaggio = 0, altro = 0;
const pulisci = async () => { await esegui("DELETE FROM trips WHERE creato_da LIKE 'quest-%'"); await esegui("DELETE FROM letture WHERE uid LIKE 'quest-%'"); await esegui("DELETE FROM utenti WHERE uid LIKE 'quest-%'"); await esegui("DELETE FROM missioni WHERE citta LIKE 'provopoli%'"); };
const vera = globalThis.fetch;
async function chiama(chi: string, via: string, corpo?: object) {
  const r = await vera(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/trips/${via}`, { method: corpo ? "POST" : "GET", headers: { "x-chi": chi, "Content-Type": "application/json" }, body: corpo && JSON.stringify(corpo) });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- le risposte si leggono come le legge il telefono
  return { stato: r.status, corpo: await r.json() as any };
}
before(async () => {
  await pulisci();
  for (const u of [A, B]) await esegui("INSERT INTO utenti (uid, email, nome) VALUES (?, ?, ?)", u, `${u}@test.it`, u);
  const crea = async (citta: string, lat: number, lng: number) => {
    const { id } = await creaViaggio(A, { name: "Prova", start: "2027-04-01", end: "2027-04-30", code: null });
    await esegui('INSERT INTO stops (trip_id, city, start, "end", lat, lng) VALUES (?, ?, ?, ?, ?, ?)', id, citta, "2027-04-01", "2027-04-09", lat, lng);
    return id;
  };
  viaggio = await crea("Osaka", 34.7, 135.5);
  altro = await crea("Provopoli", 10, 20);
  await esegui("INSERT INTO members (trip_id, uid) VALUES (?, ?)", viaggio, B);
  await esegui("INSERT INTO activities (trip_id, date, title, category) VALUES (?, '2027-04-03', 'Castello', 'visita')", viaggio);
  server = creaApp((req, res, next) => { res.locals.utente = { uid: req.get("x-chi"), email: "x@test.it", foto: null }; next(); }).listen(0, "127.0.0.1");
  if (!server.listening) await once(server, "listening");
});
after(async () => { server.closeAllConnections(); server.close(); await pulisci(); });

test("ognuno ha la sua missione: agli altri non arriva finché non è compiuta", async () => {
  const q = await chiama(A, `${viaggio}/quest`);
  assert.deepEqual([q.stato, q.corpo.mano, q.corpo.citta[0].coperte], [200, null, 83]);   // 52 + 30 + il Castello del programma
  await chiama(B, `${viaggio}/quest`, { azione: "inventa", testo: "Il segreto di Bea", diff: 1, citta: "osaka" });
  for (const chi of [A, B]) assert.doesNotMatch(JSON.stringify((await chiama(chi, `${viaggio}/quest`)).corpo), /segreto di Bea|testo/);
  const due = await Promise.all([1, 2].map(() => chiama(A, `${viaggio}/quest`, { azione: "pesca", citta: "osaka" })));
  assert.equal(due[0].corpo.mano.m.id, due[1].corpo.mano.m.id);   // due tocchi insieme: una carta sola
  const { id, testo } = due[0].corpo.mano.m, daBea = (await chiama(B, `${viaggio}/quest`)).corpo;
  assert.ok(!JSON.stringify(daBea).includes(testo) && daBea.mano === null && daBea.giocatori[0].impegnato);
  assert.equal((await chiama(B, `${viaggio}/quest`, { azione: "fatta", id })).stato, 409);
  const sua = (await chiama(B, `${viaggio}/quest`, { azione: "pesca", citta: "osaka" })).corpo.mano.m;   // senza aspettare Ada
  assert.notEqual(sua.id, id);
  const fatte = await Promise.all([1, 2].map(() => chiama(A, `${viaggio}/quest`, { azione: "fatta", id })));
  assert.deepEqual(fatte.map((f) => f.stato).sort(), [200, 409]);
  const dopo = (await chiama(B, `${viaggio}/quest`)).corpo;
  assert.deepEqual([dopo.mano.m.id, dopo.fatte.map((f: { m: { testo: string } }) => f.m.testo)], [sua.id, [testo]]);
});

test("i punti mandati dal telefono non contano", async () => {
  const prima = (await una<{ partita: Partita }>("SELECT partita FROM quest WHERE trip_id = ?", viaggio))!.partita;
  await chiama(B, `${viaggio}/quest`, { azione: "pesca", punti: { [B]: 9999 }, partita: { punti: { [B]: 9999 } } });
  assert.deepEqual((await una<{ partita: Partita }>("SELECT partita FROM quest WHERE trip_id = ?", viaggio))!.partita.punti, prima.punti);
});

test("una città nuova: Gemini scrive una volta sola, riceve solo il nome e dove sta, e una risposta povera non si conserva", async (t) => {
  let quante = 0, lista: object[] = [], mandato = "";
  const chiave = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "finta";
  t.after(() => { globalThis.fetch = vera; if (chiave === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = chiave; });
  globalThis.fetch = (async (_u: unknown, o: { body: string }) => {
    quante++; mandato = o.body;
    return Response.json({ status: "completed", steps: [{ type: "model_output", content: [{ type: "text", text: JSON.stringify({ missioni: lista }) }] }] });
  }) as typeof fetch;
  const missione = (n: number) => ({ diff: 1 + (n % 5), tipo: "occhi", testo: `Missione ${n}`, nota: "", frase: "", lettura: "", significato: "", lingua: "" });
  const prepara = () => chiama(A, `${altro}/quest/prepara`, { citta: "provopoli" });
  const prima = (await chiama(A, `${altro}/quest`)).corpo.citta[0];
  assert.deepEqual([prima.pronta, prima.coperte], [false, 30]);   // intanto si gioca con quelle per tutto il mondo
  lista = [missione(1)];
  assert.equal((await prepara()).stato, 422);
  lista = Array.from({ length: 60 }, (_, i) => missione(i));
  const pronta = await prepara();
  assert.deepEqual([pronta.stato, pronta.corpo.citta[0].pronta, pronta.corpo.citta[0].coperte], [200, true, 90]);
  assert.match(mandato, /Provopoli/); assert.match(mandato, /10,20/); assert.doesNotMatch(mandato, /Prova"|quest-ada|2027/);
  assert.doesNotMatch(JSON.stringify(pronta.corpo), /Missione \d/);
  await prepara();
  assert.equal(quante, 2);
  assert.equal((await chiama(A, `${altro}/quest/prepara`, { citta: "atlantide" })).stato, 400);
});
