// =============================================================
//  ROTTE: IDEE (posti salvati, non ancora nel programma)
//
//  GET    /api/trips/:id/idee  → le idee di un viaggio
//  POST   /api/trips/:id/idee  → salva un posto trovato nella mappa
//  POST   /api/trips/:id/idee/video → legge un video (fotogrammi e voce, o link di YouTube) e restituisce i posti (non salva)
//  DELETE /api/idee/:id        → toglie un'idea (anche quando la metti nel programma)
// =============================================================

import { Router } from "express";
import { tutte, una, rottaElimina } from "../db";
import { coordinate, fotoConsentita } from "../posto";
import { leggiPosti, videoValido } from "../leggi";
import { corpoFile } from "./allegati";
import { puoLeggere } from "./booking";
import { guasto } from "../guasto";

export const ideeRouter = Router();

ideeRouter.get("/trips/:id/idee", async (_req, res) => {
  res.json(await tutte("SELECT * FROM idee WHERE trip_id = ? ORDER BY id", res.locals.viaggio.id));
});

ideeRouter.post("/trips/:id/idee", async (req, res) => {
  const nome = String(req.body.nome ?? "").trim().slice(0, 200);
  const dove = coordinate(req.body.lat, req.body.lng);
  if (!nome || !dove) {
    res.status(400).json({ error: "Manca il nome o la posizione del posto" });
    return;
  }
  const testo = (v: unknown) => String(v ?? "").trim().slice(0, 200) || null;
  // Solo foto di Wikipedia: un indirizzo qualsiasi farebbe sapere a chiunque quando gli altri aprono il viaggio
  const foto = fotoConsentita(req.body.foto);
  const idea = await una(
    "INSERT INTO idee (trip_id, nome, zona, tipo, foto, lat, lng, creata_da, wiki) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *",
    res.locals.viaggio.id, nome, testo(req.body.zona), testo(req.body.tipo), foto, dove.lat, dove.lng, res.locals.utente.uid,
    /^https:\/\/[a-z]+\.wikipedia\.org\/\S{1,400}$/.test(req.body.wiki) ? req.body.wiki : null
  );
  res.status(201).json(idea);
});

// Il corpo è un JSON mandato come file: quelli normali si fermano a 100 KB
ideeRouter.post("/trips/:id/idee/video", corpoFile, async (req, res) => {
  const video = Buffer.isBuffer(req.body) ? videoValido(req.body) : null;
  if (!video) {
    // Il corpo può avere un link che non si può aprire: TikTok e Instagram non danno il video né la descrizione a chi ha solo il link
    const social = Buffer.isBuffer(req.body) && /(tiktok|instagram)\.com/i.test(req.body.toString("utf8", 0, 5000));
    res.status(400).json({ error: social ? "TikTok e Instagram non danno video e descrizione a chi ha solo il link. Apri tutta la descrizione, fai uno screenshot e sceglilo qui. Oppure salva il video e scegli quello" : "Scegli un video o degli screenshot, oppure incolla un link di YouTube o la descrizione" });
    return;
  }
  if (!(await puoLeggere(res))) return;
  try {
    const tappe = await tutte<{ city: string }>("SELECT DISTINCT city FROM stops WHERE trip_id = ? LIMIT 20", res.locals.viaggio.id);
    const posti = await leggiPosti(video, tappe.map((t) => t.city));
    if (!posti) res.status(422).json({ error: "Non sono riuscito a leggerlo. Riprova, o aggiungi la descrizione del post" });
    else if (posti.length === 0) res.status(422).json({ error: "Non ho trovato nomi di posti. Prova a incollare anche la descrizione del post, o uno screenshot dove si legge il nome" });
    else res.json({ posti });
  } catch (err) {
    console.error("Lettura del video:", guasto(err));
    const chiuso = video.link && [400, 403, 404].includes((err as { status?: number }).status ?? 0);
    res.status(502).json({ error: chiuso ? "Non riesco ad aprire questo video di YouTube: controlla che sia pubblico" : "Non sono riuscito a leggerlo. Riprova tra poco" });
  }
});

ideeRouter.delete("/idee/:id", rottaElimina("idee", "Idea non trovata"));
