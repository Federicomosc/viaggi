export type Trip = { id: number; name: string; start: string; end: string };

// Le sole 4 categorie di attività ammesse
export type Categoria = "visita" | "cibo" | "shopping" | "altro";

export type Activity = {
  id: number;
  trip_id: number;
  date: string;
  time: string | null;            // può mancare
  end_time: string | null;        // a che ora finisce, può mancare
  title: string;
  place: string | null;           // può mancare
  category: Categoria | null;     // le attività vecchie non ce l'hanno
};

export type ChecklistItem = {
  id: number;
  trip_id: number;
  text: string;
  done: number;   // 0 = da fare, 1 = fatto
};

// I soli 4 tipi di prenotazione ammessi
export type BookingType = "volo" | "hotel" | "treno" | "altro";

export type Booking = {
  id: number;
  trip_id: number;
  type: BookingType;     // non una stringa qualsiasi: solo uno di quei 4
  title: string;
  date: string;
  code: string | null;   // codice di prenotazione, può mancare
};