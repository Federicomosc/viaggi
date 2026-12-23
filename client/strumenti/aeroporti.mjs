// Rifà src/kippu/aeroporti.json: tutti gli aeroporti con una sigla, da https://github.com/mwgg/Airports (licenza MIT).
// Si lancia a mano quando serve aggiornarlo: node strumenti/aeroporti.mjs (cartella client/)
import { writeFileSync } from "node:fs";
const tutti = await (await fetch("https://raw.githubusercontent.com/mwgg/Airports/master/airports.json")).json();
const righe = Object.values(tutti).filter((a) => /^[A-Z]{3}$/.test(a.iata) && a.tz && a.city)
  .map((a) => [a.iata, [a.city, a.tz, +a.lat.toFixed(2), +a.lon.toFixed(2)]]).sort((a, b) => a[0].localeCompare(b[0]));
writeFileSync(new URL("../src/kippu/aeroporti.json", import.meta.url), JSON.stringify(Object.fromEntries(righe)) + "\n");
console.log(righe.length, "aeroporti");
