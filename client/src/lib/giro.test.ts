// I conti della mappa, funzione per funzione: `npm test`
import assert from "node:assert/strict";
import test from "node:test";
import { aperto, arco, buchi, decodifica, intensita, km, lontanoDallaLinea, ottimizza, problemi, quandoVisitare, raggruppa, riproduci, stati, vicineInGiorniDiversi, type Minuti, type Punto, type Voce } from "./giro.ts";

const alle = (ora: string, giorno = "2027-04-07") => Date.parse(`${giorno}T${ora}:00Z`), MIN = 60_000;
const ROMA: Punto = [41.9, 12.5], TOKYO: Punto = [35.68, 139.76], LOS: Punto = [34.05, -118.24];
// Tutto su una linea: un km = 4 minuti
const a = (chilometri: number): Punto => [0, chilometri / 111.195];
const strada: Minuti = (p, q) => km(p, q) * 4;
const voce = (id: string, dove: number | null, da?: string, fino?: string, altro: Partial<Voce> = {}): Voce =>
  ({ id, nome: id, xy: dove === null ? null : a(dove), inizio: da ? alle(da) : undefined, fine: fino ? alle(fino) : undefined, ...altro });
const vicino = (x: number, y: number, tolleranza: number) => assert.ok(Math.abs(x - y) <= tolleranza, `${x} non è ${y}`);

test("distanze: Roma–Tokyo, e i due lati dell'antimeridiano sono vicini", () => {
  vicino(km(ROMA, TOKYO), 9860, 60);
  vicino(km([0, 179.9], [0, -179.9]), 22.2, 0.1);
  assert.equal(km(ROMA, ROMA), 0);
});

test("linea codificata: l'esempio di Google, e un testo tagliato non inventa punti", () => {
  assert.deepEqual(decodifica("_p~iF~ps|U_ulLnnqC_mqNvxq`@", 5), [[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]]);
  assert.deepEqual(decodifica("_p~iF~ps|U_ulL", 5), [[38.5, -120.2]]);
  assert.deepEqual(decodifica(""), []);
});

test("lontano dalla linea: di fianco, oltre la fine, a cavallo dell'antimeridiano, linea vuota", () => {
  const meta = lontanoDallaLinea([0.01, 0.5], [[0, 0], [0, 1]]);
  vicino(meta.km, 1.11, 0.01); vicino(meta.quota, 0.5, 0.001);
  assert.equal(lontanoDallaLinea([0, 2], [[0, 0], [0, 1]]).quota, 1);
  const oltre = lontanoDallaLinea([0, 180], [[0, 179], [0, -179]]);
  vicino(oltre.km, 0, 0.001); vicino(oltre.quota, 0.5, 0.001);
  assert.deepEqual(lontanoDallaLinea(ROMA, []), { km: Infinity, quota: 0 });
  vicino(lontanoDallaLinea([0, 1], [[0, 0]]).km, 111.2, 0.1);
});

test("gruppi: il più pesante fa da capo, i «solo» restano soli, l'ordine non conta", () => {
  const punti = [{ id: "a", xy: a(0) }, { id: "b", xy: a(0.1), peso: 5 }, { id: "c", xy: a(0.05), solo: true }, { id: "d", xy: a(500) }, { id: "rotto", xy: [NaN, 0] as Punto }];
  const g = raggruppa(punti, 10);
  assert.deepEqual(g, [{ ids: ["b", "a"], xy: a(0.1) }, { ids: ["c"], xy: a(0.05) }, { ids: ["d"], xy: a(500) }]);
  assert.deepEqual(raggruppa([...punti].reverse(), 10), g);
  assert.equal(raggruppa(punti, 20).length, 4);
  assert.equal(raggruppa([{ id: "e", xy: [0, 179.99] }, { id: "o", xy: [0, -179.99] }], 5).length, 1);
  assert.deepEqual(raggruppa([], 3), []);
});

test("tremila segnaposti in meno di 60 ms, e nessuno si perde", () => {
  const punti = Array.from({ length: 3000 }, (_, i) => ({ id: `p${i}`, xy: [35 + ((i * 7919) % 1000) / 1000, 139 + ((i * 104729) % 997) / 997] as Punto, peso: i % 5 }));
  for (const zoom of [3, 11, 16]) {
    const da = performance.now(), g = raggruppa(punti, zoom), ms = performance.now() - da;
    assert.ok(ms < 60, `zoom ${zoom}: ${ms} ms`);
    assert.equal(new Set(g.flatMap((x) => x.ids)).size, 3000);
    assert.deepEqual(raggruppa([...punti].reverse(), zoom), g);
  }
});

