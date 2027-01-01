// =============================================================
//  DATI: la traduzione tra il server e l'interfaccia (kippu/kippu.js).
//    daServer(tutto) → il viaggio come lo disegna l'interfaccia (T)
//    righe(T)        → le righe come le vuole il server; sincro.ts le confronta e manda quelle cambiate
//  Le due funzioni devono restare in coppia: un campo letto qui e non riscritto là si perde.
// =============================================================

/* eslint-disable @typescript-eslint/no-explicit-any -- le righe del database e il viaggio di kippu.js, che è JavaScript */
type Dati = Record<string, any>;
export type Viaggio = Dati & { id: string };

// Le parole del server e quelle dell'interfaccia
const TIPI: Dati = { volo: "flight", hotel: "hotel", treno: "train", bus: "bus", auto: "car", altro: "other" };
const ATTIVITA: Dati = { visita: "visit", cibo: "food", escursione: "tour", shopping: "shop", trasporto: "ride", altro: "other" };
const SPESE: Dati = { cibo: "Cibo", trasporti: "Trasporti", alloggio: "Alloggi", attivita: "Attività", shopping: "Acquisti", altro: "Altro" };
const VALIGIA: Dati = { documenti: "Documenti", elettronica: "Elettronica", altro: "Vestiario e altro" };
const alContrario = (o: Dati) => Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k]));
const TIPI_S = alContrario(TIPI), ATTIVITA_S = alContrario(ATTIVITA), SPESE_S = alContrario(SPESE), VALIGIA_S = alContrario(VALIGIA);

const posizione = (r: Dati) => (r.lat == null ? null : [r.lat, r.lng]);
const latLng = (xy?: number[] | null) => ({ lat: xy?.[0] ?? null, lng: xy?.[1] ?? null });
const giornoDopo = (d: string) => new Date(Date.parse(d + "T12:00:00Z") + 86_400_000).toISOString().slice(0, 10);

// Una prenotazione: dal database, o letta da una mail (stessi campi, ma testi vuoti invece di null)
export function prenotazione(r: Dati, citta?: string): Dati {
  const tipo = TIPI[r.type] ?? "other", volo = tipo === "flight", hotel = tipo === "hotel";
  const viaggia = ["flight", "train", "bus", "car"].includes(tipo);
  // Senza giorno di arrivo: se arriva a un'ora "prima" di quella di partenza, è il giorno dopo
  const fine = r.end_date || (!hotel && r.depart_time && r.arrive_time && r.arrive_time < r.depart_time ? giornoDopo(r.date) : r.date);
  return {
    type: tipo, name: r.title, date: r.date, end: fine, dep: r.depart_time ?? "", arr: r.arrive_time ?? "", code: r.code ?? "",
    number: r.numero ?? "", via: r.scalo ?? "", seat: r.posto ?? "", note: r.note ?? "", url: r.link ?? "", locale: r.locale ?? "",
    from: volo && /^[A-Za-z]{3}$/.test(r.origin ?? "") ? r.origin : "", to: volo && /^[A-Za-z]{3}$/.test(r.destination ?? "") ? r.destination : "",
    a: viaggia ? r.origin_city || r.origin || "" : "",
    b: r.destination_city || (viaggia ? r.destination : hotel ? citta || r.place : r.place) || "",
    area: hotel ? r.place ?? "" : "", xy: posizione(r), booked: r.prenotato ?? true,
    zone: r.zona_partenza || "Europe/Rome", toZone: r.zona_arrivo || "Europe/Rome",
    senzaFuso: !r.zona_partenza, durata: r.duration ?? "",   // le prenotazioni vecchie: la durata l'aveva scritta la persona
    vecchia: { origin: r.origin ?? null, destination: r.destination ?? null, place: r.place ?? null, baggage: r.baggage ?? null },
  };
}

