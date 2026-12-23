// La libreria della mappa (MapLibre): si avvia solo quando apri una mappa. main.ts la dà a kippu.js con K.mappa()
import css from "maplibre-gl/dist/maplibre-gl.css?url";
import libreria from "maplibre-gl/dist/maplibre-gl.mjs?url";
import aiutante from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

export async function mappa() {
  if (!document.querySelector("#stile-mappa")) document.head.append(Object.assign(document.createElement("link"), { id: "stile-mappa", rel: "stylesheet", href: css }));
  const m = await import(/* @vite-ignore */ libreria);
  m.setWorkerUrl(aiutante);
  return m;
}
