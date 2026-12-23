// La versione finale (compilata, con l'archivista acceso) e un server finto che può sparire, restare muto o rifiutare il pass
import { defineConfig } from "vite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { viaggioFinto } from "./finto.ts";

const quiDi = (f: string) => fileURLToPath(new URL(f, import.meta.url));
// Le stesse intestazioni di quella online: se bloccano qualcosa, si vede qui
const { headers: [{ headers }] } = JSON.parse(readFileSync(quiDi("../../vercel.json"), "utf8"));
let stato = { modo: "su", viaggio: viaggioFinto(), arrivate: [] as object[], chieste: [] as string[] };

export default defineConfig({
  cacheDir: "node_modules/.vite-prove-finale",
  build: { outDir: quiDi("../test-results/finale"), emptyOutDir: true },
  preview: { headers: Object.fromEntries(headers.map((h: { key: string; value: string }) => [h.key, h.value])) },
  plugins: [{
    name: "prova-finale",
    enforce: "pre",
    resolveId: (id) => (/\/firebase$/.test(id) && id.startsWith(".") ? quiDi("firebase-finto.ts") : undefined),
    configurePreviewServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url!, "http://x").pathname;
        const json = (corpo: unknown, codice = 200) => { res.statusCode = codice; res.setHeader("content-type", "application/json"); res.end(JSON.stringify(corpo)); };
        const pezzi: Buffer[] = [];
        for await (const p of req) pezzi.push(p as Buffer);
        const corpo = pezzi.length ? JSON.parse(Buffer.concat(pezzi).toString()) : {};
        if (url === "/prova") {
          if (corpo.daCapo) stato = { modo: "su", viaggio: viaggioFinto(), arrivate: [], chieste: [] };
          if (corpo.modo) stato.modo = corpo.modo;
          return json(stato);
        }
        if (stato.modo === "giu") return void req.socket.destroy();
        if (!url.startsWith("/api/")) return next();
        if (stato.modo === "muto") return;   // la connessione resta aperta e non arriva niente
        if (stato.modo === "scaduto" && req.headers.authorization !== "Bearer nuovo") return json({ error: "La sessione è scaduta: entra di nuovo" }, 401);
        if (stato.modo === "rifiuta") return json({ error: "La sessione è scaduta: entra di nuovo" }, 401);
        stato.chieste.push(url);
        const { viaggio } = stato;
        if (req.method !== "GET") {
          stato.arrivate.push({ metodo: req.method, url, corpo });
          const riga = viaggio.activities.find((a) => url === `/api/activities/${a.id}`);
          if (riga) Object.assign(riga, corpo);
          return json({ id: 100 + stato.arrivate.length });
        }
        if (url === "/api/me") return json({ nome: "Ada", cognome: "Prova", email: "ada@test.it", tema: "chiaro" });
        if (url === "/api/trips") return json([viaggio.trip]);
        if (url.endsWith("/tutto")) return json(viaggio);
        if (url.endsWith("/cambiato")) return json({ cambiato: "1", tu: true, nome: "Ada" });
        if (url.startsWith("/api/allegati/")) { res.setHeader("content-type", "application/pdf"); return res.end("%PDF-1.4 biglietto"); }
        json([]);
      });
    },
  }],
});