test("stati: chi vince su chi durante la giornata", () => {
  const voci = [voce("saltata", 0), voce("colazione", 0, "08:00", "09:00"), voce("museo", 1, "10:00", "12:00"), voce("forse", 2, "12:30", "13:00", { facoltativa: true }),
    voce("parco", 3), voce("cena", 4, "19:00", "21:00"), voce("bar", 4, "20:00", "22:00"), voce("via", 5, "10:00", "12:00", { annullata: true })];
  const s = stati(voci, alle("11:00"), new Set(["cena", "bar", "parco"]));
  assert.deepEqual([...s.values()], ["futura", "fatta", "adesso", "facoltativa", "prossima", "conflitto", "conflitto", "annullata"]);
  assert.equal(stati([voce("x", 0, "15:00", "16:00", { fatta: true })], alle("11:00")).get("x"), "fatta");
});

test("stati: la prossima di un giorno futuro c'è solo nelle 24 ore prima", () => {
  const voci = [voce("a", 0, "09:00", "10:00"), voce("b", 0, "11:00", "12:00")];
  assert.deepEqual([...stati(voci, alle("20:00", "2027-04-06")).values()], ["prossima", "futura"]);
  assert.deepEqual([...stati(voci, alle("20:00", "2027-04-05")).values()], ["futura", "futura"]);
  assert.deepEqual([...stati([voce("a", 0)], alle("10:00")).values()], ["futura"]);
  assert.deepEqual([...stati([...voci, voce("c", 0)], alle("20:00", "2027-04-09")).values()], ["fatta", "fatta", "futura"]);
  assert.equal(stati([], alle("10:00")).size, 0);
});

test("buchi: la strada si toglie, sotto il quarto d'ora non contano, giornata vuota", () => {
  const voci = [voce("a", 0, "09:00", "10:00"), voce("x", 0, "10:30", "11:00", { annullata: true }), voce("b", 5, "12:00", "13:00"), voce("c", 5, "13:10", "17:55")];
  assert.deepEqual(buchi(voci, strada, alle("08:00"), alle("18:00")), [
    { da: alle("08:00"), a: alle("09:00"), dopo: undefined, prima: "a", netto: 60 },
    { da: alle("10:00"), a: alle("12:00"), dopo: "a", prima: "b", netto: 100 },
  ]);
  assert.deepEqual(buchi([], strada, alle("08:00"), alle("10:00")), [{ da: alle("08:00"), a: alle("10:00"), dopo: undefined, prima: undefined, netto: 120 }]);
  assert.deepEqual(buchi([], strada, alle("10:00"), alle("08:00")), []);
  // La mattina si parte dall'hotel: la strada fino alla prima cosa si toglie
  assert.equal(buchi([voce("a", 5, "10:00", "11:00")], strada, alle("09:00"), alle("10:30"), a(0))[0].netto, 40);
  // Una visita corta dentro una lunga non apre buchi
  assert.deepEqual(buchi([voce("lunga", 0, "08:00", "12:00"), voce("corta", 0, "09:00", "10:00")], strada, alle("08:00"), alle("12:00")), []);
});

test("problemi di orario: accavallate solo con fini vere, poco tempo per arrivare", () => {
  assert.deepEqual(problemi([voce("a", 0, "10:00", "12:00"), voce("b", 0, "11:00", "13:00")], strada), [{ tipo: "accavallate", ids: ["a", "b"], minuti: 60 }]);
  assert.deepEqual(problemi([voce("a", 0, "10:00", "12:00", { stimata: true }), voce("b", 5, "11:00", "13:00")], strada), []);
  assert.deepEqual(problemi([voce("a", 0, "09:00", "12:00"), voce("hotel", 0, "11:00", "11:30", { limite: true })], strada), []);
  assert.deepEqual(problemi([voce("a", 0, "10:00", "11:00"), voce("b", 5, "11:05", "12:00")], strada), [{ tipo: "poco-tempo", ids: ["a", "b"], minuti: 15 }]);
  assert.deepEqual(problemi([voce("a", 0, "10:00", "11:00"), voce("b", 0, "11:00", "12:00")], strada), []);
  assert.deepEqual(problemi([], strada), []);
});

