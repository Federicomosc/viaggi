// Cosa mostrare sulla mappa: tutto il viaggio, o un giorno solo con le attività in ordine.
// (La parte senza cartina, così si può provare: mappa.test.ts)

export type Punto = {
  tipo: "citta" | "hotel" | "attivita";
  id: number;
  titolo: string;
  sotto: string | null;   // la zona, es. "Shinjuku"
  data: string;
  fine: string | null;    // città e hotel: l'ultimo giorno
  ora: string | null;     // attività: a che ora
  preciso: boolean;       // false = trovata solo la zona, non il posto esatto
  lat: number;
  lng: number;
};

// numero: la posizione nel giro del giorno (1, 2, 3...). altreDate: la stessa città o lo stesso hotel più volte
export type Segnaposto = Punto & { numero?: number; altreDate?: [string, string | null][] };

export function vista(punti: Punto[], giorno: string | null): { segni: Segnaposto[]; linea: Punto[] } {
  if (!giorno) {
    // Tutto il viaggio: ogni città e ogni hotel una volta sola (con tutte le sue date), le attività come puntini
    const segni: Segnaposto[] = [];
    for (const p of punti) {
      const uguale = p.tipo !== "attivita" && segni.find((s) => s.tipo === p.tipo && s.titolo === p.titolo);
      if (uguale) (uguale.altreDate ??= []).push([p.data, p.fine]);
      else segni.push({ ...p });
    }
    return { segni, linea: punti.filter((p) => p.tipo === "citta") };   // il percorso, anche il ritorno
  }

  // Un giorno: l'hotel di quella notte (o quello che lasci, l'ultimo giorno) e le attività per ora
  const dormi = punti.find((p) => p.tipo === "hotel" && p.data <= giorno && giorno < (p.fine ?? p.data))
    ?? punti.find((p) => p.tipo === "hotel" && (p.fine ?? p.data) === giorno);
  const attivita = punti
    .filter((p) => p.tipo === "attivita" && p.data === giorno)
    .sort((a, b) => (a.ora ?? "99").localeCompare(b.ora ?? "99"))   // senza ora: in fondo
    .map((p, i) => ({ ...p, numero: i + 1 }));
  const segni = [...(dormi ? [dormi] : []), ...attivita];
  return { segni, linea: segni };
}

// Più posti nello stesso punto (es. tre attività "a Shinjuku"): li allarga in cerchio, così si toccano tutti
export function staccaDoppi<T extends { lat: number; lng: number }>(lista: T[]): T[] {
  const visti = new Map<string, number>();
  return lista.map((p) => {
    const chiave = `${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
    const n = visti.get(chiave) ?? 0;
    visti.set(chiave, n + 1);
    if (n === 0) return p;
    const angolo = (n * 2 * Math.PI) / 6;
    const r = 0.0006 * Math.ceil(n / 6);   // circa 60 metri
    return { ...p, lat: p.lat + r * Math.sin(angolo), lng: p.lng + r * Math.cos(angolo) };
  });
}
