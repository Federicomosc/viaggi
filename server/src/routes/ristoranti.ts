// =============================================================
//  ROTTE: RISTORANTI IN GIAPPONE (Hot Pepper Gourmet, di Recruit)
//
//  GET /api/ristoranti?lat=..&lng=..&raggio=1-5&genere=G014
//    → { shop: [...] } i locali intorno a quel punto, con foto, tipo di cucina, prezzo e lettura del nome.
//    I 300 più consigliati da Hot Pepper (order=4), non i più vicini.
//    raggio: 1 = 300 m, 2 = 500 m, 3 = 1 km, 4 = 2 km, 5 = 3 km. genere: es. G014 = caffè e dolci.
//
//  Passa dal server perché la chiave (HOTPEPPER_KEY) non deve finire nel telefono.
//  Gratis, solo Giappone. Le regole chiedono la scritta "Powered by ホットペッパー Webサービス"
//  dove si mostrano i risultati: la mette la mappa.
// =============================================================

import { Router } from "express";
import { coordinate } from "../posto";

export const ristorantiRouter = Router();

// Quello che si usa della risposta di Hot Pepper: ogni voce può mancare
type Nome = { name?: string; code?: string; average?: string };
type Ristorante = Partial<Record<"name" | "name_kana" | "address" | "open" | "close" | "access" | "mobile_access" | "card" | "non_smoking" | "english", string>> &
  { lat?: number; lng?: number; genre?: Nome; budget?: Nome; photo?: { pc?: { l?: string } }; urls?: { pc?: string } };

ristorantiRouter.get("/ristoranti", async (req, res) => {
  const chiave = process.env.HOTPEPPER_KEY;
  const dove = coordinate(req.query.lat, req.query.lng);
  if (!chiave) return void res.status(503).json({ error: "Manca HOTPEPPER_KEY" });
  if (!dove) return void res.status(400).json({ error: "Posizione non valida" });

  const raggio = Math.min(5, Math.max(1, Math.round(Number(req.query.raggio)) || 3));
  const genere = /^G\d{3}$/.test(String(req.query.genere)) ? `&genre=${req.query.genere}` : "";
  try {
    // Ne dà 100 per volta: tre pagine insieme, e ne basta una che risponda
    const pagine = await Promise.allSettled([1, 101, 201].map(async (da) => {
      const r = await fetch(
        `https://webservice.recruit.co.jp/hotpepper/gourmet/v1/?key=${chiave}&lat=${dove.lat}&lng=${dove.lng}&range=${raggio}${genere}&order=4&count=100&start=${da}&format=json`,
        { signal: AbortSignal.timeout(8000) }
      );
      return ((await r.json()).results?.shop ?? []) as Ristorante[];
    }));
    if (pagine.every((p) => p.status === "rejected")) throw new Error("Nessuna pagina");
    const shop = pagine.flatMap((p) => (p.status === "fulfilled" ? p.value : []));
    // Solo quello che serve all'app (non la chiave, non i dati che non mostriamo)
    res.json({
      shop: shop.map((s) => ({
        name: s.name, name_kana: s.name_kana, lat: s.lat, lng: s.lng,
        genre: s.genre?.code ?? null, budget: s.budget?.name || s.budget?.average || null,
        foto: s.photo?.pc?.l ?? null,
        // Per la pagina del locale (testi in giapponese: li traduce l'app)
        address: s.address ?? null, open: s.open ?? null, close: s.close ?? null,
        access: s.mobile_access || s.access || null, card: s.card ?? null, non_smoking: s.non_smoking ?? null,
        english: s.english ?? null, url: s.urls?.pc ?? null,
      })),
    });
  } catch {
    res.status(502).json({ error: "Hot Pepper non risponde" });
  }
});
