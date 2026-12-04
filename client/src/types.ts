export type Trip = { id: number; name: string; start: string; end: string };

export type Activity = {
  id: number;
  trip_id: number;
  date: string;
  time: string | null;    // può mancare
  title: string;
  place: string | null;   // può mancare
};