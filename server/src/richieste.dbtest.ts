// Test col database: una riga rimandata non nasce due volte. `npm run test:db`, SOLO sul branch "sviluppo" di Neon.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { una, esegui } from "./db";
import { nienteDoppioni } from "./richieste";

if (process.env.DATABASE_URL?.includes("ep-rapid-boat-bj5pnn2c")) {
  throw new Error("Non sul database vero: metti in .env l'indirizzo del branch sviluppo");
}

let viaggio: number;
const pulisci = async () => {
  await esegui("DELETE FROM trips WHERE creato_da = 'test-r'");
  await esegui("DELETE FROM utenti WHERE uid = 'test-r'");
};
before(async () => {
  await pulisci();
  await esegui("INSERT INTO utenti (uid, email, nome) VALUES ('test-r', 'r@test.it', 'Rita')");
  viaggio = (await una<{ id: number }>(`INSERT INTO trips (name, start, "end", creato_da, invito) VALUES ('Prova', '2027-01-01', '2027-01-02', 'test-r', 'invito-test-r') RETURNING id`))!.id;
});
after(pulisci);

// Manda una richiesta finta; `rotta` è quello che farebbe la rotta vera
async function manda(codice: string, rotta: (res: Response) => void) {
  let eseguita = false;
  const esito = await new Promise<{ stato: number; corpo: unknown }>((ok, no) => {
    const finta = { locals: { utente: { uid: "test-r" }, viaggio: { id: viaggio } }, statusCode: 200, status(n: number) { this.statusCode = n; return this; }, json(c: unknown) { ok({ stato: this.statusCode, corpo: c }); return this; } }, res = finta as unknown as Response;
    nienteDoppioni({ method: "POST", path: "/trips/1/activities", body: { title: "Museo" }, get: () => codice } as unknown as Request, res, () => { eseguita = true; rotta(res); }).catch(no);
  });
  return { ...esito, eseguita };
}

test("la stessa riga mandata due volte si crea una volta sola", async () => {
  const crea = (res: Response) => res.status(201).json({ id: 41, title: "Museo" });
  assert.equal((await manda("activities:abc", crea)).eseguita, true);
  const due = await manda("activities:abc", crea);
  assert.deepEqual([due.eseguita, due.corpo], [false, { id: 41 }]);
});

test("una riga rifiutata si può correggere e rimandare", async () => {
  await manda("activities:no", (res) => res.status(400).json({ error: "Data sbagliata" }));
  assert.equal((await manda("activities:no", (res) => res.status(201).json({ id: 42 }))).eseguita, true);
});
