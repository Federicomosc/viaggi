// Le misure dello schermo e del testo, e quanto si tocca davvero. Tre ingrandimenti diversi, che non vanno confusi:
//  - testo: cambia solo la dimensione di base (html{font-size}), come la «dimensione carattere» di Chrome e Android
//  - zoom: ingrandisce tutto, cioè lo schermo diventa più piccolo: 1440 al 200% = 720 px, 1280 al 400% = 320×256
//  - le impostazioni di accessibilità del telefono: qui non si possono provare (doc/qualita/collaudo-e-rilascio.md, parte 4)
// Quello che si guarda e quello che si salta finisce in test-results/grafica/*.json: i numeri del registro vengono da lì
import { expect, test, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { serverFinto, viaggioPieno } from "./finto.ts";

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" } as object);
const js = (page: Page, codice: string) => page.evaluate((c) => (0, eval)(c), codice);
const scrivi = (nome: string, cosa: unknown) => { mkdirSync("test-results/grafica", { recursive: true }); writeFileSync(`test-results/grafica/${nome.replace(/[^\w-]+/g, "-")}.json`, JSON.stringify(cosa, null, 1)); };
const NOMI = { home: "panoramica", plan: "programma", map: "mappa", book: "biglietti", money: "spese", bag: "valigia", docs: "documenti", quest: "sidequest" };

async function apri(page: Page, tema = "chiaro") {
  const f = await serverFinto(page, { tema }), v = f.viaggio;
  Object.assign(v.trip, { name: "Autunno in Giappone con gli zii 京都・大阪の秋の旅" });
  v.stops[1].city = "京都駅八条口 Kawaguchiko-Fujiyoshida";
  v.bookings.push({ id: 22, type: "treno", title: "Limited Express Fuji Excursion 特急富士回遊", date: "2027-07-18", end_date: "2027-07-18", depart_time: "08:05", arrive_time: "08:39", code: "LUNGHISSIMO-1234567890", origin_city: "Shin-Fujikawaguchikomachi", destination_city: "京都駅 八条口", prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" } as never);
  Object.assign(v.activities[0], { title: "Donaudampfschifffahrtsgesellschaftskapitän 伏見稲荷大社の千本鳥居", place: "大阪府大阪市中央区大阪城1丁目1番1号" });
  v.checklist = [{ id: 1, text: "Adattatore universale per le prese giapponesi 変換プラグ", done: 0, member_id: null, category: "elettronica" }] as never;
  v.allegati[0].nome = "carta-imbarco-con-un-nome-molto-molto-lungo-搭乗券.pdf";
  v.spese.spese = [{ id: 1, titolo: "Cena kaiseki 懐石料理 con vista sul fiume", categoria: "cibo", data: "2027-07-16", importo: 160000, valuta: "JPY", divisione: "uguale", cambio_del: "2027-07-16", creata_da: "io", pagata: true, pagatori: [{ uid: "io", importo: 160000 }], quote: [{ uid: "io", valore: 1, importo: 160000 }] }] as never;
  // SideQuest con tutto quello che ci può stare: la carta scoperta con la frase, l'imprevisto, una da parte e una compiuta
  const carta = (id: string) => ({ id, citta: "osaka", diff: 5, tipo: "lingua", testo: "Donaudampfschifffahrtsgesellschaftskapitän: dillo tre volte davanti a un tempio", nota: "Senza ridere, e con chi passa che ti guarda.", frase: ["伏見稲荷大社の千本鳥居はどこですか", "Fushimi-inari-taisha no senbon-torii wa doko desu ka", "Dov’è il sentiero dei mille portali?"], lingua: "ja-JP" });
  f.gioca("io");
  Object.assign(f.quest!, { mani: { io: { m: carta("a"), evento: "oro", doppio: true } }, sospese: [{ m: carta("b"), di: "io" }], fatte: [{ m: carta("c"), di: "io", punti: 260, a: ["io"] }] });
  await page.clock.install({ time: new Date("2027-07-10T09:00:00+02:00") });
  await page.goto("/trips/7/panoramica");
  await page.locator(".stage").waitFor();
  return f;
}
const ferma = (page: Page) => page.clock.runFor(600);
const vai = async (page: Page, p: string) => { await js(page, `modal.open&&close();go('${p}',true);scrollTo(0,0)`); if (p === "quest") await page.locator(".qs-tavolo").waitFor(); if (p === "map") await page.locator(".mp-testa h2").waitFor();   // la mappa vera, non «Apro la mappa…»
  await ferma(page); };

// Da eseguire nella pagina: il testo tagliato da un contenitore che non scorre, quello coperto da altro, e quello che esce dallo schermo
const testi = (dove: string) => {
  const guai: string[] = [], largo = document.documentElement.clientWidth, modale = document.querySelector("dialog[open]"), radice = modale ?? document.body;
  const visti: { e: Element; r: DOMRect[] }[] = [];
  const conto = { testi: 0, coi_puntini: 0, dietro_la_barra: 0, disegni: 0 };
  const chi = (e: Element) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").trim().replace(/\s+/g, ".")} «${(e.textContent ?? "").trim().slice(0, 34)}»`;
  if (document.documentElement.scrollWidth > largo + 1) guai.push(`${dove}: la pagina è larga ${document.documentElement.scrollWidth} su ${largo}`);
  if (modale && modale.scrollWidth > modale.clientWidth + 1) guai.push(`${dove}: la finestra è larga ${modale.scrollWidth} su ${modale.clientWidth}`);
  const inStriscia = (e: Element | null): boolean => !!e && e !== document.body && (["auto", "scroll", "hidden", "clip"].includes(getComputedStyle(e).overflowX) || inStriscia(e.parentElement));
  if (!modale) for (const b of document.querySelectorAll<HTMLElement>("#app button,#app a,#app input")) {
    const r = b.getBoundingClientRect();
    if (r.width && getComputedStyle(b).visibility !== "hidden" && (r.right > largo + 1 || r.left < -1) && !inStriscia(b.parentElement)) guai.push(`${dove}: comando fuori dallo schermo ${b.dataset.do ?? b.tagName}`);
  }
  for (const v of document.querySelectorAll<HTMLElement>(".tabs .navitem")) if (v.getBoundingClientRect().width && parseFloat(getComputedStyle(v).fontSize) < 12) guai.push(`${dove}: voce «${v.textContent!.trim()}» sotto i 12 px`);
  for (const e of radice.querySelectorAll<HTMLElement>("*")) {
    const nodi = [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim());
    if (!nodi.length || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true } as object) || (!modale && e.closest("dialog"))) continue;
    if (e.closest("svg,.maplibregl-map,option") || (e.closest("#geo") && document.querySelector("#geo .globo"))) { conto.disegni++; continue; }   // figure, la mappa che dispone da sola i nomi, e i suoi crediti quando al suo posto c'è il globo
    if (getComputedStyle(e).clipPath === "inset(50%)") continue;   // scritto solo per chi usa la voce: a schermo non c'è
    conto.testi++;
    const riquadri = nodi.flatMap((n) => { const r = document.createRange(); r.selectNodeContents(n); const riga = parseFloat(getComputedStyle(e).lineHeight); return [...r.getClientRects()].map((q) => { const t = Math.max(0, (q.height - riga) / 2 || 0); return new DOMRect(q.x, q.y + t, q.width, q.height - 2 * t); }); }).filter((r) => r.width > 1 && r.height > 1);
    if (!riquadri.length) continue;
    if (/^[A-Z]{3}$/.test(e.textContent!.trim()) && new Set(riquadri.map((r) => Math.round(r.top))).size > 1) guai.push(`${dove}: sigla spezzata ${chi(e)}`);
    const s = [Math.min(...riquadri.map((r) => r.left)), Math.min(...riquadri.map((r) => r.top)), Math.max(...riquadri.map((r) => r.right)), Math.max(...riquadri.map((r) => r.bottom))];
    let scorre = false, puntini = false;
    for (let p: HTMLElement | null = e; p && p !== document.body; p = p.parentElement) {
      const c = getComputedStyle(p), b = p.getBoundingClientRect(), x = c.overflowX, y = c.overflowY;
      if (c.textOverflow === "ellipsis" || c.webkitLineClamp !== "none") puntini = true;
      const sagoma = (c.maskImage || "none") !== "none", nascondeX = sagoma || ["hidden", "clip"].includes(x), nascondeY = !p.matches(".mp-corpo") && (sagoma || ["hidden", "clip"].includes(y));   // una sagoma taglia come un bordo; il pannello della mappa a metà si tira su, e allora scorre
      if (!scorre && !puntini) {
        if (nascondeX && (s[2] > b.right + 2 || s[0] < b.left - 2)) guai.push(`${dove}: tagliato di lato ${chi(e)} da ${chi(p).split(" «")[0]} (${Math.round(Math.max(s[2] - b.right, b.left - s[0]))} px)`);
        if (nascondeY && (s[3] > b.bottom + 3 || s[1] < b.top - 3)) guai.push(`${dove}: tagliato in altezza ${chi(e)} da ${chi(p).split(" «")[0]} (${Math.round(Math.max(s[3] - b.bottom, b.top - s[1]))} px)`);
      }
      if (p.matches(".mp-pannello,.mp-corpo") || ["auto", "scroll"].includes(x) || (["auto", "scroll"].includes(y) && p !== modale)) scorre = true;
      if (p === modale) break;
    }
    if (puntini) conto.coi_puntini++;   // scelto: finisce con «…» e il testo intero sta nella scheda che si apre
    if (!scorre && !puntini && (s[2] > largo + 2 || s[0] < -2)) guai.push(`${dove}: esce dallo schermo ${chi(e)} (${Math.round(s[0])}–${Math.round(s[2])} su ${largo})`);
    // Coperto: al centro di una riga di testo c'è un elemento che non c'entra
    if (puntini) continue;
    if (!scorre) visti.push({ e, r: riquadri });
    const r = riquadri[0], x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (x < 0 || x > largo || y < 0 || y > innerHeight) continue;
    const sopra = document.elementFromPoint(x, y);
    if (!sopra || sopra === e || e.contains(sopra) || sopra.contains(e)) continue;
    if (getComputedStyle(e).pointerEvents === "none") continue;   // i messaggi lasciano passare il tocco: non si vede da qui
    const fissa = (q: Element | null): boolean => !!q && !q.contains(e) && (["sticky", "fixed"].includes(getComputedStyle(q).position) || fissa(q.parentElement));
    if (fissa(sopra)) { conto.dietro_la_barra++; continue; }   // sotto una barra fissa: basta scorrere, e la prova scorre
    if (getComputedStyle(sopra).opacity === "0" || (sopra.matches("input") && sopra.closest("label")?.contains(e))) continue;   // la casella invisibile stesa sulla sua etichetta
    const comune = [...document.elementsFromPoint(x, y)].includes(e), fondo = getComputedStyle(sopra), vuoto = ["rgba(0, 0, 0, 0)", "transparent"].includes(fondo.backgroundColor) && fondo.backgroundImage === "none";
    if (!comune || !vuoto || (sopra.textContent ?? "").trim()) guai.push(`${dove}: ${chi(e)} coperto da ${chi(sopra)}`);
  }
  // Due testi uno sopra l'altro. Le barre fisse e le finestre stanno su un altro piano; i timbri sono figure
  const piano = (e: Element | null): Element | null => !e || ["fixed", "sticky", "absolute"].includes(getComputedStyle(e).position) ? e : piano(e.parentElement);
  const piani = visti.map((v) => piano(v.e));
  for (let i = 0; i < visti.length; i++) for (let j = i + 1; j < visti.length; j++) {
    const a = visti[i], b = visti[j];
    if (piani[i] !== piani[j] || a.e.contains(b.e) || b.e.contains(a.e)) continue;
    if (a.r.some((p) => b.r.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 5))) guai.push(`${dove}: ${chi(a.e)} sopra ${chi(b.e)}`);
  }
  return { guai: [...new Set(guai)], conto };
};

