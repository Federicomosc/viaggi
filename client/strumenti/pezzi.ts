// Scrive /pezzi.json: i nomi dei file di questa versione. L'app lo usa per buttare dall'archivio quelli vecchi (main.ts)
import type { Plugin } from "vite";

export const pezzi = (): Plugin => ({
  name: "pezzi",
  generateBundle(_, tutti) {
    this.emitFile({ type: "asset", fileName: "pezzi.json", source: JSON.stringify(Object.keys(tutti).filter((f) => f.startsWith("assets/")).map((f) => "/" + f).sort()) });
  },
});
