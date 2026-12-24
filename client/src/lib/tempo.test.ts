// I casi con le date fissate dalla specifica (sezioni 7.4 e 8.1): `npm test`
import assert from "node:assert/strict";
import test from "node:test";
import { accavallati, adesso, diFila, doveSei, esiste, fusoAlle, giornoIn, giornoVero, istante, notti, oraIn, type Evento } from "./tempo.ts";

const TOKYO = "Asia/Tokyo", ROMA = "Europe/Rome";
const fusoDi = (c: string) => ({ Kyoto: TOKYO, Osaka: TOKYO, Parigi: "Europe/Paris", Londra: "Europe/London", Dubai: "Asia/Dubai" })[c];
const aiuti = { fusoDi, telefono: ROMA };
const tappa = (city: string, start: string, end: string) => ({ city, start, end });
const mezzo = (type: string, a: string, zone: string, date: string, dep: string, b: string, toZone: string, end: string, arr: string, booked = true) => ({ type, a, b, zone, toZone, date, dep, end, arr, booked });
const viaggio = (stops: object[], books: object[] = []) => ({ start: "2027-04-03", end: "2027-04-12", stops, books });
const alle = (giorno: string, ora: string, zona = TOKYO) => istante(giorno, ora, zona);

test("a Kyoto senza voli è già il 7 aprile, anche se il telefono è su Roma", () => {
  const ora = alle("2027-04-07", "06:15"), d = doveSei(viaggio([tappa("Kyoto", "2027-04-07", "2027-04-10")]), ora, aiuti);
  assert.deepEqual([d.zona, d.certezza, giornoIn(ora, d.zona), oraIn(ora, d.zona)], [TOKYO, "tappa", "2027-04-07", "06:15"]);
  assert.deepEqual([giornoIn(ora, ROMA), oraIn(ora, ROMA)], ["2027-04-06", "23:15"]);
});

test("un volo in sospeso non sposta la città; uno confermato sì, ma solo all'arrivo", () => {
  const volo = (booked: boolean) => mezzo("flight", "Milano", ROMA, "2027-04-03", "11:15", "Osaka", TOKYO, "2027-04-04", "08:10", booked);
  const dopoLoSbarco = alle("2027-04-04", "09:00"), inVolo = alle("2027-04-03", "20:00", ROMA);
  assert.equal(doveSei(viaggio([], [volo(false)]), dopoLoSbarco, aiuti).certezza, "telefono");
  assert.equal(doveSei(viaggio([], [volo(true)]), dopoLoSbarco, aiuti).zona, TOKYO);
  const d = doveSei(viaggio([], [volo(true)]), inVolo, aiuti);
  assert.equal(d.zona, ROMA);
  assert.equal(d.inViaggio.b, "Osaka");
  assert.equal(doveSei(viaggio([tappa("Osaka", "2027-04-04", "2027-04-08")], [volo(true)]), alle("2027-04-02", "10:00", ROMA), aiuti).certezza, "partenza");
});

test("Milano 11:15 → Osaka 08:10 del giorno dopo: 13 ore e 55 minuti", () => {
  assert.equal((istante("2027-04-04", "08:10", TOKYO) - istante("2027-04-03", "11:15", ROMA)) / 60_000, 13 * 60 + 55);
});

test("gennaio e luglio non hanno lo stesso scarto", () => {
  assert.equal(new Date(istante("2027-01-10", "12:00", ROMA)).toISOString(), "2027-01-10T11:00:00.000Z");
  assert.equal(new Date(istante("2027-07-10", "12:00", ROMA)).toISOString(), "2027-07-10T10:00:00.000Z");
});

test("il cambio dell'ora: l'ora che non c'è scivola avanti, quella doppia vale la prima volta", () => {
  assert.equal(esiste("2027-03-28", "02:30", ROMA), false);
  assert.equal(new Date(istante("2027-03-28", "02:30", ROMA)).toISOString(), "2027-03-28T01:30:00.000Z");
  assert.equal(esiste("2027-10-31", "02:30", ROMA), true);
  assert.equal(new Date(istante("2027-10-31", "02:30", ROMA)).toISOString(), "2027-10-31T00:30:00.000Z");
  assert.equal(new Date(istante("2027-10-31", "03:30", ROMA)).toISOString(), "2027-10-31T02:30:00.000Z");
  assert.ok(Number.isNaN(istante("", "", ROMA)));
});