const FINESTRE: [string, string, string][] = [
  ["home", "settings('viaggio')", "impostazioni"], ["home", "prontoUI()", "pronto senza rete"], ["home", "uscita(true)", "uscire ovunque"], ["home", "datiUI()", "dove vanno i dati"], ["plan", "activityForm(T.activities[0])", "attività"],
  ["book", "bookingForm(T.books[0])", "prenotazione"], ["book", "fai({dataset:{do:'ticket:22'}})", "biglietto"], ["money", "moneyForm(T.money[0])", "spesa"], ["home", "fai({dataset:{do:'more'}})", "altro"],
];
for (const [w, h, testo, come] of [
  [320, 640, 1, ""], [320, 640, 2, "testo al 200%"], [360, 800, 1, ""], [390, 844, 1, ""], [390, 844, 2, "testo al 200%"], [768, 1024, 1, ""], [844, 390, 1, "di lato"], [1440, 940, 1, ""],
  [720, 470, 1, "1440 con zoom 200%"], [320, 256, 1, "1280 con zoom 400%"],
] as const)
  test(`${w}×${h}${come && ", " + come}: niente testo tagliato, coperto o fuori dallo schermo, neanche nelle finestre`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await apri(page);
    if (testo > 1) await page.addStyleTag({ content: `html{font-size:${testo * 100}%}` });
    expect(await js(page, "parseFloat(getComputedStyle(document.documentElement).fontSize)")).toBe(16 * testo);
    const guai = new Set<string>(), conti: Record<string, unknown> = {};
    const guarda = async (nome: string) => {
      const alto = await page.evaluate(() => (document.querySelector("dialog[open]") ?? document.documentElement).scrollHeight);
      for (let y = 0; y < Math.min(alto, 9000); y += Math.max(160, h - 190)) {
        await page.evaluate((v) => (document.querySelector("dialog[open]") ?? window).scrollTo(0, v), y);
        const r = await page.evaluate(testi, nome);
        r.guai.forEach((g) => guai.add(g));
        conti[nome] = r.conto;
      }
    };
    if (testo > 1) {   // le voci della barra crescono quanto il resto, si toccano tutte e «Altro» resta raggiungibile (UI-08)
      const voci = await page.locator(".tabs .navitem").evaluateAll((l) => l.map((v) => { const r = v.getBoundingClientRect(); return { px: parseFloat(getComputedStyle(v).fontSize), dentro: r.bottom <= innerHeight && r.height >= 44 && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(".navitem") === v }; }));
      expect(voci).toHaveLength(5);
      for (const v of voci) { expect(v.px).toBeGreaterThanOrEqual(12.64 * testo - 0.1); expect(v.dentro).toBe(true); }
    }
    for (const [p, nome] of Object.entries(NOMI)) { await vai(page, p); await guarda(nome); }
    for (const [p, codice, nome] of FINESTRE) { await vai(page, p); await js(page, codice); await ferma(page); await expect(page.locator("dialog[open]"), nome).toBeVisible(); await guarda("finestra " + nome); }
    // La striscia senza rete e un «Annulla» insieme, sul Programma
    await vai(page, "plan");
    await page.route("**/api/**", (r) => r.abort());
    await js(page, "upsert('activities',{...get('activities','31'),name:'Dotonbori di sera'},'Fatto');fai({dataset:{do:'remove:books:21'}})");
    await expect(page.locator("#offline")).toContainText("da inviare");
    await expect(page.locator("#annulla .recover")).toBeVisible();
    await guarda("programma senza rete");
    for (const q of ["#offline button", "#annulla .recover"]) await page.locator(q).first().click({ trial: true });
    scrivi(`testi-${w}x${h}-${testo}`, { guai: [...guai], conti });
    expect([...guai]).toEqual([]);
  });

