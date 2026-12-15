// La guida di una città, per la sua pagina (components/PaginaCitta.tsx).
// Prima Wikivoyage in italiano (la guida di viaggio sorella di Wikipedia: "Come spostarsi",
// "Cosa vedere", "Dove mangiare"...); se la città lì non c'è, Wikipedia in italiano;
// se anche quella dice poco (es. Hakone), Wikivoyage in inglese, con i titoli dei capitoli tradotti.
// Gratis, senza chiave, testi con licenza CC BY-SA: la pagina deve dire da dove vengono.

export type Blocco = { titolo: string } | { testo: string };
export type Sezione = { titolo: string; blocchi: Blocco[] };
export type Guida = { titolo: string; fonte: "Wikivoyage" | "Wikipedia"; inglese: boolean; url: string; intro: string[]; sezioni: Sezione[]; foto: string[] };

// I capitoli fissi di Wikivoyage in inglese, con il loro nome in italiano
const IN_ITALIANO: Record<string, string> = {
  Understand: "Da sapere", "Get in": "Come arrivare", "Get around": "Come spostarsi", See: "Cosa vedere",
  Do: "Cosa fare", Buy: "Acquisti", Eat: "Dove mangiare", Drink: "Locali", Sleep: "Dove alloggiare",
  Connect: "Come restare in contatto", "Stay safe": "Sicurezza", "Stay healthy": "Salute", Cope: "Informazioni utili",
  Talk: "Lingua", Learn: "Imparare", "Go next": "Nei dintorni", Districts: "Quartieri", Orientation: "Come orientarsi",
};

// Capitoli che in una guida di viaggio non servono (sono di Wikipedia: fonti, link, burocrazia)
const SALTA = /^(note|bibliografia|voci correlate|altri progetti|collegamenti esterni|galleria|amministrazione|gemellaggi|onorificenze|riconoscimenti|sport)/i;

// Il testo semplice di MediaWiki ("== Cosa vedere ==\n...\n=== Templi ===\n...") diviso in capitoli.
// Prima del primo "== ... ==" c'è l'introduzione. I "=== ... ===" diventano titoletti dentro il capitolo.
export function dividi(testo: string): { intro: string[]; sezioni: Sezione[] } {
  const intro: string[] = [];
  const sezioni: Sezione[] = [];
  for (const riga of testo.split("\n").map((r) => r.trim()).filter(Boolean)) {
    const titolo = riga.match(/^(=+)\s*(.*?)\s*=+$/);
    if (titolo?.[1].length === 2) sezioni.push({ titolo: titolo[2], blocchi: [] });
    else if (titolo) sezioni.at(-1)?.blocchi.push({ titolo: titolo[2] });
    else if (sezioni.length) sezioni.at(-1)!.blocchi.push({ testo: riga });
    else intro.push(riga);
  }
  return {
    intro,
    // via i capitoli inutili e quelli vuoti (solo titoletti, nessun testo)
    sezioni: sezioni.filter((s) => !SALTA.test(s.titolo) && s.blocchi.some((b) => "testo" in b)),
  };
}

type Pagina = { title: string; missing?: string; extract?: string };

async function testo(sito: string, nome: string): Promise<Pagina | null> {
  const r = await fetch(
    `https://${sito}/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts&explaintext=1&exsectionformat=wiki&titles=${encodeURIComponent(nome)}`,
    { signal: AbortSignal.timeout(10000) },
  );
  const p = Object.values(((await r.json()).query?.pages ?? {}) as Record<string, Pagina>)[0];
  return p && !("missing" in p) && (p.extract?.length ?? 0) > 300 ? p : null;
}

// Le foto della pagina della guida (Wikimedia Commons), larghe 800: niente disegni (.svg),
// cartine, loghi, icone, né foto piccole o strette e lunghe. Al massimo 12.
const NON_FOTO = /map|mappa|karte|plan|logo|icon|flag|bandiera|stemma|banner|star|stella|commons-|\.svg|\.gif/i;
type Immagine = { title: string; imageinfo?: { thumburl?: string; width: number; height: number }[] };
export function soloFoto(immagini: Immagine[]): string[] {
  return immagini
    .filter((i) => !NON_FOTO.test(i.title))
    .map((i) => i.imageinfo?.[0])
    .filter((f) => f?.thumburl && f.width >= 600 && f.width / f.height > 0.6 && f.width / f.height < 2.2)
    .map((f) => f!.thumburl!)
    .slice(0, 12);
}
async function fotoDi(sito: string, titolo: string): Promise<string[]> {
  try {
    const r = await fetch(
      `https://${sito}/w/api.php?action=query&format=json&origin=*&generator=images&gimlimit=50&prop=imageinfo&iiprop=url|size&iiurlwidth=800&titles=${encodeURIComponent(titolo)}`,
      { signal: AbortSignal.timeout(10000) },
    );
    return soloFoto(Object.values(((await r.json()).query?.pages ?? {}) as Record<string, Immagine>));
  } catch {
    return [];   // senza foto la guida va bene lo stesso
  }
}

// null = né Wikivoyage né Wikipedia conoscono la città (o non rispondono)
export async function guidaCitta(nome: string): Promise<Guida | null> {
  const guida = async (sito: string, fonte: Guida["fonte"], inglese = false, titolo = nome): Promise<Guida | null> => {
    const p = await testo(sito, titolo);
    if (!p) return null;
    const { intro, sezioni } = dividi(p.extract!);
    if (inglese) for (const s of sezioni) s.titolo = IN_ITALIANO[s.titolo] ?? s.titolo;
    return { titolo: p.title, fonte, inglese, url: `https://${sito}/wiki/${encodeURIComponent(p.title)}`, intro, sezioni, foto: await fotoDi(sito, p.title) };
  };
  // Il nome esatto non c'è (es. "Kawaguchiko"): il primo risultato della ricerca su Wikivoyage ("Lago Kawaguchi")
  const cercata = async () => {
    const r = await fetch(
      `https://it.wikivoyage.org/w/api.php?action=query&format=json&origin=*&list=search&srlimit=1&srsearch=${encodeURIComponent(nome)}`,
      { signal: AbortSignal.timeout(10000) },
    );
    const titolo: string | undefined = (await r.json()).query?.search?.[0]?.title;
    return titolo ? guida("it.wikivoyage.org", "Wikivoyage", false, titolo) : null;
  };
  try {
    const wikipedia = (await guida("it.wikivoyage.org", "Wikivoyage")) ?? (await cercata()) ?? (await guida("it.wikipedia.org", "Wikipedia"));
    if (wikipedia && (wikipedia.fonte === "Wikivoyage" || wikipedia.sezioni.length >= 3)) return wikipedia;
    // In italiano poco o niente: la guida in inglese, se c'è; se no quel poco che c'era
    return (await guida("en.wikivoyage.org", "Wikivoyage", true)) ?? wikipedia;
  } catch {
    return null;
  }
}
