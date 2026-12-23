// Un server finto con un viaggio inventato: risponde al posto di /api e segna quello che gli arriva
import type { Page } from "@playwright/test";

const volo = {
  id: 20, type: "volo", title: "Andata", date: "2027-07-15", depart_time: "11:15", arrive_time: "08:10", end_date: "2027-07-16", code: "PROVA1", origin: "MXP", destination: "KIX",
  origin_city: "Milano", destination_city: "Osaka", prenotato: true, zona_partenza: "Europe/Rome", zona_arrivo: "Asia/Tokyo",
};
const hotel = { id: 21, type: "hotel", title: "Hotel Prova", date: "2027-07-16", end_date: "2027-07-18", depart_time: "15:00", arrive_time: "10:00", place: "Namba", lat: 34.665, lng: 135.501, prenotato: true, zona_partenza: "Asia/Tokyo", zona_arrivo: "Asia/Tokyo" };
const attivita = (id: number, title: string, date: string, time: string | null, lat: number, lng: number) => ({ id, title, date, time, end_time: null, place: "Osaka", category: "visita", transfer: null, booked: null, transfer_after: null, lat, lng });

export const viaggioFinto = () => ({
  trip: { id: 7, name: "Giappone di prova", start: "2027-07-15", end: "2027-07-20", code: null, design: null, budget: null, invito: "abc", sei_creatore: true, foto_v: null, cambiato: "1" },
  members: [{ id: 1, uid: "io", name: "Ada", creatore: true }],
  stops: [
    { id: 10, city: "Osaka", start: "2027-07-16", end: "2027-07-18", lat: 34.69, lng: 135.5, design: null, motivo: null, visitata: false },
    { id: 11, city: "Kyoto", start: "2027-07-18", end: "2027-07-20", lat: 35.01, lng: 135.77, design: null, motivo: null, visitata: false },
  ],
  bookings: [volo, hotel],
  activities: [attivita(30, "Castello di Osaka", "2027-07-17", "10:00", 34.687, 135.526), attivita(31, "Dotonbori", "2027-07-17", "18:30", 34.669, 135.501)] as Record<string, unknown>[],
  checklist: [], allegati: [{ id: 80, booking_id: 20, nome: "carta-imbarco.pdf", tipo: "application/pdf", dimensione: 18, creato_da: "io", categoria: null, titolare: null, privato: false }], segni: [] as object[],
  spese: { persone: [{ uid: "io", name: "Ada" }], cambi: {}, rimborsi: [], spese: [] },
  idee: [
    { id: 70, nome: "Acquario Kaiyukan", zona: "Osaka", foto: null, wiki: null, lat: 34.654, lng: 135.429 },
    { id: 71, nome: "Fushimi Inari", zona: "Kyoto", foto: null, wiki: null, lat: 34.967, lng: 135.773 },
  ],
});

export async function serverFinto(page: Page, opzioni: { fuori?: boolean; tema?: string } = {}) {
  const finto = {
    rete: true,                                                              // false = le modifiche non partono
    arrivate: [] as { metodo: string; url: string; corpo: Record<string, unknown>; codice?: string }[],
    viaggio: viaggioFinto(),
  };
  // Niente siti veri: la mappa disegna l'atlante che ha in casa
  if (!opzioni.fuori) await page.route((u) => u.hostname !== "localhost", (r) => r.abort());
  await page.route((u) => u.pathname.startsWith("/api/"), async (r) => {
    const q = r.request(), url = new URL(q.url()).pathname, metodo = q.method();
    if (metodo !== "GET") {
      if (!finto.rete) return r.abort();
      const corpo = q.postDataJSON() ?? {};
      finto.arrivate.push({ metodo, url, corpo, codice: q.headers()["x-richiesta"] });
      if (metodo !== "POST") return r.fulfill({ json: { ok: true } });
      const id = 100 + finto.arrivate.length;
      if (url.endsWith("/activities")) finto.viaggio.activities.push({ ...corpo, id });
      return r.fulfill({ status: 201, json: { id } });
    }
    if (url === "/api/me") return r.fulfill({ json: { nome: "Ada", cognome: "Prova", email: "ada@test.it", tema: opzioni.tema ?? "chiaro" } });
    if (url === "/api/trips") return r.fulfill({ json: [finto.viaggio.trip] });
    if (url.endsWith("/tutto")) return r.fulfill({ json: finto.viaggio });
    if (url.endsWith("/cambiato")) return r.fulfill({ json: { cambiato: "1", tu: true, nome: "Ada" } });
    return r.fulfill({ json: [] });
  });
  return finto;
}
