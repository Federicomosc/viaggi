// I testi si leggono (contrasto 4,5:1; 3:1 se grandi) e i pulsanti si toccano (44 px, o 42 se hanno un vicino attaccato, contando l'area invisibile intorno)
import { expect, test } from "@playwright/test";
import { serverFinto } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" } as object);

// Da eseguire nella pagina
const misura = () => {
  const num = (c: string) => (c.match(/[\d.]+/g) ?? []).map((v, i) => Number(v) * (c.startsWith("color(srgb") && i < 3 ? 255 : 1));
  const lum = ([r, g, b]: number[]) => { const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const radice = document.querySelector("dialog[open]") ?? document.body;
  const chi = (e: Element) => `${e.tagName.toLowerCase()}.${String((e as HTMLElement).className?.baseVal ?? e.className).trim().replace(/\s+/g, ".")} «${(e.textContent || e.getAttribute("aria-label") || e.getAttribute("name") || "").trim().slice(0, 28)}»`;
  const vede = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true } as object);
  const pallidi = new Set<string>(), piccoli = new Set<string>();
  for (const e of radice.querySelectorAll("*")) {
    if (!vede(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    if (e.closest(":disabled,[aria-hidden=true],svg,.maplibregl-map,.vl-scena,.poster")) continue;   // la mappa e le copertine sono foto
    const s = getComputedStyle(e), t = num(s.color);
    let sfondo: number[] | null = null;
    for (let p: Element | null = e; p; p = p.parentElement) {
      const ps = getComputedStyle(p), b = num(ps.backgroundColor);
      if (ps.backgroundImage !== "none" || Number(ps.opacity) < 1) break;   // sopra una foto o una sfumatura si guarda a occhio
      if (b.length === 3 || b[3] === 1) { sfondo = b; break; }
      if (b[3] > 0) break;
    }
    if (!sfondo || (t[3] !== undefined && t[3] < 1)) continue;
    const [a, b] = [lum(t), lum(sfondo)].sort((x, y) => y - x), c = (a + 0.05) / (b + 0.05), px = parseFloat(s.fontSize);
    if (c < (px >= 24 || (px >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) pallidi.add(`${c.toFixed(2)} ${s.color} su rgb(${sfondo.slice(0, 3)}) ${px}px ${chi(e)}`);
  }
  for (const e of radice.querySelectorAll("button,a[href],select,summary,input:not([type=hidden]):not([type=file])")) {
    if (!vede(e) || e.closest("p,.maplibregl-map") || e.matches(".grab")) continue;   // la maniglia è larga tutto lo schermo: 30 px bastano
    const zona = (e.matches("input[type=checkbox],input[type=radio]") && e.closest("label")) || e, r = zona.getBoundingClientRect();
    if (!r.width) continue;
    // l'area vera: quanto lontano dal centro si tocca ancora questo elemento
    const cx = r.x + r.width / 2, cy = r.y + r.height / 2, suo = (x: number, y: number) => { const q = document.elementFromPoint(x, y); return !!q && (zona.contains(q) || q === zona); };
    if (cx < 0 || cx > innerWidth || cy < 23 || cy > innerHeight - 23 || !suo(cx, cy)) continue;
    const ok = (dx: number, dy: number, lato: number) => lato >= 41.5 || (suo(cx + dx * 21, cy + dy * 21) && suo(cx - dx * 21, cy - dy * 21));
    if (!ok(0, 1, r.height) || !ok(1, 0, r.width)) piccoli.add(`${Math.round(r.width)}x${Math.round(r.height)} ${chi(zona)}`);
  }
  return { pallidi: [...pallidi], piccoli: [...piccoli] };
};

const pagine: [string, string[]][] = [
  ["home", []], ["programma", ['.tabs [data-do="go:plan"]']], ["biglietti", ['.tabs [data-do="go:book"]']], ["altro", ['.tabs [data-do="more"]']],
  ["spese", ['.tabs [data-do="more"]', 'dialog [data-do="go:money"]']], ["valigia", ['.tabs [data-do="more"]', 'dialog [data-do="go:bag"]']], ["documenti", ['.tabs [data-do="more"]', 'dialog [data-do="go:docs"]']],
  ["mappa", ['.tabs [data-do="go:map"]']], ["impostazioni", ['.tabs [data-do="more"]', 'dialog [data-do^="settings"]']], ["nuova attività", ['.tabs [data-do="go:plan"]', '[data-do="newact"]']],
  ["nuova prenotazione", ['.tabs [data-do="go:book"]', '[data-do="newbook"]']],
];
for (const tema of ["chiaro", "scuro"]) for (const [nome, passi] of pagine)
  test(`${nome}, ${tema}`, async ({ page }) => {
    await serverFinto(page, { tema });
    await page.goto("/trips/7/panoramica");
    for (const p of passi) await page.locator(p).first().click();
    await page.waitForTimeout(500);
    const righe = new Set<string>(), alto = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < Math.min(alto, 6000); y += 700) {
      await page.evaluate((v) => (document.querySelector("dialog[open]") ?? window).scrollTo(0, v), y);
      const m = await page.evaluate(misura);
      m.pallidi.forEach((x) => righe.add("testo " + x));
      m.piccoli.forEach((x) => righe.add("tocco " + x));
    }
    expect([...righe]).toEqual([]);
  });
