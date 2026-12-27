// Un server finto con un viaggio inventato: risponde al posto di /api e segna quello che gli arriva
import type { Page } from "@playwright/test";
import { chiaveCitta, chiaveGemini, missioniDi, type Missione } from "../../server/src/missioni.ts";
import { Regola, gioca, nuova, sistema, vista, type Mossa, type Partita } from "../../server/src/quest.ts";

const volo = {
  id: 20, type: "volo", title: "Andata", date: "2027-07-15", depart_time: "11:15", arrive_time: "08:10", end_date: "2027-07-16", code: "PROVA1", origin: "MXP", destination: "KIX",
  origin_city: "Milano", destination_city: "Osaka", prenotato: true, zona_partenza: "Europe/Rome", zona_arrivo: "Asia/Tokyo",
};
const hotel = { id: 21, type: "hotel", title: "Hotel Prova", date: "2027-07-16", end_date: "2027-07-18", depart_time: "15:00", arrive_time: "10:00", place: "Namba", lat: 34.665, lng: 135.501, prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" };
const attivita = (id: number, title: string, date: string, time: string | null, lat: number, lng: number) => ({ id, title, date, time, end_time: null, place: "Osaka", category: "visita", transfer: null, booked: null, transfer_after: null, lat, lng });

export const viaggioFinto = () => ({
  trip: { id: 7, name: "Giappone di prova", start: "2027-07-15", end: "2027-07-20", code: null, design: null, budget: null, invito: "abc", sei_creatore: true, foto_v: null, cambiato: "1" },
  members: [{ id: 1, uid: "io", name: "Ada", creatore: true }],
  stops: [
    { id: 10, city: "Osaka", start: "2027-07-16", end: "2027-07-18", lat: 34.69, lng: 135.5, design: null, motivo: null, visitata: false },
    { id: 11, city: "Kyoto", start: "2027-07-18", end: "2027-07-20", lat: 35.01, lng: 135.77, design: null, motivo: null, visitata: false },
  ],
  bookings: [{ ...volo }, { ...hotel }],   // copie: una prova che li cambia non tocca le altre
  activities: [attivita(30, "Castello di Osaka", "2027-07-17", "10:00", 34.687, 135.526), attivita(31, "Dotonbori", "2027-07-17", "18:30", 34.669, 135.501)] as Record<string, unknown>[],
  checklist: [], allegati: [{ id: 80, booking_id: 20, nome: "carta-imbarco.pdf", tipo: "application/pdf", dimensione: 18, creato_da: "io", categoria: null, titolare: null, privato: false }], segni: [] as object[],
  spese: { persone: [{ uid: "io", name: "Ada" }], cambi: {}, rimborsi: [], spese: [] },
  idee: [
    { id: 70, nome: "Acquario Kaiyukan", zona: "Osaka", foto: null, wiki: null, lat: 34.654, lng: 135.429 },
    { id: 71, nome: "Fushimi Inari", zona: "Kyoto", foto: null, wiki: null, lat: 34.967, lng: 135.773 },
  ],
});

// Una linea come la manda il server (sei decimali, codificata): due punti e uno in mezzo un po' di lato
const linea6 = (punti: number[][]) => {
  let prima = [0, 0], out = "";
  for (const p of punti.map((x) => x.map((n) => Math.round(n * 1e6)))) {
    for (const i of [0, 1]) { let n = p[i] - prima[i]; n = n < 0 ? ~(n << 1) : n << 1; while (n >= 32) { out += String.fromCharCode((32 | (n & 31)) + 63); n >>>= 5; } out += String.fromCharCode(n + 63); }
    prima = p;
  }
  return out;
};
// La mappa: strade, zone e posti inventati, sempre gli stessi
// Il corpo c'è solo se si parte da dove si trova la persona (allora l'indirizzo è vuoto)
export function mappaFinta(u: URL, corpo?: Record<string, string> | null) {
  const q = corpo ? new URLSearchParams(corpo) : u.searchParams, xy = (k: string) => q.get(k)!.split(",").map(Number), che = u.pathname.split("/").at(-1);
  if (che === "strada") {
    const [da, a] = [xy("da"), xy("a")], km = Math.max(0.1, Math.hypot(da[0] - a[0], da[1] - a[1]) * 125);
    return { km, min: km / { piedi: 0.08, bici: 0.23, auto: 0.5 }[q.get("mezzo")!]!, salita: 12, linea: linea6([da, [(da[0] + a[0]) / 2 + 0.002, (da[1] + a[1]) / 2], a]), passi: [{ testo: "Prosegui dritto.", km, min: 3 }], fonte: "valhalla",
      altre: [{ km: km * 1.2, min: 90, linea: linea6([da, [(da[0] + a[0]) / 2 - 0.004, (da[1] + a[1]) / 2], a]), passi: [{ testo: "Passa dal parco.", km, min: 4 }], fonte: "valhalla" }] };
  }
  if (che === "mezzi") return { attivo: false, soluzioni: [] };
  if (che === "zona") {
    const [la, lo] = xy("da");
    return { zone: [30, 15, 10, 5].map((min) => ({ min, geometria: { type: "Polygon", coordinates: [[[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([x, y]) => [lo + (x * min) / 1000, la + (y * min) / 1000])] } })) };
  }
  if (che === "posti") {
    const la = Number(q.get("lat")), lo = Number(q.get("lng")), c = q.get("categoria");
    return { fonte: "overpass", campi: { orari: true, sedia: true }, posti: [
      { id: "N1", nome: `Posto ${c}`, xy: [la + 0.001, lo + 0.001], tipo: "Prova", orari: "Mo-Su 00:00-24:00", sedia: "yes", gratis: true, sito: "https://example.org/", telefono: "+81 6 0000 0000", indirizzo: "Via finta 1" },
      { id: "N2", nome: "石燈籠", xy: [la - 0.001, lo - 0.002], tipo: "Luogo storico", orari: "Mo-Su 01:00-02:00", sedia: "no" },
      { id: "N3", nome: `Altro ${c}`, xy: [la + 0.004, lo - 0.004], tipo: "Prova" }] };
  }
}

// Le foto dei luoghi: un'immagine dell'app al posto di quelle di Wikimedia, che qui non esistono
function fotoFinte(url: string, corpo: { luoghi?: { nome: string; xy?: number[] }[] }, ci: boolean) {
  const foto = (n: string) => ({ file: `${n}.jpg`, url: `/icona-512.png?${encodeURIComponent(n)}`, w: 512, h: 512, autore: "Ada Prova", licenza: "CC BY-SA 4.0", licenzaUrl: "https://creativecommons.org/licenses/by-sa/4.0", pagina: "https://commons.wikimedia.org/wiki/File:Prova.jpg" });
  if (url !== "/api/foto") return { foto: ci ? ["Uno", "Due", "Tre"].map(foto) : [] };
  return { luoghi: (corpo.luoghi ?? []).map((l) => (ci && l.xy ? { q: "Q1", nome: l.nome, tipo: "Luogo di prova", testo: "Un posto inventato.", wiki: "https://it.wikipedia.org/wiki/Prova", foto: foto(l.nome), come: "luogo" } : null)) };
}

export async function serverFinto(page: Page, opzioni: { fuori?: boolean; tema?: string } = {}) {
  const finto = {
    foto: false,                                                             // true = ogni luogo che ha una posizione ha anche una foto
    rete: true,                                                              // false = le modifiche non partono
    arrivate: [] as { metodo: string; url: string; corpo: Record<string, unknown>; codice?: string }[],
    viaggio: viaggioFinto(),
    // SideQuest con le regole vere: qui di finto c'è solo il database. `scritte`: le città per cui «Gemini» ha già scritto
    quest: null as Partita | null, scritte: [] as string[],
    gioca(chi: string, mossa: Mossa = {}) {
      const g = finto.viaggio.members.map((m) => m.uid), p = (finto.quest = sistema(finto.quest ?? nuova(), g));
      const citta = finto.viaggio.stops.map((s) => {
        const chiave = chiaveCitta(s.city), pronta = !chiaveGemini(s) || finto.scritte.includes(chiave);
        const nuove: Missione[] = pronta && chiaveGemini(s) ? Array.from({ length: 60 }, (_, i) => ({ id: `x${chiave}-${i}`, citta: chiave, diff: 1, tipo: "occhi", testo: `Missione scritta ${i}`, nota: "", ia: true })) : [];
        return { nome: s.city, chiave, pronta, mazzo: [...missioniDi(s), ...nuove, ...p.inventate.filter((m) => !m.citta || m.citta === chiave)] };
      });
      if (!citta.length) citta.push({ nome: "", chiave: "", pronta: true, mazzo: [...missioniDi(), ...p.inventate] });
      const dove = citta.find((c) => c.chiave === mossa.citta) ?? citta[0];
      return vista(p, g, citta, chi, mossa.azione ? gioca(p, chi, g, mossa, dove.mazzo, mossa.citta ? dove.chiave : "", () => 0) : null);
    },
  };
  // Niente siti veri: la mappa disegna l'atlante che ha in casa
  if (!opzioni.fuori) await page.route((u) => u.hostname !== "localhost", (r) => r.abort());
  await page.route((u) => u.pathname.startsWith("/api/"), async (vera) => {
    const r = { request: () => vera.request(), abort: () => vera.abort(), fulfill: (f: object) => vera.fulfill({ headers: { "x-kippu": "1" }, ...f }) };   // firmate come quelle del server vero
    const q = r.request(), url = new URL(q.url()).pathname, metodo = q.method();
    if (url.startsWith("/api/mappa/")) return finto.rete ? r.fulfill({ json: mappaFinta(new URL(q.url()), q.postDataJSON()) }) : r.abort();
    if (url.startsWith("/api/foto")) return finto.rete ? r.fulfill({ json: fotoFinte(url, q.postDataJSON(), finto.foto) }) : r.abort();
    if (metodo !== "GET") {
      if (!finto.rete) return r.abort();
      const corpo = q.postDataJSON() ?? {};
      finto.arrivate.push({ metodo, url, corpo, codice: q.headers()["x-richiesta"] });
      if (metodo !== "POST") return r.fulfill({ json: { ok: true } });
      if (url.endsWith("/prepara")) { finto.scritte.push(corpo.citta); return r.fulfill({ json: finto.gioca("io") }); }
      if (url.endsWith("/quest")) {
        try { return await r.fulfill({ json: finto.gioca("io", corpo) }); } catch (e) { if (!(e instanceof Regola)) throw e; return r.fulfill({ status: e.status, json: { error: e.message } }); }
      }
      const id = 100 + finto.arrivate.length;
      if (url.endsWith("/activities")) finto.viaggio.activities.push({ ...corpo, id });
      return r.fulfill({ status: 201, json: { id } });
    }
    if (url === "/api/me") return r.fulfill({ json: { nome: "Ada", cognome: "Prova", email: "ada@test.it", tema: opzioni.tema ?? "chiaro" } });
    if (url === "/api/trips") return r.fulfill({ json: [finto.viaggio.trip] });
    if (url.endsWith("/tutto")) return r.fulfill({ json: finto.viaggio });
    if (url.endsWith("/cambiato")) return r.fulfill({ json: { cambiato: "1", tu: true, nome: "Ada" } });
    if (url.endsWith("/quest")) return finto.rete ? r.fulfill({ json: finto.gioca("io") }) : r.abort();
    return r.fulfill({ json: [] });
  });
  return finto;
}

// Un viaggio inventato ma pieno, sempre uguale: per misurare i tempi (strumenti/prestazioni.ts)
export function viaggioPieno(giorni: number, prenotazioni: number, quante: number) {
  const v = viaggioFinto(), giorno = (n: number) => new Date(Date.UTC(2027, 6, 15 + n)).toISOString().slice(0, 10), citta = [["Osaka", 34.69, 135.5], ["Kyoto", 35.01, 135.77], ["Tokyo", 35.68, 139.76]] as const;
  v.trip.end = giorno(giorni - 1);
  v.stops = Array.from({ length: Math.ceil(giorni / 5) }, (_, i) => ({ ...v.stops[0], id: 1000 + i, city: citta[i % 3][0], lat: citta[i % 3][1], lng: citta[i % 3][2], start: giorno(i * 5), end: giorno(Math.min(giorni - 1, i * 5 + 5)) }));
  v.bookings = [volo, ...Array.from({ length: prenotazioni - 1 }, (_, i) => {
    const d = giorno(1 + (i % (giorni - 2)));
    return i % 3 ? { ...volo, id: 2000 + i, type: "treno", title: `Treno ${i}`, date: d, end_date: d, depart_time: `${String(8 + (i % 12)).padStart(2, "0")}:05`, arrive_time: `${String(8 + (i % 12)).padStart(2, "0")}:39`, origin: "", destination: "", origin_city: "Kyoto", destination_city: "Osaka", zona_partenza: "Asia/Tokyo" }
      : { ...hotel, id: 2000 + i, title: `Hotel ${i}`, date: d, end_date: giorno(2 + (i % (giorni - 2))) };
  })];
  v.activities = Array.from({ length: quante }, (_, i) => attivita(5000 + i, `Visita numero ${i}`, giorno(i % giorni), `${String(9 + (i % 11)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`, 34.6 + (i % 20) / 100, 135.4 + (i % 17) / 100));
  return v;
}

// Un viaggio con un po' di tutto: due persone, un treno, una spesa, la valigia, due piani
export function riempi(v: ReturnType<typeof viaggioFinto>) {
  const segno = (tipo: string, chiave: string, valore: string) => ({ tipo, chiave, valore, uid: null });
  v.members.push({ id: 2, uid: "bea", name: "Bea", creatore: false });
  v.bookings.push({ id: 22, type: "treno", title: "Haruka 12", date: "2027-07-18", end_date: "2027-07-18", depart_time: "08:05", arrive_time: "08:39", code: "T1", origin_city: "Osaka", destination_city: "Kyoto", prenotato: false, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" } as never);
  v.checklist = [{ id: 1, text: "Adattatore", done: 0, member_id: null, category: "elettronica" }, { id: 2, text: "Passaporto", done: 1, member_id: 1, category: "documenti" }] as never;
  v.allegati.push({ ...v.allegati[0], id: 81, booking_id: null as never, nome: "assicurazione.pdf", categoria: "assicurazione" as never });
  Object.assign(v.spese, { cambi: { oggi: { JPY: 160 } } });
  v.spese.persone.push({ uid: "bea", name: "Bea" });
  v.spese.spese = [{ id: 1, titolo: "Cena", categoria: "cibo", data: "2027-07-16", importo: 160000, valuta: "JPY", divisione: "uguale", cambio_del: "2027-07-16", creata_da: "io", pagata: true, pagatori: [{ uid: "io", importo: 160000 }], quote: [{ uid: "io", valore: 1, importo: 80000 }, { uid: "bea", valore: 1, importo: 80000 }] }] as never;
  v.segni = [segno("piano", "a", "Primo"), segno("piano", "b", "Con pioggia"), segno("piano", "activities31", "b")];
}

// OpenFreeMap finto: uno stile minuscolo e piastrelle vuote
export async function cartinaFinta(page: Page, lenta = 0) {
  const chieste: string[] = [];
  await page.route((u) => u.hostname === "tiles.openfreemap.org", async (r) => {
    const u = new URL(r.request().url()).pathname; chieste.push(u);
    if (u === "/styles/liberty") return r.fulfill({ json: { version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf", sources: { openmaptiles: { type: "vector", url: "https://tiles.openfreemap.org/planet" } }, layers: [{ id: "background", type: "background", paint: { "background-color": "#fff" } }, { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": "#00f" } }] } });
    if (u === "/planet") return r.fulfill({ json: { tilejson: "3.0.0", tiles: ["https://tiles.openfreemap.org/planet/20270101/{z}/{x}/{y}.pbf"], minzoom: 0, maxzoom: 14 } });
    if (lenta) await new Promise((ok) => setTimeout(ok, lenta));
    return r.fulfill(u.endsWith(".json") ? { json: {} } : { body: Buffer.alloc(0), contentType: "application/x-protobuf" }).catch(() => {});
  });
  return chieste;
}
