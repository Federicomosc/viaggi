// I "momenti" delle prenotazioni: quando devi fare qualcosa.
// Un volo, un treno o un'altra prenotazione è un momento solo (la partenza);
// un hotel ne ha due, il check-in e il check-out. Così un hotel di 4 notti
// non resta "il prossimo" per 4 giorni: prima c'è il check-in, poi i treni, poi il check-out.
import type { Booking } from "./types";

export type Momento = { b: Booking; data: string; ora: string | null; fase?: "check-in" | "check-out" };

// Tutti i momenti, in ordine di giorno e di ora (senza ora = all'inizio del giorno)
export function momenti(bookings: Booking[]): Momento[] {
  return bookings
    .flatMap((b): Momento[] =>
      b.type === "hotel" && b.end_date
        ? [
            { b, data: b.date, ora: b.depart_time, fase: "check-in" },
            { b, data: b.end_date, ora: b.arrive_time, fase: "check-out" },
          ]
        : [{ b, data: b.date, ora: b.depart_time }]
    )
    .sort((x, y) => (x.data + (x.ora ?? "")).localeCompare(y.data + (y.ora ?? "")));
}

// Quelli non ancora passati. Oggi conta anche l'ora: alle 15 il check-in delle 14 è fatto.
// Senza ora vale per tutto il giorno. Un "altro" senza ora (eSIM, patente, assicurazione) è una cosa
// da avere, non da fare a un'ora precisa: non è mai "il prossimo" (altrimenti passerebbe davanti al volo)
export function daVenire(lista: Momento[], giorno: string, ora: string): Momento[] {
  return lista.filter((m) =>
    !(m.b.type === "altro" && !m.ora) &&
    (m.data > giorno || (m.data === giorno && (!m.ora || m.ora >= ora))));
}