test("un viaggio solo in treno cambia fuso, e uno scalo non fa saltare tappe", () => {
  const T = viaggio([], [mezzo("train", "Parigi", "Europe/Paris", "2027-04-05", "10:00", "Londra", "Europe/London", "2027-04-05", "11:30")]);
  assert.equal(doveSei(T, istante("2027-04-05", "12:00", "Europe/London"), aiuti).zona, "Europe/London");
  const scalo = viaggio([], [mezzo("flight", "Milano", ROMA, "2027-04-03", "14:00", "Dubai", "Asia/Dubai", "2027-04-03", "22:00"), mezzo("flight", "Dubai", "Asia/Dubai", "2027-04-04", "03:00", "Osaka", TOKYO, "2027-04-04", "17:00")]);
  assert.equal(doveSei(scalo, istante("2027-04-03", "23:30", "Asia/Dubai"), aiuti).zona, "Asia/Dubai");
  assert.equal(fusoAlle(scalo, "2027-04-04", "18:00", aiuti), TOKYO);
  assert.equal(fusoAlle(scalo, "2027-04-03", "09:00", aiuti), ROMA);
});

test("la scelta a mano vince, finché non arrivi in un altro posto", () => {
  const T = viaggio([tappa("Kyoto", "2027-04-07", "2027-04-10")]), scelta = { zona: "Europe/Paris", quando: alle("2027-04-06", "20:00") };
  assert.equal(doveSei(T, alle("2027-04-06", "22:00"), { ...aiuti, scelta }).zona, "Europe/Paris");
  assert.equal(doveSei(T, alle("2027-04-07", "09:00"), { ...aiuti, scelta }).zona, TOKYO);
});

test("il noleggio di un'auto non è un viaggio lungo tre giorni", () => {
  const T = viaggio([tappa("Kyoto", "2027-04-07", "2027-04-10")], [mezzo("car", "Kyoto", TOKYO, "2027-04-07", "09:00", "Kyoto", TOKYO, "2027-04-10", "18:00")]);
  assert.equal(doveSei(T, alle("2027-04-08", "12:00"), aiuti).inViaggio, undefined);
});

const evento = (id: string, da: string, a: string, resto: Partial<Evento> = {}): Evento => ({ id, inizio: alle("2027-04-07", da), fine: alle("2027-04-07", a), ...resto });
const giornata = [evento("colazione", "07:00", "08:00"), evento("treno", "08:05", "08:39", { mezzo: true }), evento("museo", "09:00", "10:00")];
const visto = (ora: string) => { const { inCorso, dopo } = adesso(giornata, alle("2027-04-07", ora)); return [inCorso.map((e) => e.id), dopo[0]?.id]; };

test("07:50, 08:05, 08:20, 08:40 e 10:00: quello che succede e quello che viene dopo", () => {
  assert.deepEqual(visto("07:50"), [["colazione"], "treno"]);
  assert.deepEqual(visto("08:05"), [["treno"], "museo"]);
  assert.deepEqual(visto("08:20"), [["treno"], "museo"]);
  assert.deepEqual(visto("08:40"), [[], "museo"]);
  assert.deepEqual(visto("10:00"), [[], undefined]);
});

test("il treno in corso viene prima del check-in ancora aperto, e gli accavallati si vedono", () => {
  const l = [evento("hotel", "07:30", "23:59", { finestra: true }), ...giornata, evento("mercato", "08:30", "09:30")];
  assert.equal(adesso(l, alle("2027-04-07", "08:20")).inCorso[0].id, "treno");
  assert.deepEqual(accavallati(l).map(([a, b]) => `${a.id}+${b.id}`), ["treno+mercato", "mercato+museo"]);
});

