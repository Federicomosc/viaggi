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

// I soli 5 gruppi della valigia ammessi
export type Gruppo = "documenti" | "elettronica" | "vestiti" | "igiene" | "altro";

export type ChecklistItem = {
  id: number;
  trip_id: number;
  text: string;
  done: number;              // 0 = da fare, 1 = fatto
  category: Gruppo | null;   // le voci di prima non ce l'hanno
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
  origin: string | null;        // da dove parte, es. "MXP"
  destination: string | null;   // dove arriva, es. "HND"
  depart_time: string | null;   // "11:05"
  arrive_time: string | null;   // "07:30"
};

// Una tappa del percorso: una città, dal giorno in cui arrivi a quello in cui riparti
export type Stop = {
  id: number;
  trip_id: number;
  city: string;
  start: string;
  end: string;
};