export function daServer(t: Dati, io: string): Viaggio {
  const persone: Dati[] = t.members.map((m: Dati) => ({ id: String(m.id), uid: m.uid, nome: m.name, foto: m.foto, creatore: m.creatore }));
  for (const p of t.spese.persone) if (!persone.some((q) => q.uid === p.uid)) persone.push({ id: "", uid: p.uid, nome: p.name, foto: p.foto, ex: true });
  const chi = (uid: string) => persone.findIndex((p) => p.uid === uid);
  const segni = (tipo: string) => t.segni.filter((s: Dati) => s.tipo === tipo);
  // Più piani per lo stesso viaggio (piani.ts): i nomi stanno sotto "a", "b", "c"..., poi una riga per ogni cosa che non sta in tutti ("stops12" → "bc") e una per ogni piano messo in archivio ("archivio-b")
  const segnati = Object.fromEntries(segni("piano").map((s: Dati) => [s.chiave, s.valore]));
  const lettere = Object.keys(segnati).filter((k) => k.length === 1 && segnati[k]).sort();
  const piani = lettere.length > 1 ? Object.fromEntries(lettere.map((k) => [k, segnati[k]])) : undefined;
  const archivio = lettere.filter((k) => segnati[`archivio-${k}`]).join("");
  const piano = (tabella: string, id: number) => (piani && segnati[tabella + id] ? { piano: segnati[tabella + id] } : {});
  const tasso = (giorno: string, valuta: string) => (valuta === "EUR" ? 1 : t.spese.cambi[giorno]?.[valuta] ?? t.spese.cambi.oggi?.[valuta] ?? 0);   // 0 = non si sa: resta fuori dai totali, e si dice
  const file = (a: Dati) => ({
    id: String(a.id), name: a.nome, filename: a.nome, tipo: a.tipo, dimensione: a.dimensione, cat: a.categoria ?? undefined, priv: a.privato,
    mio: a.creato_da === io, holder: a.titolare === "gruppo" || chi(a.titolare) < 0 ? "group" : String(chi(a.titolare)),
  });

  return {
    ...(piani ? { piani, ...(archivio ? { archivio } : {}) } : {}),
    id: String(t.trip.id), caricato: true, name: t.trip.name, start: t.trip.start, end: t.trip.end, code: t.trip.code,
    design: t.trip.design ?? "auto", target: t.trip.budget ?? 0, invito: t.trip.invito, invitoScade: t.trip.invito_scade, creatore: t.trip.sei_creatore, fotoV: t.trip.foto_v,
    members: persone.map((p) => p.nome), people: persone, cambi: t.spese.cambi,
    stops: t.stops.map((s: Dati) => ({
      id: String(s.id), city: s.city, start: s.start, end: s.end, xy: posizione(s), design: s.design ?? "original", motif: s.motivo ?? "auto", visited: s.visitata, ...piano("stops", s.id),
    })),
    books: t.bookings.map((b: Dati) => ({
      ...prenotazione(b, t.stops.filter((s: Dati) => s.start <= b.date && b.date <= s.end).at(-1)?.city),
      id: String(b.id), files: t.allegati.filter((a: Dati) => a.booking_id === b.id).map(file), ...piano("bookings", b.id),
    })),
    activities: t.activities.map((a: Dati) => ({
      id: String(a.id), name: a.title, date: a.date, time: a.time ?? "", until: a.end_time ?? "", place: a.place ?? "", kind: ATTIVITA[a.category] ?? "other",
      via: a.transfer ?? "", reserve: a.booked ?? "", xy: posizione(a), dopo: a.transfer_after, ...piano("activities", a.id),
    })),
    pack: t.checklist.map((c: Dati) => {
      const p = persone.findIndex((x) => x.id === String(c.member_id));
      return { id: String(c.id), name: c.text, cat: VALIGIA[c.category] ?? "Vestiario e altro", done: !!c.done, who: p < 0 ? null : p, gruppo: c.category };
    }),
    docs: t.allegati.filter((a: Dati) => a.booking_id == null).map(file),
    money: t.spese.spese.map((s: Dati) => {
      const semplice = s.divisione === "uguale" && s.pagatori.length === 1;
      return {
        id: String(s.id), name: s.titolo, cat: SPESE[s.categoria], data: s.data, value: s.importo, cur: s.valuta, rate: tasso(s.cambio_del, s.valuta), paid: s.pagata,
        who: chi(s.pagatori[0]?.uid), parts: s.quote.map((q: Dati) => chi(q.uid)),
        ...(semplice ? {} : {
          paga: s.pagatori.map((p: Dati) => [chi(p.uid), p.importo]), quote: s.quote.map((q: Dati) => [chi(q.uid), q.importo]),
          originale: { divisione: s.divisione, pagatori: s.pagatori, quote: s.quote.map((q: Dati) => ({ uid: q.uid, valore: q.valore })) },
        }),
      };
    }),
    saldi: t.spese.rimborsi.map((r: Dati) => ({ id: String(r.id), da: chi(r.da), a: chi(r.a), value: r.importo, cur: r.valuta, rate: tasso("oggi", r.valuta), data: r.data })),
    ideas: t.idee.map((i: Dati) => ({ id: String(i.id), name: i.nome, place: i.zona ?? "", thumb: i.foto, wiki: i.wiki, xy: posizione(i) })),
    resolved: Object.fromEntries(segni("risolto").map((s: Dati) => [s.chiave, s.valore])),
    assign: Object.fromEntries(segni("assegnato").filter((s: Dati) => chi(s.valore) >= 0).map((s: Dati) => [s.chiave, chi(s.valore)])),
    daysOff: segni("libero").map((s: Dati) => s.chiave),
    fav: segni("preferito").map((s: Dati) => s.chiave),
  };
}

