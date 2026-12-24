// Il viaggio inventato delle schermate della guida: nomi, codici e conti sono finti. Lo usa schermate.mjs
const r = (o) => ({ code: null, note: null, link: null, numero: null, scalo: null, posto: null, place: null, lat: null, lng: null, prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo", ...o });
const a = (id, date, time, title, place, category, lat, lng, altro = {}) => ({ id, date, time, end_time: null, title, place, category, transfer: null, booked: null, transfer_after: null, lat, lng, ...altro });
const tappa = (id, city, start, end, lat, lng) => ({ id, city, start, end, lat, lng, design: null, motivo: null, visitata: false });
const spesa = (id, titolo, categoria, data, importo, valuta, chi, tutti = true) => ({
  id, titolo, categoria, data, importo, valuta, divisione: "uguale", cambio_del: "oggi", pagata: true, pagatori: [{ uid: chi, importo }],
  quote: tutti ? [{ uid: "io", valore: 1, importo: importo / 2 }, { uid: "b", valore: 1, importo: importo / 2 }] : [{ uid: chi, valore: 1, importo }],
});
const cosa = (id, text, category, done, member_id = 1) => ({ id, text, category, done, member_id });

const missione = (id, diff, tipo, testo, nota, altro = {}) => ({ id, citta: "osaka", diff, tipo, testo, nota, ...altro });
// La partita di SideQuest come la manda il server (server/src/quest.ts, vista)
export const partita = {
  turno: "io", fermo: false, daParte: 2, punti: [10, 25, 50, 100, 250], esito: null, mano: null,
  sospese: [{ di: "io", vale: 60, m: missione("o5", 3, "cibo", "Takoyaki da tre banchi diversi", "Poi il verdetto del gruppo, a voti segreti.") }],
  fatte: [
    { di: "io", punti: 20, a: ["io"], teste: "b", m: missione("o1", 1, "coraggio", "Fai la posa del corridore Glico", "A Dotonbori, davanti all’insegna.") },
    { di: "b", punti: 35, a: ["b"], teste: "io", m: missione("o11", 2, "gente", "Fatti dire «Maido» da chi sta al banco", "È il saluto dei commercianti di Osaka.") },
    { di: "io", punti: 60, a: ["io"], teste: "b", m: missione("o6", 3, "gente", "Fai ridere qualcuno di Osaka", "È la battuta classica dei comici di qui.") },
  ],
  giocatori: [
    { uid: "io", punti: 80, carte: ["salta", "cambia", "doppio"], livello: 2, titolo: "Apripista", prossimo: "Globetrotter", mancano: 70, quota: 0.22 },
    { uid: "b", punti: 35, carte: ["salta", "cambia", "coppia"], livello: 1, titolo: "Turista", prossimo: "Apripista", mancano: 25, quota: 0.58 },
  ],
  citta: [["Osaka", 78], ["Kyoto", 83], ["Tokyo", 84]].map(([nome, coperte]) => ({ nome, chiave: nome.toLowerCase(), coperte, pronta: true })),
};
export const carta = { vale: 35, m: missione("g1", 2, "lingua", "Fai i complimenti a chi cucina", "Con la bocca ormai vuota.", { frase: ["おいしいです", "Oishii desu", "È buonissimo"], lingua: "ja-JP" }) };

export const giappone = {
  trip: { id: 1, name: "Giappone", start: "2027-04-03", end: "2027-04-12", code: null, design: null, budget: 1800, invito: "ESEMPIO", sei_creatore: true, foto_v: null, cambiato: "1" },
  members: [{ id: 1, uid: "io", name: "Ada", creatore: true }, { id: 2, uid: "b", name: "Bruno" }],
  stops: [tappa(1, "Osaka", "2027-04-04", "2027-04-06", 34.6937, 135.5023), tappa(2, "Kyoto", "2027-04-06", "2027-04-09", 35.0116, 135.7681), tappa(3, "Tokyo", "2027-04-09", "2027-04-12", 35.6762, 139.6503)],
  bookings: [
    r({ id: 1, type: "volo", title: "Volo di andata", date: "2027-04-03", end_date: "2027-04-04", depart_time: "11:15", arrive_time: "08:10", code: "ESEMP1", numero: "KP 101", origin: "MXP", destination: "KIX", origin_city: "Milano", destination_city: "Osaka", zona_partenza: "Europe/Rome" }),
    r({ id: 2, type: "hotel", title: "Hotel del Canale", date: "2027-04-04", end_date: "2027-04-06", depart_time: "15:00", arrive_time: "10:00", code: "ESEMP2", destination_city: "Osaka", place: "Namba", lat: 34.6655, lng: 135.5013 }),
    r({ id: 3, type: "treno", title: "Shinkansen", date: "2027-04-09", depart_time: "10:03", arrive_time: "12:15", code: "ESEMP3", posto: "Carrozza 7, posto 12A", origin_city: "Kyoto", destination_city: "Tokyo", lat: null }),
    r({ id: 4, type: "hotel", title: "Ryokan dei Ciliegi", date: "2027-04-06", end_date: "2027-04-09", depart_time: "15:00", arrive_time: "11:00", destination_city: "Kyoto", place: "Gion", prenotato: false, lat: 35.0037, lng: 135.775 }),
    r({ id: 5, type: "volo", title: "Volo di ritorno", date: "2027-04-12", depart_time: "12:30", arrive_time: "19:05", code: "ESEMP5", numero: "KP 102", origin: "HND", destination: "MXP", origin_city: "Tokyo", destination_city: "Milano", zona_arrivo: "Europe/Rome" }),
  ],
  activities: [
    a(1, "2027-04-04", "17:00", "Passeggiata a Dotonbori", "Osaka", "visita", 34.6687, 135.5013), a(2, "2027-04-04", "19:30", "Okonomiyaki", "Namba", "cibo", 34.6664, 135.5017),
    a(3, "2027-04-05", "09:30", "Castello di Osaka", "Osaka", "visita", 34.6873, 135.5262), a(4, "2027-04-05", "14:00", "Acquario Kaiyukan", "Osaka", "visita", 34.6545, 135.4289, { transfer: "In metro, 30 minuti", booked: "2 biglietti" }),
    a(5, "2027-04-07", "08:00", "Fushimi Inari", "Kyoto", "visita", 34.9671, 135.7727), a(6, "2027-04-07", "12:30", "Mercato di Nishiki", "Kyoto", "cibo", 35.005, 135.7649), a(7, "2027-04-07", "15:30", "Kiyomizu-dera", "Kyoto", "visita", 34.9949, 135.785),
    a(8, "2027-04-08", "10:00", "Bambù di Arashiyama", "Kyoto", "visita", 35.017, 135.6713), a(9, "2027-04-10", "09:00", "Senso-ji", "Tokyo", "visita", 35.7148, 139.7967), a(10, "2027-04-10", "16:00", "Shibuya", "Tokyo", "shopping", 35.6595, 139.7005),
  ],
  checklist: [cosa(1, "Passaporto", "documenti", 1), cosa(2, "Assicurazione", "documenti", 0), cosa(3, "Adattatore di corrente", "elettronica", 1, 2), cosa(4, "Caricatore", "elettronica", 0), cosa(5, "Giacca leggera", "vestiti", 0), cosa(6, "Scarpe comode", "vestiti", 1), cosa(7, "Spazzolino", "igiene", 0, 2)],
  allegati: [
    { id: 1, booking_id: 1, nome: "biglietto-andata.pdf", tipo: "application/pdf", dimensione: 240000, creato_da: "io", privato: false, categoria: null, titolare: "gruppo" },
    { id: 2, booking_id: null, nome: "Assicurazione viaggio.pdf", tipo: "application/pdf", dimensione: 310000, creato_da: "io", privato: false, categoria: "Assicurazione", titolare: "gruppo" },
  ],
  segni: [],
  spese: {
    persone: [{ uid: "io", name: "Ada" }, { uid: "b", name: "Bruno" }], cambi: { oggi: { JPY: 160, USD: 1.1, GBP: 0.85 } }, rimborsi: [],
    spese: [spesa(1, "Voli", "trasporti", "2026-11-20", 1240, "EUR", "io"), spesa(2, "Hotel di Osaka", "alloggio", "2026-11-28", 28000, "JPY", "b"), spesa(3, "Biglietti dell'acquario", "attivita", "2026-12-05", 5400, "JPY", "io"), spesa(4, "Guida di viaggio", "altro", "2026-12-10", 18, "EUR", "io", false)],
  },
  idee: [
    { id: 1, nome: "Tempio Tofuku-ji", zona: "Kyoto", foto: null, wiki: null, lat: 34.9763, lng: 135.7738 }, { id: 2, nome: "Foro imperiale di Tokyo", zona: "Tokyo", foto: null, wiki: null, lat: 35.6852, lng: 139.7528 },
  ],
};
const vuoto = (id, name, start, end) => ({ ...giappone, trip: { ...giappone.trip, id, name, start, end, budget: null }, stops: [], bookings: [], activities: [], checklist: [], allegati: [], idee: [], spese: { ...giappone.spese, spese: [] } });
export const viaggi = [giappone, vuoto(2, "Lisbona", "2027-06-04", "2027-06-08"), vuoto(3, "Islanda", "2026-08-10", "2026-08-17")];