test("con la tastiera aperta il campo in cui scrivi e «Salva» si raggiungono", async ({ page }) => {
  for (const [w, h] of [[320, 300], [390, 430]]) {   // quello che resta dello schermo sopra la tastiera
    await page.setViewportSize({ width: w, height: h });
    await apri(page);
    await vai(page, "plan");
    await js(page, "activityForm(T.activities[0])");
    for (const c of await page.locator("dialog input:not([type=hidden]):visible, dialog select:visible, dialog textarea:visible").all()) {
      await c.focus();
      const dove = await c.evaluate((e) => { const r = e.getBoundingClientRect(), x = r.left + Math.min(r.width / 2, 40), y = r.top + r.height / 2, q = document.elementFromPoint(x, y); return { nome: e.getAttribute("name"), dentro: r.top >= 0 && r.bottom <= innerHeight + 1, libero: !!q && (q === e || !!e.closest("label")?.contains(q)) }; });
      expect(dove, `${w}×${h}`).toMatchObject({ dentro: true, libero: true });
    }
    await page.locator("dialog button.redbtn").last().click({ trial: true });
    await page.unrouteAll();
  }
});

// Quanto si tocca davvero. La richiesta di Kippu è 44×44; la soglia AA di WCAG 2.2 (2.5.8) è 24×24 e vale anche per le eccezioni
const tocchi = (dove: string) => {
  const radice = document.querySelector("dialog[open]") ?? document.body, misurati: { chi: string; w: number; h: number; eccezione: string }[] = [], salti = { nascosti: 0, coperti: [] as string[] };
  for (const e of radice.querySelectorAll<HTMLElement>("button,a[href],select,summary,textarea,[role=button],[tabindex='0'],input:not([type=hidden]):not([type=file])")) {
    if (!document.querySelector("dialog[open]") && e.closest("dialog")) continue;
    if (!e.checkVisibility({ visibilityProperty: true } as object) || e.closest("[inert]") || (e as HTMLButtonElement).disabled) { salti.nascosti++; continue; }
    const zona = (e.matches("input[type=checkbox],input[type=radio]") && (e.closest("label") as HTMLElement)) || e;
    zona.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });   // anche dentro le strisce che scorrono
    const r = zona.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    if (!r.width || !r.height) { salti.nascosti++; continue; }
    const suo = (a: number, b: number) => { const q = document.elementFromPoint(a, b); return !!q && (zona === q || zona.contains(q)); };
    if (!suo(x, y)) { salti.coperti.push(e.dataset.do ?? e.className); continue; }
    // Dal centro si va avanti a mezzi pixel finché risponde lui: conta l'area invisibile intorno, e quella che un vicino gli toglie
    const lungo = (dx: number, dy: number) => { let k = 0; while (k < 23 && suo(x + dx * (k + 0.5), y + dy * (k + 0.5))) k += 0.5; const bordo = (dx ? r.width : r.height) / 2; return k < bordo && bordo - k <= 1 ? bordo : k; };   // arrivato al bordo del riquadro: vale il bordo vero, non l'ultimo passo
    const eccezione = e.closest("p,small,.note") && e.tagName === "A" ? "link dentro una frase" : e.matches(".grab,.mp-maniglia") ? "maniglia" : e.closest(".maplibregl-ctrl-attrib") || e.closest(".mapcredit,.crediti") ? "crediti della mappa" : innerWidth <= 320 && e.matches(".daytile") ? "calendario del mese: sette colonne in 320 px" : "";
    misurati.push({ chi: `${dove}: ${e.dataset.do ?? e.getAttribute("name") ?? e.className} «${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 24)}»`, w: lungo(1, 0) + lungo(-1, 0), h: lungo(0, 1) + lungo(0, -1), eccezione });
  }
  return { misurati, salti };
};
for (const [w, h] of [[390, 844], [320, 640], [844, 390]])
  test(`${w}×${h}: ogni comando risponde su almeno 44×44 px, le eccezioni su 24×24`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await apri(page);
    const visti = new Map<string, { w: number; h: number; eccezione: string }>(), salti: Record<string, object> = {};
    const guarda = async (nome: string) => {
      const r = await page.evaluate(tocchi, nome);
      for (const m of r.misurati) visti.set(m.chi, m);
      salti[nome] = r.salti;
    };
    for (const [p, nome] of Object.entries(NOMI)) { await vai(page, p); await guarda(nome); }
    for (const [p, codice, nome] of FINESTRE) { await vai(page, p); await js(page, codice); await ferma(page); await guarda("finestra " + nome); }
    const TOLLERANZA = 0.5;   // il passo della misura
    const tutti = [...visti], sotto = tutti.filter(([, m]) => Math.min(m.w, m.h) < (m.eccezione ? 24 : 44) - TOLLERANZA).map(([k, m]) => `${k} ${m.w}×${m.h}${m.eccezione && " (" + m.eccezione + ")"}`);
    scrivi(`tocchi-${w}x${h}`, { esaminati: tutti.length, eccezioni: tutti.filter(([, m]) => m.eccezione).map(([k, m]) => `${k} ${m.w}×${m.h} (${m.eccezione})`), sotto, sotto24: tutti.filter(([, m]) => Math.min(m.w, m.h) < 23.5).length, saltati: salti });
    expect(tutti.length).toBeGreaterThan(80);
    expect(sotto).toEqual([]);
  });

