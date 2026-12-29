// La versione finale (compilata, con l'archivista acceso) e un server finto che può sparire, restare muto o rifiutare il pass
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { viaggioFinto } from "./finto.ts";
import { pezzi } from "../strumenti/pezzi.ts";

const quiDi = (f: string) => fileURLToPath(new URL(f, import.meta.url));
// Le stesse intestazioni di quella online: se bloccano qualcosa, si vede qui
const { headers: [{ headers }] } = JSON.parse(readFileSync(quiDi("../../vercel.json"), "utf8"));
const altro = `assets/[name]-${process.env.VERSIONE}[hash:7]`;
const VERSIONE_B = process.env.VERSIONE ? { entryFileNames: `${altro}.js`, chunkFileNames: `${altro}.js`, assetFileNames: (a: { names: string[] }) => (/\.(m?js|css)$/.test(a.names[0]) ? `${altro}[extname]` : "assets/[name]-[hash][extname]") } : {};
let stato = { modo: "su", viaggio: viaggioFinto(), arrivate: [] as object[], chieste: [] as string[], postino: "" };

export default defineConfig({
  envDir: false,   // i file .env del computer non si leggono
  cacheDir: "node_modules/.vite-prove-finale",
  // VERSIONE=b: la stessa app, ma ogni pezzo di codice ha un altro nome, come dopo un rilascio. Foto e caratteri restano uguali
  build: { outDir: quiDi(`../test-results/finale${process.env.VERSIONE ? "-" + process.env.VERSIONE : ""}`), emptyOutDir: true, rolldownOptions: { output: VERSIONE_B } },
  preview: { headers: Object.fromEntries(headers.map((h: { key: string; value: string }) => [h.key, h.value])) },
  plugins: [pezzi(), {
    name: "prova-finale",
    enforce: "pre",
    resolveId: (id) => (/\/firebase$/.test(id) && id.startsWith(".") ? quiDi("firebase-finto.ts") : undefined),
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url!, "http://x").pathname;
        const json = (corpo: unknown, codice = 200) => { res.statusCode = codice; res.setHeader("x-kippu", "1"); res.setHeader("content-type", "application/json"); res.end(JSON.stringify(corpo)); };
        const pezzi: Buffer[] = [];
        for await (const p of req) pezzi.push(p as Buffer);
        const corpo = pezzi.length ? JSON.parse(Buffer.concat(pezzi).toString()) : {};
        if (url === "/prova") {
          if (corpo.daCapo) stato = { modo: "su", viaggio: viaggioFinto(), arrivate: [], chieste: [], postino: "" };
          if (corpo.modo) stato.modo = corpo.modo;
          if (corpo.postino) stato.postino = corpo.postino;
          if (corpo.allegati) stato.viaggio.allegati.push(...corpo.allegati);
          return json(stato);
        }
        if (stato.modo === "giu") return void req.socket.destroy();
        // Una versione nuova del postino: lo stesso file, con una riga in più
        if (url === "/sw.js" && stato.postino) { res.setHeader("content-type", "text/javascript"); return res.end(readFileSync(quiDi("../test-results/finale/sw.js"), "utf8") + `\n// ${stato.postino}`); }
        if (!url.startsWith("/api/")) return next();
        if (stato.modo === "muto") return;   // la connessione resta aperta e non arriva niente
        if (stato.modo === "scaduto" && !req.headers.authorization?.endsWith("|nuovo")) return json({ error: "La sessione è scaduta: entra di nuovo" }, 401);
        if (stato.modo === "rifiuta") return json({ error: "La sessione è scaduta: entra di nuovo" }, 401);
        if (stato.modo === "pagina") { res.statusCode = 404; res.setHeader("content-type", "text/html"); return res.end("<h1>404: NOT_FOUND</h1>"); }
        stato.chieste.push(url);
        const { viaggio } = stato;
        if (req.method !== "GET") {
          stato.arrivate.push({ metodo: req.method, url, corpo });
          const riga = viaggio.activities.find((a) => url === `/api/activities/${a.id}`);
          if (riga) Object.assign(riga, corpo);
          if (url === "/api/inviti/app") return json({ trip_id: null });
          return json({ id: 100 + stato.arrivate.length, trip_id: 7 });
        }
        const invitata = (stato.arrivate as { url: string }[]).some((a) => a.url === "/api/inviti/app");
        if (stato.modo === "nuova" && url === "/api/me") return json({ nome: "Bea", cognome: "Rossi", email: "bea@example.org", tema: "chiaro", ammesso: invitata });
        if (stato.modo === "nuova" && url === "/api/trips") return json([]);
        if (url === "/api/inviti/app") return json({ app: true, ci_sei: invitata });
        if (url === "/api/me") return json({ nome: "Ada", cognome: "Prova", email: "ada@test.it", tema: "chiaro" });
        if (url === "/api/inviti/buono") return json({ trip: viaggio.trip, persone: [{ name: "Ada" }], ci_sei: false });
        if (url === "/api/trips") return json([viaggio.trip]);
        if (url.endsWith("/tutto")) return json(viaggio);
        if (url.endsWith("/cambiato")) return json({ cambiato: "1", tu: true, nome: "Ada" });
        if (url === "/api/allegati/82" && stato.modo === "un file no") return void req.socket.destroy();
        if (url.startsWith("/api/allegati/")) { res.setHeader("x-kippu", "1"); res.setHeader("content-type", "application/pdf"); return res.end("%PDF-1.4 biglietto"); }
        json([]);
      });
    },
  }],
});