test("problemi del giro: giornata troppo piena, tratto lungo, avanti e indietro", () => {
  const tipi = (voci: Voce[]) => problemi(voci, strada).map((p) => p.tipo);
  assert.deepEqual(tipi(Array.from({ length: 10 }, (_, i) => voce(`v${i}`, 0))), ["troppo-piena"]);
  assert.deepEqual(tipi([voce("a", 0, "08:00", "14:00"), voce("b", 0, "14:00", "20:00")]), ["troppo-piena"]);
  assert.deepEqual(tipi([voce("volo", 0, "06:00", "20:00", { mezzo: true, fissa: true })]), []);
  assert.deepEqual(problemi([voce("a", 0), voce("b", 20), voce("c", 1)], strada), [{ tipo: "lungo", ids: ["a", "b", "c"], minuti: 80 }]);
  assert.deepEqual(problemi([voce("a", 0), voce("b", 3), voce("c", 0.1), voce("c2", 0), voce("d", 4), voce("e", 0.2)], strada), [{ tipo: "avanti-indietro", ids: ["a", "c", "c2", "e"] }]);
  assert.deepEqual(tipi([voce("a", 0), voce("b", 3), voce("c", 0.1), voce("c2", 0)]), []);
});

test("ordine migliore: meno strada, quello che è fisso non si muove, niente si perde", () => {
  const voci = [voce("a", 1, "09:00", "10:00"), voce("nota", null), voce("b", 10, "11:00", "12:00"), voce("pranzo", 2, "13:00", "14:00", { fissa: true }), voce("c", 2, "15:00", "16:00"), voce("d", 11, "17:00", "18:00")];
  const copia = structuredClone(voci), r = ottimizza(voci, strada, a(0), a(0));
  assert.ok(r);
  assert.deepEqual(voci, copia);
  assert.deepEqual([...r.ordine].sort(), voci.map((v) => v.id).sort());
  assert.equal(r.orari.has("pranzo"), false);
  assert.equal(r.risparmio, r.prima - r.dopo);
  assert.deepEqual([r.prima, r.dopo], [152, 88]);
  assert.equal(r.ordine.indexOf("nota"), r.ordine.indexOf("a") + 1);
  controlla(voci, r);
});

// Le regole che valgono sempre: strada rispettata, durate uguali, niente prima dell'inizio né 90 minuti dopo la fine, minuti a cinque a cinque
test("ottimizza: oggi non propone un'ora già passata", () => {
  const voci = [voce("a", 0, "09:00", "09:30"), voce("b", 10, "10:00", "10:30"), voce("c", 1, "11:30", "12:00"), voce("d", 11, "13:00", "13:30")];
  assert.ok(ottimizza(voci, strada));
  const r = ottimizza([{ ...voci[0], fatta: true }, ...voci.slice(1)], strada, null, null, alle("09:50"));
  assert.ok(r && [...r.orari.values()].every((o) => o.inizio >= alle("09:50")));
});

function controlla(voci: Voce[], r: NonNullable<ReturnType<typeof ottimizza>>) {
  const con = (id: string) => { const v = voci.find((x) => x.id === id)!; return { v, ...(r.orari.get(id) ?? { inizio: v.inizio!, fine: v.fine! }) }; };
  const fila = r.ordine.map(con).filter((x) => x.inizio), inizi = voci.flatMap((v) => v.inizio ?? []), fini = voci.flatMap((v) => v.fine ?? []);
  fila.forEach((x, i) => {
    assert.equal(x.fine - x.inizio, x.v.fine! - x.v.inizio!);
    if (i) assert.ok(x.inizio >= fila[i - 1].fine + strada(fila[i - 1].v.xy!, x.v.xy!) * MIN - 1, `${fila[i - 1].v.id} → ${x.v.id}`);
    if (!r.orari.has(x.v.id)) return;
    assert.equal(x.inizio % (5 * MIN), 0);
    assert.ok(x.inizio >= Math.min(...inizi) && x.fine <= Math.max(...fini) + 90 * MIN);
  });
}

test("ordine migliore: la fascia del pranzo, il treno che non si scavalca, quello già fatto", () => {
  const voci = [voce("a", 0, "09:00", "10:00"), voce("b", 10, "11:00", "12:00"), voce("pranzo", 0, "13:00", "14:00", { fascia: [alle("12:00"), alle("14:00")] }), voce("c", 10, "15:00", "16:00")];
  const r = ottimizza(voci, strada);
  assert.ok(r);
  controlla(voci, r);
  const { inizio } = r.orari.get("pranzo")!;
  assert.ok(inizio >= alle("12:00") && inizio <= alle("14:00"));
  // Il treno non dice dove arriva: le visite del pomeriggio non finiscono comunque prima
  const treno = [voce("a", 0, "08:00", "09:00"), voce("b", 10, "10:00", "11:00"), voce("c", 0, "12:00", "13:00"), voce("treno", 0, "14:00", "15:00", { mezzo: true }), voce("d", 0, "16:00", "17:00")];
  const t = ottimizza(treno, strada);
  assert.ok(t);
  assert.deepEqual(t.ordine.slice(-2), ["treno", "d"]);
  const f = ottimizza([voce("saltata", 5, "08:00", "08:30"), voce("fatta", 0, "09:00", "10:00", { fatta: true }), voce("x", 6, "11:00", "11:30"), voce("y", 0, "12:30", "13:00"), voce("z", 6, "14:00", "14:30")], strada);
  assert.ok(f);
  assert.equal(f.ordine[0], "fatta");
  assert.ok([...f.orari.values()].every((o) => o.inizio >= alle("10:00")));
});