test("con meno movimento le frecce scorrono subito, e si vede che hanno scorso", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await apri(page);
  const gesti: { do: string; come: unknown; mosso: number }[] = [];
  for (const p of Object.keys(NOMI)) {
    await vai(page, p);
    gesti.push(...await page.evaluate(() => {
      const visti: { do: string; come: unknown; mosso: number }[] = [];
      for (const nome of ["scrollBy", "scrollTo", "scrollIntoView"] as const) {
        const vera = Element.prototype[nome] as (...a: unknown[]) => void;
        Element.prototype[nome] = function (this: Element, ...a: unknown[]) {
          const contenitore = nome === "scrollIntoView" ? this.parentElement! : this, prima = contenitore.scrollLeft + contenitore.scrollTop;
          vera.apply(this, a);
          visti.push({ do: nome, come: (a[0] as ScrollToOptions)?.behavior, mosso: Math.abs(contenitore.scrollLeft + contenitore.scrollTop - prima) });
        } as never;
      }
      document.querySelectorAll<HTMLElement>('[data-do="next"],[data-do="prev"]').forEach((b) => b.click());
      return visti;
    }));
  }
  scrivi("movimento", gesti);
  expect(gesti.filter((g) => g.mosso > 0).length, "nessun gesto osservato: la prova non dimostra niente").toBeGreaterThan(0);
  expect(gesti.filter((g) => g.come === "smooth")).toEqual([]);
});

