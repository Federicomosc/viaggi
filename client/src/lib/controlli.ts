// =============================================================
//  I CONTROLLI DEL VIAGGIO: prenotazioni che non tornano con le tappe, e cose che si accavallano.
//  Li usano «Da sistemare» e il confronto fra piani. I test stanno in controlli.test.ts.
// =============================================================
/* eslint-disable @typescript-eslint/no-explicit-any -- le righe di kippu.js, che è JavaScript */
import { istante } from "./tempo.ts";

const VICINO = 60;   // km: chi dorme a Kobe mentre la tappa è Osaka non sta sbagliando
const nome = (s: string) => (s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
const km = (p: number[], q: number[]) => {
  const g = Math.PI / 180, x = (q[1] - p[1]) * g * Math.cos(((p[0] + q[0]) / 2) * g), y = (q[0] - p[0]) * g;
  return Math.hypot(x, y) * 6371;
};

// Gli hotel in una città mentre, quelle notti, la tappa è un'altra e lontana. Senza una posizione non si accusa nessuno
export function fuoriPosto(tappe: any[], libri: any[], note: any[] = tappe): { b: any; tappa: any }[] {
  const dove = (c: string) => note.find((s) => s.xy && nome(s.city) === nome(c))?.xy;
  return libri.filter((b) => b.type === "hotel").flatMap((b) => {
    const xy = b.xy ?? dove(b.b), qui = tappe.filter((s) => s.start < b.end && s.end > b.date);
    return !xy || !qui.length || qui.some((s) => !s.xy || nome(s.city) === nome(b.b) || km(s.xy, xy) < VICINO) ? [] : [{ b, tappa: qui[0] }];
  });
}

// Due viaggi prenotati che si accavallano, o un'attività con un'ora precisa mentre sei in viaggio
export function accavallate(attivita: any[], libri: any[], fuso: (giorno: string, ora: string) => string): [any, any][] {
  const viaggi = libri.filter((b) => ["flight", "train", "bus"].includes(b.type) && b.dep && b.arr)
    .map((b) => ({ x: b, da: istante(b.date, b.dep, b.zone), a: istante(b.end, b.arr, b.toZone) })).filter((v) => v.a > v.da).sort((p, q) => p.da - q.da);
  const giorni = new Set(viaggi.flatMap((v) => [v.x.date, v.x.end]));   // il fuso costa: si chiede solo nei giorni di viaggio
  const visite = attivita.filter((a) => a.time && giorni.has(a.date) && a.kind !== "ride").map((a) => {
    const z = fuso(a.date, a.time), da = istante(a.date, a.time, z);
    return { x: a, da, a: a.until > a.time ? istante(a.date, a.until, z) : da + 1 };
  });
  const insieme = (p: { da: number; a: number }, q: { da: number; a: number }) => p.da < q.a && q.da < p.a;
  return viaggi.flatMap((v, i) => [...viaggi.slice(i + 1), ...visite].filter((q) => insieme(v, q)).map((q) => [v.x, q.x] as [any, any]));
}