test("ordine migliore: niente da spostare o poco da guadagnare", () => {
  assert.equal(ottimizza([], strada), null);
  assert.equal(ottimizza([voce("a", 0, "09:00", "10:00", { fissa: true }), voce("b", 9, "11:00", "12:00", { fissa: true })], strada, a(0)), null);
  assert.equal(ottimizza([voce("a", 0, "09:00", "10:00"), voce("b", 1, "11:00", "12:00"), voce("c", 0.5, "13:00", "14:00")], strada), null);
});

test("ordine migliore con 15 voci: veloce, e sempre dentro le regole", () => {
  const ora = (m: number) => new Date(alle("07:00") + m * MIN).toISOString().slice(11, 16);
  const giornata = (seme: number, fisse: number) => Array.from({ length: 15 }, (_, i) => voce(`v${i}`, ((i * 7 + seme * 5) % 15) * 0.8, ora(i * 60), ora(i * 60 + 20), { fissa: i % 15 < fisse * 2 && i % 2 === 1 }));
  ottimizza(giornata(0, 3), strada);   // la prima volta il motore si scalda
  for (const fisse of [0, 3, 7]) for (let seme = 0; seme < 5; seme++) {
    const voci = giornata(seme, fisse), da = performance.now(), r = ottimizza(voci, strada, a(0), a(0)), ms = performance.now() - da;
    assert.ok(ms < 100, `${ms} ms`);   // di solito molto meno: il margine è per i computer lenti
    assert.ok(r);
    controlla(voci, r);
  }
});

test("quando visitare: prima il giorno che ci passa vicino", () => {
  const giorno = (d: string, voci: Voce[]) => ({ d, voci, da: alle("09:00"), a: alle("19:00"), casa: a(0) });
  const r = quandoVisitare({ xy: a(5) }, [
    giorno("lontano", [voce("x", -20, "10:30", "12:00")]),
    giorno("vuoto", []),
    giorno("passa", [voce("p", 4, "10:00", "11:00"), voce("q", 6, "15:00", "16:00")]),
    giorno("pieno", [voce("z", 5, "09:00", "19:00")]),
  ], strada);
  assert.deepEqual(r.map((x) => [x.d, x.voto, x.sta]), [["passa", "consigliato", true], ["vuoto", "possibile", true], ["lontano", "possibile", true], ["pieno", "difficile", false]]);
  assert.deepEqual([r[0].deviazione, r[0].dopo, r[0].inizio], [0, "p", alle("11:05")]);
  vicino(r[0].vicino!.km, 1, 0.001);
  assert.deepEqual([r[1].deviazione, r[3].inizio], [0, undefined]);
});

test("vicine in giorni diversi: non quelle fisse, non se ci passi già due giornate", () => {
  const g = (d: string, voci: Voce[]) => ({ d, voci });
  const r = vicineInGiorniDiversi([g("1", [voce("a", 0), voce("b", 50)]), g("2", [voce("c", 0.3), voce("d", 50.1, undefined, undefined, { fissa: true })])]);
  assert.deepEqual(r.map((x) => [x.ids, x.giorni]), [[["a", "c"], ["1", "2"]]]);
  assert.deepEqual(vicineInGiorniDiversi([g("1", [voce("a", 0), voce("b", 0.1)]), g("2", [voce("c", 0.2), voce("d", 0.3)])]), []);
  assert.deepEqual(vicineInGiorniDiversi([]), []);
});

test("intensità: dalla passeggiata alla maratona", () => {
  assert.deepEqual(intensita({ kmPiedi: 3, attivita: 2, oreFuori: 5, cambi: 1, pause: 1 }), { punti: 23, livello: "leggera" });
  assert.equal(intensita({ kmPiedi: 8, attivita: 5, oreFuori: 9, cambi: 3, pause: 2 }).livello, "giusta");
  assert.equal(intensita({ kmPiedi: 10, attivita: 6, oreFuori: 10, cambi: 3, pause: 1 }).livello, "piena");
  assert.deepEqual(intensita({ kmPiedi: 25, attivita: 9, oreFuori: 14, cambi: 6, pause: 0, salita: 600 }), { punti: 100, livello: "molto piena" });
});

