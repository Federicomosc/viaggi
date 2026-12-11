// "Da sistemare": quello che manca a un viaggio, calcolato dai suoi dati.
// Lo usano la Panoramica e la Home (in "Prima di partire").
import type { Activity, Booking, ChecklistItem, Stop, Trip } from "./types";
import { durata, elencoGiorni, giorniTra, giornoENumero, giornoLungo, notti, periodo } from "./date.ts";
import { hotelDi, viaggioVerso } from "./tappe.ts";

// Una cosa da sistemare: cosa manca, un dettaglio, e in che scheda si sistema
export type Problema = {
  icona: "hotel" | "calendario" | "valigia" | "luogo" | "altro";
  titolo: string;
  dettaglio: string;
  scheda: string;
  giorno?: string;   // per il Programma: il giorno da aprire
};

type Dati = { bookings: Booking[]; activities: Activity[]; items: ChecklistItem[] };

export function daSistemare(trip: Trip, dati: Dati, stops: Stop[], adesso: string): Problema[] {
  const problemi: Problema[] = [];
  if (trip.end < adesso) return problemi;   // a viaggio finito, niente

  // 1a. Con il percorso: ogni città dove dormi, e che non hai ancora lasciato, ha il suo hotel?
  for (const s of stops) {
    const n = giorniTra(s.start, s.end);
    if (n > 0 && s.end > adesso && !hotelDi(s, dati.bookings)) {
      problemi.push({
        icona: "hotel",
        titolo: `Manca l'hotel a ${s.city}`,
        dettaglio: `${periodo(s.start, s.end, false)}, ${notti(n)}`,
        scheda: "prenotazioni",
      });
    }
  }

  // 1b. Con il percorso: per ogni città dopo la prima, c'è il treno o il volo per arrivarci?
  stops.forEach((s, i) => {
    if (i > 0 && s.start >= adesso && !viaggioVerso(s, dati.bookings)) {
      problemi.push({
        icona: "luogo",
        titolo: `Come arrivi a ${s.city}?`,
        dettaglio: `${giornoLungo(s.start)}, da ${stops[i - 1].city}`,
        scheda: "prenotazioni",
      });
    }
  });

  // 1c. Senza percorso: si dorme almeno una notte, ma non c'è nessun hotel
  const n = durata(trip.start, trip.end) - 1;
  if (stops.length === 0 && n > 0 && !dati.bookings.some((b) => b.type === "hotel")) {
    problemi.push({
      icona: "hotel",
      titolo: "Nessun hotel prenotato",
      dettaglio: `Per ${notti(n)}`,
      scheda: "prenotazioni",
    });
  }

  // 1d. Le prenotazioni ancora da fare (segnate "da prenotare")
  const daPrenotare = dati.bookings.filter((b) => b.prenotato === false);
  if (daPrenotare.length > 0) {
    problemi.push({
      icona: "altro",
      titolo: daPrenotare.length === 1 ? "1 cosa da prenotare" : `${daPrenotare.length} cose da prenotare`,
      dettaglio: daPrenotare.slice(0, 2).map((b) => b.title).join(", ") + (daPrenotare.length > 2 ? "…" : ""),
      scheda: "prenotazioni",
    });
  }

  // 2. I giorni, da oggi in poi, senza niente in programma
  const vuoti = elencoGiorni(trip.start, trip.end).filter(
    (g) => g >= adesso && !dati.activities.some((a) => a.date === g)
  );
  if (vuoti.length > 0) {
    const uno = vuoti.length === 1;
    problemi.push({
      icona: "calendario",
      titolo: uno ? `${giornoENumero(vuoti[0])} è ancora vuoto` : `${vuoti.length} giorni ancora vuoti`,
      dettaglio: uno ? "Nessuna attività in programma" : `Il primo è ${giornoLungo(vuoti[0]).toLowerCase()}`,
      scheda: "programma",
      giorno: vuoti[0],
    });
  }

  // 3. La valigia: vuota, oppure con cose ancora da preparare
  const daFare = dati.items.filter((i) => !i.done).length;
  if (dati.items.length === 0) {
    problemi.push({ icona: "valigia", titolo: "La valigia è vuota", dettaglio: "Scrivi cosa portare", scheda: "valigia" });
  } else if (daFare > 0) {
    const percentuale = Math.round(((dati.items.length - daFare) / dati.items.length) * 100);
    problemi.push({
      icona: "valigia",
      titolo: daFare === 1 ? "1 cosa da preparare" : `${daFare} cose da preparare`,
      dettaglio: `La valigia è pronta al ${percentuale}%`,
      scheda: "valigia",
    });
  }

  return problemi;
}
