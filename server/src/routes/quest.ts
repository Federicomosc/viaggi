// =============================================================
//  ROTTE: SIDEQUEST (il gioco del viaggio)
//
//  GET  /api/trips/:id/quest          → la partita vista da te. Le missioni degli altri e quelle coperte non escono da qui
//  POST /api/trips/:id/quest          → una mossa: { azione, ... } (le regole in quest.ts); torna la partita dopo la mossa
//  POST /api/trips/:id/quest/prepara  → { citta }: se le missioni di quella città mancano, le scrive Gemini
// =============================================================

import { createHash } from "node:crypto";
import { Router } from "express";
import { esegui, tutte, una } from "../db";
import { guasto } from "../guasto";
import { scriviMissioni } from "../leggi";
import { chiaveCitta, chiaveGemini, missioniDi, type Missione, type Tappa } from "../missioni";
import { avvisaViaggio } from "../notifiche";
import { Regola, gioca, nuova, sistema, vista, type Esito, type Mazzo, type Mossa, type Partita } from "../quest";
import { puoLeggere } from "./booking";

export const questRouter = Router();
const MINIMO = 40;   // sotto, Gemini ha risposto male: non si conserva, e si riprova un'altra volta

type Citta = Mazzo & { gemini: string | null };

// La partita, chi gioca e il mazzo di ogni città del viaggio (una volta sola, anche se ci si torna)
async function leggi(tripId: number) {
  const chi = (await tutte<{ uid: string }>("SELECT uid FROM members WHERE trip_id = ? ORDER BY id", tripId)).map((m) => m.uid);
  const tappe = await tutte<Tappa & { start: string; end: string }>('SELECT city, lat, lng, start, "end" FROM stops WHERE trip_id = ? ORDER BY start, id', tripId);
  const impegni = await tutte<{ id: number; date: string; title: string; category: string }>(
    "SELECT id, date, title, category FROM activities WHERE trip_id = ? AND category IN ('visita', 'cibo') ORDER BY date, time NULLS LAST, id", tripId);
  const salvata = (await una<{ partita: Partita }>("SELECT partita FROM quest WHERE trip_id = ?", tripId))?.partita;
  const p = sistema(salvata ?? nuova(), chi);
  const citta: Citta[] = [];
  for (const t of tappe) {
    const chiave = chiaveCitta(t.city);
    if (!chiave || citta.some((c) => c.chiave === chiave)) continue;
    const gemini = chiaveGemini(t);
    const scritte = gemini ? (await una<{ lista: Missione[] }>("SELECT lista FROM missioni WHERE citta = ?", gemini))?.lista : undefined;
    citta.push({ nome: t.city, chiave, gemini, pronta: !gemini || !!scritte, mazzo: [...missioniDi(t), ...(scritte ?? []).map((m) => ({ ...m, citta: chiave })), ...dalProgramma(chiave, tappe.filter((x) => chiaveCitta(x.city) === chiave), impegni)] });
  }
  if (!citta.length) citta.push({ nome: "", chiave: "", gemini: null, pronta: true, mazzo: missioniDi() });
  for (const c of citta) c.mazzo.push(...p.inventate.filter((m) => !m.citta || m.citta === c.chiave));
  return { p, chi, citta };
}

// Dal programma: una missione per la prima visita e una per il primo pasto di ogni città
function dalProgramma(citta: string, tappe: { start: string; end: string }[], impegni: { id: number; date: string; title: string; category: string }[]): Missione[] {
  const primo = (cat: string) => impegni.find((a) => a.category === cat && tappe.some((t) => a.date >= t.start && a.date <= t.end));
  const visita = primo("visita"), cibo = primo("cibo"), nome = (t: string) => (t.length > 60 ? t.slice(0, 59) + "…" : t);
  return [
    ...(visita ? [{ id: `p${visita.id}`, citta, diff: 2, tipo: "occhi", dal: true, testo: `${nome(visita.title)}: trova l’angolo che nessuno fotografa`, nota: "Una foto sola. Il gruppo deve chiederti dov’eri." }] : []),
    ...(cibo ? [{ id: `p${cibo.id}`, citta, diff: 1, tipo: "gente", dal: true, testo: `${nome(cibo.title)}: fai i complimenti a chi cucina`, nota: "Nella sua lingua, e con la bocca ormai vuota." }] : []),
  ];
}

const vedi = ({ p, chi, citta }: Awaited<ReturnType<typeof leggi>>, io: string, esito?: Esito | null) => vista(p, chi, citta, io, esito);

questRouter.get("/trips/:id/quest", async (_req, res) => {
  res.json(vedi(await leggi(res.locals.viaggio.id), res.locals.utente.uid));
});

questRouter.post("/trips/:id/quest", async (req, res) => {
  const tripId = res.locals.viaggio.id, { uid } = res.locals.utente, mossa: Mossa = req.body ?? {}, { p, chi, citta } = await leggi(tripId);
  const dove = citta.find((c) => c.chiave === mossa.citta) ?? citta[0];
  try {
    const esito = gioca(p, uid, chi, mossa, dove.mazzo, mossa.citta ? dove.chiave : "");
    await esegui("INSERT INTO quest (trip_id, partita) VALUES (?, ?::jsonb) ON CONFLICT (trip_id) DO UPDATE SET partita = EXCLUDED.partita", tripId, JSON.stringify(p));
    // La missione non si racconta nella notifica: è segreta, e lo schermo bloccato lo vede chiunque
    const cosa = mossa.azione === "abilita" && { passa: "ti ha passato una missione segreta", coppia: "vuole fare una missione con te" }[String(mossa.carta)];
    if (cosa) await avvisaViaggio(tripId, uid, cosa, `/trips/${tripId}/sidequest`, String(mossa.con));
    res.json(vedi(await leggi(tripId), uid, esito));
  } catch (e) {
    if (!(e instanceof Regola)) throw e;
    res.status(e.status).json({ error: e.message });
  }
});

questRouter.post("/trips/:id/quest/prepara", async (req, res) => {
  const tripId = res.locals.viaggio.id, dove = (await leggi(tripId)).citta.find((c) => c.chiave === req.body?.citta);
  if (!dove) return void res.status(400).json({ error: "Questa città non è nel viaggio" });
  if (dove.gemini && !dove.pronta) {
    if (!(await puoLeggere(res))) return;
    try {
      // shortcut: due telefoni nello stesso momento la chiedono due volte, e vale la prima; se pesa, segnare prima chi la sta scrivendo
      const lista = await scriviMissioni(dove.nome, dove.gemini.split("|")[1], "x" + createHash("sha256").update(dove.gemini).digest("hex").slice(0, 8));
      if (!lista || lista.length < MINIMO) return void res.status(422).json({ error: "Non sono riuscito a scrivere le missioni di questa città" });
      await esegui("INSERT INTO missioni (citta, lista) VALUES (?, ?::jsonb) ON CONFLICT (citta) DO NOTHING", dove.gemini, JSON.stringify(lista));
    } catch (err) {
      console.error("Missioni di una città:", guasto(err));
      return void res.status(502).json({ error: "Non sono riuscito a scrivere le missioni di questa città. Riprovo più tardi" });
    }
  }
  res.json(vedi(await leggi(tripId), res.locals.utente.uid));
});
