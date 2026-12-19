export type Trip = {
  id: number;
  name: string;
  start: string;
  end: string;
  code: string | null;   // la sigla grande nella testata, es. "TYO"
  invito: string;        // il codice del link d'invito: /invito/<codice>
  creato_da: string;     // l'uid di chi l'ha creato
  sei_creatore?: boolean;   // solo da GET /api/trips/:id
  citta?: string | null;    // solo da GET /api/trips: la prima tappa, per la foto della Home
  cambiato?: string;        // l'ultima modifica di qualcuno: quando cambia, le schede ricaricano i dati
};

// Le sole 4 categorie di attività ammesse
export type Categoria = "visita" | "cibo" | "shopping" | "trasporto" | "altro";

export type Activity = {
  id: number;
  trip_id: number;
  date: string;
  time: string | null;            // può mancare
  end_time: string | null;        // a che ora finisce, può mancare
  title: string;
  place: string | null;           // può mancare
  category: Categoria | null;     // le attività vecchie non ce l'hanno
  transfer: string | null;        // come ci arrivi dall'attività prima, es. "A piedi, 15 minuti"
  booked: string | null;          // cosa hai prenotato, es. "4 posti"
  transfer_after: string | null;  // dopo l'ultima attività: come torni in hotel
  lat: number | null;             // dove sta il luogo, se l'hai scelto dai risultati della ricerca
  lng: number | null;
};

// I soli 5 gruppi della valigia ammessi
export type Gruppo = "documenti" | "elettronica" | "vestiti" | "igiene" | "altro";

export type ChecklistItem = {
  id: number;
  trip_id: number;
  text: string;
  done: number;              // 0 = da fare, 1 = fatto
  category: Gruppo | null;   // le voci di prima non ce l'hanno
  member_id: number | null;  // chi ci pensa (null = tu)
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
  depart_time: string | null;   // "11:05" (hotel: ora del check-in)
  arrive_time: string | null;   // "07:30" (hotel: ora del check-out)
  origin_city: string | null;       // volo: la città di partenza, es. "Roma"
  destination_city: string | null;  // volo: la città di arrivo, es. "Tokyo"
  end_date: string | null;      // hotel: il giorno del check-out
  place: string | null;         // hotel: la zona, es. "Shinjuku"
  baggage: string | null;       // volo: il bagaglio, es. "23 kg"
  duration: string | null;      // volo: quanto dura, es. "13h 25m"
  prenotato: boolean;           // false = ancora da prenotare
  link: string | null;          // la prenotazione online (solo http/https)
};

// Una tappa del percorso: una città, dal giorno in cui arrivi a quello in cui riparti
export type Stop = {
  id: number;
  trip_id: number;
  city: string;
  start: string;
  end: string;
};

// Chi viaggia con te: ognuno è un account, entrato dal link d'invito
export type Member = {
  id: number;
  trip_id: number;
  uid: string;
  name: string;
  foto: string | null;   // la foto di Google, se c'è
  is_me: boolean;        // sei tu ("Tu")
  creatore: boolean;     // ha creato il viaggio
};

// Un invito aperto: GET /api/inviti/:codice
export type Invito = {
  trip: Pick<Trip, "id" | "name" | "start" | "end" | "code">;
  persone: { name: string; foto: string | null }[];
  ci_sei: boolean;   // sei già nel viaggio
};

// Il tuo profilo (pagina Account): come lo manda GET /api/me
export type Profilo = {
  email: string;
  nome: string;
  cognome: string;
  parto_da: string;   // es. "Milano · MXP"
  accento: "rosso" | "blu" | "verde" | "viola" | "arancio" | "rosa";
  tema: "chiaro" | "scuro" | "auto";
  ammesso: boolean;   // entrato almeno una volta da un invito: può creare viaggi (Kippu è su invito)
};

// ---------- Spese (GET /api/trips/:id/spese) ----------
export type CategoriaSpesa = "cibo" | "alloggio" | "trasporti" | "attivita" | "shopping" | "altro";
export type Divisione = "uguale" | "importi" | "percentuali" | "quote";

export type Spesa = {
  id: number;
  trip_id: number;
  titolo: string;
  categoria: CategoriaSpesa;
  data: string;
  importo: number;
  valuta: string;
  divisione: Divisione;
  cambio_del: string;   // il giorno dei cambi usati per convertirla
  creata_da: string;
  pagatori: { uid: string; importo: number }[];
  quote: { uid: string; valore: number; importo: number }[];   // importo = quanto gli spetta
};

// "Salda": da ha dato a ad a, nella valuta del debito
export type Rimborso = { id: number; trip_id: number; da: string; a: string; importo: number; valuta: string; data: string; creato_da: string };

export type PersonaSpese = { uid: string; name: string; foto: string | null; nel_viaggio: boolean };

export type SpeseViaggio = {
  spese: Spesa[];
  rimborsi: Rimborso[];
  cambi: Record<string, Record<string, number>>;   // giorno (o "oggi") → quanto vale 1 € in ogni valuta
  persone: PersonaSpese[];
};

// Un biglietto o documento: GET /api/trips/:id/allegati (il file si scarica a parte)
export type Allegato = {
  id: number;
  trip_id: number;
  booking_id: number | null;   // null = un documento del viaggio (passaporto, assicurazione)
  nome: string;
  tipo: string;                // application/pdf, image/jpeg ...
  dimensione: number;          // in byte
  creato_da: string;
};
