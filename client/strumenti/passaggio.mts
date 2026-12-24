// Le prove del passaggio fra versioni, da capo: prende da Git la versione di prima, la compila com'era e con il ritorno compatibile, compila questa, e lancia passaggio.vero.ts.
//   node strumenti/passaggio.mts [cb50573]   senza niente parte da a8f06fb, e prova anche il ritorno compatibile, che vale solo per quella (serve la storia di Git: nello ZIP non c'è, e lo dice)
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

// Un elenco, non tutta la cartella: i file di configurazione restano fuori
const PEZZI = ["client/index.html", "client/package.json", "client/vite.config.ts", "client/tsconfig.json", "client/tsconfig.app.json", "client/tsconfig.node.json", "client/public", "client/src", "client/e2e", "client/strumenti", "server/src", "vercel.json"];
const VECCHIA = "a8f06fb", PRIMA = process.argv[2] ?? VECCHIA, giri = PRIMA === VECCHIA ? ["prima", "ritorno"] : ["prima"];
const client = fileURLToPath(new URL("..", import.meta.url)), radice = join(client, ".."), base = mkdtempSync(join(tmpdir(), "kippu-passaggio-"));
// Niente ambiente di chi lancia: nessuna configurazione vera entra qui
const env = { PATH: process.env.PATH!, HOME: process.env.HOME!, TMPDIR: tmpdir() };
const compila = (cartella: string, dove: string, VERSIONE = "") => {
  execFileSync("npx", ["vite", "build", "--config", "e2e/finale.config.ts"], { cwd: cartella, env: { ...env, ...(VERSIONE ? { VERSIONE } : {}) }, stdio: ["ignore", "ignore", "inherit"] });
  cpSync(join(cartella, "test-results", VERSIONE ? `finale-${VERSIONE}` : "finale"), join(base, dove), { recursive: true });
};
let esito = 0;
try {
  let tar: Buffer;
  try { tar = execFileSync("git", ["-C", radice, "archive", PRIMA, "--", ...PEZZI], { maxBuffer: 1e9, stdio: ["ignore", "pipe", "ignore"] }); }
  catch { console.error(`La versione ${PRIMA} non c'è in questa copia: prove NON eseguite.`); process.exit(2); }
  for (const d of giri) {
    const dove = join(base, "sorgenti-" + d);
    execFileSync("mkdir", [dove]);
    execFileSync("tar", ["-xf", "-", "-C", dove], { input: tar });
    if (d === "ritorno") execFileSync("git", ["apply", join(radice, "server/strumenti/ritorno.patch")], { cwd: dove });
    cpSync(join(client, "e2e/firebase-finto.ts"), join(dove, "client/e2e/firebase-finto.ts"));   // l'accesso finto è quello di adesso: la prova sceglie chi entra
    symlinkSync(join(client, "node_modules"), join(dove, "client/node_modules"));
    compila(join(dove, "client"), d);
  }
  compila(client, "prima-b", "b");
  cpSync(join(base, "prima-b"), join(base, "ritorno-b"), { recursive: true });
  for (const d of giri)
    esito ||= spawnSync("npx", ["playwright", "test", "--config", "e2e/ordinaria.config.ts"], { cwd: client, env: { ...env, ...(d === "ritorno" ? { RITORNO: "1" } : {}), CARTELLA: join(base, d) }, stdio: "inherit" }).status ?? 1;
} finally { rmSync(base, { recursive: true, force: true }); }
process.exit(esito);