const hotel = (id: string, date: string, end: string, booked = true) => ({ id, type: "hotel", date, end, booked });
const stati = (books: object[], dal = "2027-04-06", al = "2027-04-09") => notti(dal, al, books).map((n) => n.stato);
test("Kyoto dal 6 al 9: ogni notte per sé", () => {
  assert.deepEqual(notti("2027-04-06", "2027-04-09", [hotel("A", "2027-04-06", "2027-04-07"), hotel("B", "2027-04-07", "2027-04-09")]).map((n) => n.hotel[0].id), ["A", "B", "B"]);
  const corto = notti("2027-04-06", "2027-04-09", [hotel("A", "2027-04-06", "2027-04-07"), hotel("B", "2027-04-07", "2027-04-08")]);
  assert.deepEqual(diFila(corto.filter((n) => n.stato === "scoperta").map((n) => n.giorno)), [["2027-04-08", "2027-04-09"]]);
  assert.deepEqual(stati([hotel("A", "2027-04-06", "2027-04-09", false)]), ["in sospeso", "in sospeso", "in sospeso"]);
  assert.deepEqual(stati([hotel("A", "2027-04-06", "2027-04-08"), hotel("B", "2027-04-07", "2027-04-09")]), ["confermata", "doppia", "confermata"]);
  assert.deepEqual(stati([], "2027-04-06", "2027-04-06"), []);   // una gita in giornata
  assert.deepEqual(stati([hotel("A", "2027-04-06", "2027-04-09")], "2027-04-20", "2027-04-21"), ["scoperta"]);   // stessa città, un'altra settimana
});

test("i giorni che non esistono", () => {
  assert.deepEqual([giornoVero(2027, 2, 31), giornoVero(2027, 4, 31), giornoVero(2027, 2, 29), giornoVero(2028, 2, 29)], [null, null, null, "2028-02-29"]);
});

test("la mattina della partenza sei ancora a Milano, anche se la tappa comincia quel giorno", () => {
  const T = viaggio([tappa("Kyoto", "2027-04-06", "2027-04-09")], [mezzo("flight", "Milano", "Europe/Rome", "2027-04-06", "06:00", "Kyoto", TOKYO, "2027-04-06", "23:50")]);
  assert.equal(doveSei(T, istante("2027-04-06", "05:00", "Europe/Rome"), aiuti).zona, "Europe/Rome");
  assert.equal(fusoAlle(T, "2027-04-06", "05:00", aiuti), "Europe/Rome");
  assert.equal(doveSei(T, istante("2027-04-06", "23:55", TOKYO), aiuti).zona, TOKYO);
});

test("un volo di notte: il giorno della partenza sei ancora a Milano, anche se la tappa comincia quel giorno", () => {
  const T = viaggio([tappa("Osaka", "2027-04-03", "2027-04-08")], [mezzo("flight", "Milano", ROMA, "2027-04-03", "11:15", "Osaka", TOKYO, "2027-04-04", "08:10")]);
  assert.equal(doveSei(T, istante("2027-04-03", "09:00", ROMA), aiuti).zona, ROMA);
  assert.equal(doveSei(T, istante("2027-04-04", "09:00", TOKYO), aiuti).zona, TOKYO);
});

test("prima di partire vale il posto da cui si parte; se il primo mezzo è già laggiù, vale il telefono", () => {
  const osaka = tappa("Osaka", "2027-04-04", "2027-04-08"), sera = alle("2027-03-01", "23:30", ROMA);
  const volo = mezzo("flight", "Milano", ROMA, "2027-04-03", "11:15", "Osaka", TOKYO, "2027-04-04", "08:10"), treno = mezzo("train", "Osaka", TOKYO, "2027-04-06", "10:00", "Kyoto", TOKYO, "2027-04-06", "11:00");
  assert.equal(doveSei(viaggio([osaka], [treno]), sera, aiuti).zona, ROMA);
  assert.equal(doveSei(viaggio([osaka], [volo, treno]), sera, aiuti).certezza, "partenza");
});