// Dove sta, nel viaggio dell'interfaccia, ogni tabella del server
export const COLLEZIONI: Record<string, string> = {
  stops: "stops", bookings: "books", activities: "activities", checklist: "pack", spese: "money", rimborsi: "saldi", idee: "ideas",
};

// tabella = il pezzo di indirizzo (/api/<tabella>/5); id = quello che conosce l'interfaccia
export type Riga = { tabella: string; id: string; corpo: Dati };

// `idServer` traduce gli id delle righe appena create, che nell'interfaccia hanno ancora un nome provvisorio
export function righe(T: Dati, idServer: (tabella: string, id: string) => string): Riga[] {
  const uid = (i: number) => T.people[i]?.uid ?? null;
  // "ride12", "stay12", "verify30", "val-r-1-40", "val-o-40" (valigia.js): il promemoria finisce con l'id di una tappa, di una prenotazione o di una cosa da portare
  const promemoria = (k: string) =>
    k.replace(/^(ride|stay|verify)(.+)$/, (_, p, id) => p + idServer(p === "verify" ? "bookings" : "stops", id))
      .replace(/^(val-(?:[rt]-\d+|[of])-)([\w-]+)$/, (_, p, id) => p + idServer("checklist", id))
      .replace(/^(val-mp-[a-z]-)([\w-]+)$/, (_, p, id) => p + luogo(id));
  // I segni della mappa (kippu/mappa-base.js) finiscono con la lettera della tabella e l'id: "a12" è l'attività 12
  const TABELLE: Record<string, string> = { a: "activities", b: "bookings", d: "allegati", i: "idee", s: "spese", t: "stops", f: "stops" };
  const luogo = (k: string) => (TABELLE[k[0]] && k.length > 1 ? k[0] + idServer(TABELLE[k[0]], k.slice(1)) : k);
  const segno = (tipo: string, chiave: string, valore = "") => ({ tabella: "segni", id: `${tipo}/${chiave}`, corpo: { tipo, chiave, valore } });

  // Anche le cose dell'altro piano, che adesso non si vedono: per il server ci sono sempre
  const tutte = (c: string): Dati[] => [...T[c], ...(T.nascoste?.[c] ?? [])];
  const nelPiano = (c: string, tabella: string) => tutte(c).filter((x) => T.piani && x.piano).map((x) => segno("piano", tabella + idServer(tabella, x.id), x.piano));

  return [
    { tabella: "trips", id: T.id, corpo: { name: T.name, start: T.start, end: T.end, code: T.code ?? "", design: T.design, budget: T.target || null } },
    ...tutte("stops").map((s: Dati) => ({ tabella: "stops", id: s.id, corpo: { city: s.city, start: s.start, end: s.end, ...latLng(s.xy), design: s.design, motivo: s.motif, visitata: !!s.visited } })),
    ...tutte("books").map((b: Dati) => {
      const volo = b.type === "flight", hotel = b.type === "hotel", v = b.vecchia ?? {};
      return { tabella: "bookings", id: b.id, corpo: {
        type: TIPI_S[b.type], title: b.name, date: b.date, end_date: b.end, depart_time: b.dep, arrive_time: b.arr, code: b.code,
        // le stazioni scritte con la versione di prima restano, finché non cambi la città
        origin: volo ? b.from || v.origin : v.origin === b.a ? v.origin : null, destination: volo ? b.to || v.destination : v.destination === b.b ? v.destination : null,
        origin_city: b.a, destination_city: b.b, place: hotel ? b.area : v.place, baggage: v.baggage, duration: b.senzaFuso ? b.durata : null,
        numero: b.number, scalo: b.via, posto: b.seat, note: b.note, locale: b.locale ?? "", link: b.url, prenotato: b.booked !== false,
        zona_partenza: b.senzaFuso ? null : b.zone, zona_arrivo: b.senzaFuso ? null : b.toZone, ...latLng(b.xy),
      } };
    }),
    ...tutte("activities").map((a: Dati) => ({ tabella: "activities", id: a.id, corpo: {
      title: a.name, date: a.date, time: a.time, end_time: a.until, place: a.place, category: ATTIVITA_S[a.kind], transfer: a.via, booked: a.reserve, transfer_after: a.dopo ?? null, ...latLng(a.xy),
    } })),
    ...T.pack.map((c: Dati) => ({ tabella: "checklist", id: c.id, corpo: {
      // "vestiti" e "igiene" qui stanno insieme agli altri: se il gruppo non cambia, resta quello di prima
      text: c.name, done: !!c.done, member_id: c.who == null ? null : Number(T.people[c.who]?.id) || null,
      category: (VALIGIA[c.gruppo] ?? "Vestiario e altro") === c.cat ? c.gruppo ?? "altro" : VALIGIA_S[c.cat],
    } })),
    ...T.money.map((s: Dati) => ({ tabella: "spese", id: s.id, corpo: {
      titolo: s.name, categoria: SPESE_S[s.cat], data: s.data, importo: s.value, valuta: s.cur, pagata: !!s.paid,
      ...(s.originale ?? { divisione: "uguale", pagatori: [{ uid: uid(s.who), importo: s.value }], quote: s.parts.map((i: number) => ({ uid: uid(i), valore: 1 })) }),
    } })),
    ...T.saldi.map((r: Dati) => ({ tabella: "rimborsi", id: r.id, corpo: { da: uid(r.da), a: uid(r.a), importo: r.value, valuta: r.cur, data: r.data } })),
    ...T.ideas.map((i: Dati) => ({ tabella: "idee", id: i.id, corpo: { nome: i.name, zona: i.place, foto: i.thumb ?? null, wiki: i.wiki ?? null, ...latLng(i.xy) } })),
    ...T.docs.map((d: Dati) => ({ tabella: "allegati", id: d.id, corpo: { nome: d.name, categoria: d.cat ?? null, titolare: d.holder === "group" ? "gruppo" : uid(Number(d.holder)), privato: !!d.priv } })),
    ...tutte("books").flatMap((b: Dati) => (b.files ?? []).map((f: Dati) => ({ tabella: "allegati", id: f.id, corpo: { biglietto: b.id } }))),
    ...Object.entries(T.resolved).map(([k, v]) => segno("risolto", promemoria(k), /^val-mp-[rs]-/.test(k) ? luogo(String(v)) : /^val-mp-n-/.test(k) ? String(v).replace(/"l":"([\w-]+)"/, (_, l) => `"l":"${luogo(l)}"`) : String(v))),
    ...Object.entries(T.assign).map(([k, i]) => segno("assegnato", promemoria(k), uid(i as number) ?? "")),
    ...T.daysOff.map((d: string) => segno("libero", d)),
    ...T.fav.map((id: string) => segno("preferito", idServer("stops", id))),
    ...(T.piani ? Object.entries(T.piani).map(([k, nome]) => segno("piano", k, nome as string)) : []),
    ...[...(T.archivio ?? "")].map((k) => segno("piano", `archivio-${k}`, "1")),
    ...nelPiano("stops", "stops"), ...nelPiano("books", "bookings"), ...nelPiano("activities", "activities"),
    ...(T.design === "own" && T.picture ? [{ tabella: "copertina", id: "", corpo: { dati: T.picture } }] : []),
  ];
}