test("solo tastiera: si attraversa ogni pagina, il contorno si vede sempre e non finisce sotto una barra", async ({ page }) => {
  await apri(page);
  const guai: string[] = [];
  let visti = 0;
  for (const [p, nome] of Object.entries(NOMI)) {
    await vai(page, p);
    await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus(); });
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press("Tab");
      const r = await page.evaluate(() => {
        const e = document.activeElement as HTMLElement | null;
        if (!e || e === document.body) return null;
        const b = e.getBoundingClientRect(), x = Math.min(Math.max(b.left + b.width / 2, 1), innerWidth - 1), y = b.top + b.height / 2, q = document.elementFromPoint(x, y);
        const segnato = (q: Element) => { const c = getComputedStyle(q); return c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2; }, contorno = segnato(e) || (e.matches("textarea,input") && segnato(e.parentElement!)) || !!e.closest(".maplibregl-map");
        return { chi: `${e.dataset.do ?? e.tagName} «${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 20)}»`, contorno, visibile: y >= 0 && y <= innerHeight && (!q || q === e || e.contains(q) || q.contains(e)) };
      });
      if (!r) break;
      visti++;
      if (!r.contorno) guai.push(`${nome}: contorno assente su ${r.chi}`);
      if (!r.visibile) guai.push(`${nome}: ${r.chi} col fuoco ma nascosto`);
    }
  }
  scrivi("tastiera", { visti, guai });
  expect(visti).toBeGreaterThan(60);
  expect([...new Set(guai)]).toEqual([]);
});