test("orari di apertura", () => {
  // 7 aprile 2027 = mercoledì, 9 = venerdì, 10 = sabato, 11 = domenica
  const il = (orari: string, g: number, ora: string) => aperto(orari, `2027-04-${String(g).padStart(2, "0")}`, ora);
  assert.deepEqual(il("24/7", 7, "03:00"), { ora: true });
  const negozio = "Mo-Fr 09:00-12:30, 14:00-18:00; Sa,Su 10:00-13:00; PH off";
  assert.deepEqual(il(negozio, 7, "12:00"), { ora: true, chiude: "12:30" });
  assert.deepEqual(il(negozio, 7, "13:00"), { ora: false, apre: "14:00" });
  assert.deepEqual(il(negozio, 7, "18:00"), { ora: false });
  assert.deepEqual(il(negozio, 11, "10:00"), { ora: true, chiude: "13:00" });
  // La regola dopo vince, quella dopo la virgola si aggiunge
  assert.deepEqual(il("Mo-Su 10:00-18:00; We off", 7, "11:00"), { ora: false });
  assert.deepEqual(il("Mo-Fr 08:00-12:00, We 14:00-18:00", 7, "15:00"), { ora: true, chiude: "18:00" });
  assert.deepEqual(il("Mo-Fr 08:00-12:00, We 14:00-18:00", 7, "09:00"), { ora: true, chiude: "12:00" });
  // Oltre mezzanotte: il sabato all'una è ancora la notte di venerdì
  assert.deepEqual(il("Fr 18:00-02:00", 10, "01:00"), { ora: true, chiude: "02:00" });
  assert.deepEqual(il("Fr 18:00-02:00", 9, "23:00"), { ora: true, chiude: "02:00" });
  assert.deepEqual(il("Fr 18:00-02:00", 9, "01:00"), { ora: false, apre: "18:00" });
  assert.deepEqual(il("Sa-Mo 20:00-24:00", 11, "21:00"), { ora: true, chiude: "00:00" });
  assert.deepEqual(il("18:00+", 7, "19:00"), { ora: true });
  assert.deepEqual(il("18:00+", 7, "01:00"), { ora: null });
  for (const strano of ["", "Apr-Oct 10:00-18:00", "week 1-10 Mo 10:00-12:00", "Mo-Fr 10:00-18:00 \"su appuntamento\"", "sunrise-sunset", "Mo[1] 10:00-12:00", "easter off", "Mo-Fr 10-18", "10:00-99:00", "SH off", "ciao"]) assert.deepEqual(il(strano, 7, "11:00"), { ora: null }, strano);
  assert.deepEqual(aperto("24/7", "boh", "11:00"), { ora: null });
});

test("il viaggio che si rivede: comincia, finisce, e un tratto lungo non dura più del triplo", () => {
  const tappe = [{ xy: a(0) }, { xy: a(10) }, { xy: a(1010) }];
  assert.deepEqual(riproduci(tappe, 0), { xy: a(0), tratto: 0, quota: 0 });
  const quarto = riproduci(tappe, 0.25), fine = riproduci(tappe, 1);
  assert.deepEqual([quarto.tratto, quarto.quota], [1, 0]);
  assert.deepEqual([fine.tratto, fine.quota], [1, 1]);
  vicino(fine.xy[1], a(1010)[1], 1e-9);
  // Roma–Tokyo passa molto più a nord della riga dritta
  assert.ok(riproduci([{ xy: ROMA }, { xy: TOKYO }], 0.5).xy[0] > 60);
  assert.deepEqual(riproduci([], 0.5), { xy: [0, 0], tratto: 0, quota: 0 });
  assert.deepEqual(riproduci([{ xy: ROMA }, { xy: ROMA }], 0.5), { xy: ROMA, tratto: 0, quota: 0 });
});

test("l'arco di un volo non salta all'antimeridiano", () => {
  for (const [da, fino] of [[TOKYO, LOS], [LOS, TOKYO], [ROMA, TOKYO]]) {
    const linea = arco(da, fino);
    assert.equal(linea.length, 49);
    linea.slice(1).forEach((p, i) => assert.ok(Math.abs(p[1] - linea[i][1]) < 20));
    vicino(km(linea[0], da), 0, 0.001); vicino(km(linea[48], fino), 0, 0.001);
  }
  vicino(arco(TOKYO, LOS)[48][1], 360 - 118.24, 1e-6);
  assert.deepEqual(arco(ROMA, ROMA, 2), [ROMA, ROMA, ROMA]);
});
