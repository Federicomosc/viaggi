// La libreria della mappa (MapLibre): si avvia solo quando apri una mappa. main.ts la dà a kippu.js con K.mappa()
import css from "maplibre-gl/dist/maplibre-gl.css?url";
import libreria from "maplibre-gl/dist/maplibre-gl.mjs?url";
import aiutante from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

// Chiede in anticipo libreria, aiutante e indice della cartina, così arrivano insieme invece che uno dopo l'altro
export function chiediPrima(href: string, dati: Record<string, string>) {
  document.head.append(Object.assign(document.createElement("link"), { ...dati, href }));
}
export function scalda() {
  chiediPrima(libreria, { rel: "modulepreload" });
  chiediPrima(css, { rel: "preload", as: "style" });
  void fetch(aiutante).catch(() => {});
  for (const u of ["styles/liberty", "planet"]) chiediPrima("https://tiles.openfreemap.org/" + u, { rel: "preload", as: "fetch", crossOrigin: "anonymous", referrerPolicy: "no-referrer" });
}

export async function mappa() {
  if (!document.querySelector("#stile-mappa")) document.head.append(Object.assign(document.createElement("link"), { id: "stile-mappa", rel: "stylesheet", href: css }));
  const m = await import(/* @vite-ignore */ libreria);
  m.setWorkerUrl(aiutante);
  return m;
}
