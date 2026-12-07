// Funzioni sulle tappe del percorso, usate sia dal Percorso sia da "Da sistemare"
import type { Booking, Stop } from "./types";

// Il treno o il volo con cui arrivi in una città: quello del giorno in cui arrivi,
// che nel titolo o nella destinazione ha il nome della città
export function viaggioVerso(s: Stop, bookings: Booking[]) {
  const citta = s.city.toLowerCase();
  return bookings.find(
    (b) =>
      (b.type === "treno" || b.type === "volo") &&
      b.date === s.start &&
      `${b.title} ${b.destination ?? ""}`.toLowerCase().includes(citta)
  );
}

// L'hotel di una tappa: uno con il check-in tra il giorno in cui arrivi
// e l'ultima notte (il giorno in cui riparti non conta: lì non dormi)
export function hotelDi(s: Stop, bookings: Booking[]) {
  return bookings.find((b) => b.type === "hotel" && b.date >= s.start && b.date < s.end);
}
