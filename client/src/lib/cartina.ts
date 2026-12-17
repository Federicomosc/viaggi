// La cartina di MapLibre, in comune tra la scheda Mappa e (sul computer) la mappa del giorno accanto al Programma.
// Chi la importa si porta dietro MapLibre, che è pesante: importarla solo da pezzi che si scaricano a parte (lazy).
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// Il worker di MapLibre come file a sé: così Vite lo copia anche nella versione online
import indirizzoWorker from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

maplibregl.setWorkerUrl(indirizzoWorker);

// La cartina di OpenFreeMap (gratis, senza chiave): "liberty", quella colorata.
// shortcut: è chiara anche col tema scuro (scelta del 2026-12-16); per una scura: "dark" o "fiord"
// Nomi solo in lettere latine: "Osaka" invece di "Osaka 大阪"; un negozio che ha solo il nome giapponese resta senza scritta
export async function stileCartina() {
  const stile = await (await fetch("https://tiles.openfreemap.org/styles/liberty")).json();
  for (const strato of stile.layers)
    if (JSON.stringify(strato.layout?.["text-field"] ?? "").includes("name:latin"))
      strato.layout["text-field"] = ["coalesce", ["get", "name:latin"], ""];   // name_en a volte è in kanji: meglio niente
  // Più pulita: via i cartelli delle strade, le frecce dei sensi unici e i negozi di OpenStreetMap
  // (i posti li mettiamo noi); restano le stazioni
  for (const strato of stile.layers)
    if (/^poi_r|shield|one_way/.test(strato.id)) strato.layout = { ...strato.layout, visibility: "none" };
  return stile as maplibregl.StyleSpecification;
}