// Era fuori posto dappertutto, non solo in Safari: appoggiata al nome, a metà riga
for (const w of [390, 1440]) test(`togliere un compagno: la × sta al bordo destro della riga (${w} px)`, async ({ page }) => {
  await page.setViewportSize({ width: w, height: 844 });
  const f = await serverFinto(page);
  f.viaggio.members.push({ id: 2, uid: "bea", name: "Bea", creatore: false });
  await page.goto("/trips/7/panoramica");
  await page.locator(".stage").waitFor();
  await js(page, "settings('viaggio')");
  const x = page.locator('[data-do="togli:2"]');
  await x.scrollIntoViewIfNeeded();
  expect(await x.evaluate((e) => { const riga = e.parentElement!; return Math.round(riga.getBoundingClientRect().right - parseFloat(getComputedStyle(riga).paddingRight) - e.getBoundingClientRect().right); })).toBe(0);
});

// Gli estremi: un viaggio appena creato, senza niente, uno di sei giorni, e uno di un anno intero
for (const [nome, w, h] of ["vuoto", "breve", "di 366 giorni"].flatMap((n) => [[n, 320, 640], [n, 390, 844], [n, 1440, 900]] as [string, number, number][]))
  test(`viaggio ${nome}, ${w}×${h}: ogni pagina si legge e non dà errori`, async ({ page }) => {
    const errori: string[] = [], guai = new Set<string>();
    page.on("pageerror", (e) => errori.push(e.message));
    await page.setViewportSize({ width: w, height: h });
    const f = await serverFinto(page);
    if (nome === "vuoto") Object.assign(f.viaggio, { stops: [], bookings: [], activities: [], allegati: [], idee: [] });
    else if (nome !== "breve") f.viaggio = viaggioPieno(366, 60, 300);
    await page.clock.install({ time: new Date("2027-07-10T09:00:00+02:00") });
    await page.goto("/trips/7/panoramica");
    await page.locator("#app h1").first().waitFor();
    for (const [p, titolo] of Object.entries(NOMI)) {
      await vai(page, p);
      const alto = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < Math.min(alto, 4000); y += h - 190) { await page.evaluate((v) => scrollTo(0, v), y); (await page.evaluate(testi, titolo)).guai.forEach((g) => guai.add(g)); }
      expect(await page.locator("#app").innerText(), titolo).not.toMatch(/undefined|NaN|Invalid|\bnull\b/);
    }
    if (process.env.FOTO) for (const p of Object.keys(NOMI)) { await vai(page, p); await page.screenshot({ path: `${process.env.FOTO}/${nome.slice(0, 5)}-${w}-${p}.png` }); }
    expect([...guai]).toEqual([]);
    expect(errori).toEqual([]);
  });

