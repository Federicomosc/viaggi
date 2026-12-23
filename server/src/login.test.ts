// Google non raggiungibile non è un pass falso: chi viaggia non deve essere fatto uscire. Usa la libreria vera, senza rete.
import { test } from "node:test";
import assert from "node:assert/strict";
import https from "node:https";
import { EventEmitter } from "node:events";
import { generateKeyPairSync, sign } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { googleNonRisponde } from "./login";

const pezzo = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
function passFinto(scade: number) {
  const ora = Math.floor(Date.now() / 1000);
  const testo = `${pezzo({ alg: "RS256", kid: "prova", typ: "JWT" })}.${pezzo({ aud: "prova", iss: "https://securetoken.google.com/prova", sub: "io", auth_time: ora - 10, iat: ora - 10, exp: ora + scade })}`;
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  return `${testo}.${sign("RSA-SHA256", Buffer.from(testo), privateKey).toString("base64url")}`;
}

test("rete di Google giù: si riprova; pass rovinato: si esce", async (t) => {
  t.mock.method(https, "request", () => {
    const r: EventEmitter & Record<string, unknown> = Object.assign(new EventEmitter());
    for (const m of ["write", "end", "setTimeout", "destroy", "abort"]) r[m] = () => r;
    process.nextTick(() => r.emit("error", Object.assign(new Error("rete assente"), { code: "ENOTFOUND" })));
    return r;
  });
  const auth = getAuth(initializeApp({ projectId: "prova" }, "prova"));
  const errore = (token: string) => auth.verifyIdToken(token).then(() => assert.fail("non doveva passare"), (e) => e);
  assert.equal(googleNonRisponde(await errore(passFinto(3000))), true);
  assert.equal(googleNonRisponde(await errore("non-un-pass")), false);
});
