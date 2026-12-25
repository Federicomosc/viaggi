// L'inventario di una versione: di quali pezzi è fatta e quanti byte pesa ognuno. Sta scritto dentro la pagina, così pagina e pezzi non si possono confondere fra versioni.
// Lo legge il postino (public/sw.js): `avvio` serve per forza, `mappa` e `altri` sono un di più. Un codice nuovo che qui non è nominato finisce in `avvio`: meglio chiedere troppo.
// pezzi.json, con i soli nomi, resta per chi ha ancora aperta la versione di prima
import type { Plugin } from "vite";

const MAPPA = /\/(maplibre|atlas|mappa|giro)[\w-]*\./, CODICE = /\.(m?js|css)$/, NON_ALL_AVVIO = /\/(calendario|notifiche)-/;
export const pezzi = (): Plugin => ({
  name: "pezzi",
  enforce: "post",
  generateBundle: {
    order: "post",   // dopo tutti: Vite ritocca il codice fino all'ultimo, e qui contano i byte
    handler(_, tutti) {
      const elenco = { avvio: {}, mappa: {}, altri: {} } as Record<string, Record<string, number>>;
      for (const f of Object.values(tutti)) {
        const u = "/" + f.fileName, quale = MAPPA.test(u) ? "mappa" : CODICE.test(u) && !NON_ALL_AVVIO.test(u) ? "avvio" : "altri";
        if (u.startsWith("/assets/")) elenco[quale][u] = Buffer.byteLength(f.type === "chunk" ? f.code : f.source);
      }
      const pagina = tutti["index.html"];
      if (pagina?.type !== "asset") this.error("Manca index.html: senza inventario l'app non si aprirebbe senza rete");
      pagina.source = String(pagina.source).replace("</body>", () => `<script type="application/json" id="pezzi">${JSON.stringify(elenco)}</script></body>`);
      this.emitFile({ type: "asset", fileName: "pezzi.json", source: JSON.stringify(Object.values(elenco).flatMap(Object.keys).sort()) });
    },
  },
});