// I giorni sono il comando che si usa di più sulla mappa: non devono finire sotto la barra in basso, neanche su un telefono piccolo
for (const [w, h] of [[320, 568], [360, 640], [390, 664], [390, 844], [412, 915]])
  test(`mappa di un giorno a ${w}×${h}: i giorni si toccano tutti interi, staccati dalla barra, e i bottoni non coprono la data`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await serverFinto(page);
    await page.goto("/trips/7/mappa");
    await expect(page.locator("#geo canvas")).toBeVisible();
    await js(page, "mpGiornoVai('2027-07-17')");
    await expect(page.locator(".mp-giorno.on")).toHaveAttribute("data-do", "mpgiorno:2027-07-17");
    await page.waitForTimeout(500);
    for (const altezza of [0, 1]) {
      await js(page, `mpAltezza(${altezza})`);
      await page.waitForTimeout(450);
      const [giorno, titolo, barra, menu, lato] = await Promise.all([".mp-giorno.on", ".mp-testa h2", ".tabs", ".mp-vista.ora", ".mp-lato"].map(async (s) => (await page.locator(s).boundingBox())!));
      expect(giorno.height).toBeGreaterThanOrEqual(44);
      expect(barra.y - giorno.y - giorno.height, `giorni e barra, altezza ${altezza}`).toBeGreaterThanOrEqual(0);
      expect(barra.y - titolo.y - titolo.height, `titolo e barra, altezza ${altezza}`).toBeGreaterThanOrEqual(0);
      expect(giorno.y).toBeGreaterThanOrEqual(Math.max(menu.y + menu.height, lato.y + lato.height));
    }
    const altro = page.locator(".mp-giorno:not(.on)").first(), dove = await altro.getAttribute("data-do");
    await altro.click();
    expect(await js(page, "'mpgiorno:'+day")).toBe(dove);
  });

test("Biglietti: il primo biglietto comincia nella parte alta dello schermo, senza ricerca né elenco", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await serverFinto(page);
  await page.goto("/trips/7/prenotazioni");
  await expect(page.locator(".coupon").first()).toBeVisible();
  await expect(page.locator("#bookfind")).toBeHidden();
  expect((await page.locator(".coupon").first().boundingBox())!.y).toBeLessThan(844 * 0.3);
});
