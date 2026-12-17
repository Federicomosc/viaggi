// Cosa mostrare sulla mappa: tutto il viaggio, un giorno solo con le attività in ordine, o le idee.
// (La parte senza cartina, così si può provare: mappa.test.ts)

export type Punto = {
  // idea = posto salvato, non ancora in un giorno. trovato = risultato di una ricerca, non ancora salvato
  tipo: "citta" | "hotel" | "attivita" | "idea" | "trovato";
  id: number;
  titolo: string;
  sotto: string | null;   // la zona, es. "Shinjuku"
  data: string;
  fine: string | null;    // città e hotel: l'ultimo giorno
  ora: string | null;     // attività: a che ora
  etichetta?: string | null;   // idee e posti trovati: il tipo di posto, es. "Ristorante"
  foto?: string | null;        // idee e posti trovati: l'immagine di Wikipedia, se c'è
  categoria?: string | null;   // attività: visita, cibo, shopping, trasporto, altro (le vecchie non ce l'hanno)
  arrivo?: string | null;      // attività: come ci arrivi ("A piedi, 15 minuti")
  prenotato?: string | null;   // attività: cosa hai prenotato ("4 posti")
  area?: [[number, number], [number, number]];   // posti trovati che sono città o zone: il riquadro da inquadrare
  preciso: boolean;       // false = trovata solo la zona, non il posto esatto
  lat: number;
  lng: number;
};

// numero: la posizione nel giro del giorno (1, 2, 3...). altreDate: la stessa città o lo stesso hotel più volte
export type Segnaposto = Punto & { numero?: number; altreDate?: [string, string | null][] };

// giorno: null = tutto il viaggio, "idee" = solo le idee, altrimenti "AAAA-MM-GG"
export function vista(punti: Punto[], giorno: string | null): { segni: Segnaposto[]; linea: Punto[] } {
  if (giorno === "idee") return { segni: punti.filter((p) => p.tipo === "idea"), linea: [] };
  if (!giorno) {
    // Tutto il viaggio: ogni città e ogni hotel una volta sola (con tutte le sue date), le attività come puntini
    const segni: Segnaposto[] = [];
    for (const p of punti) {
      const uguale = (p.tipo === "citta" || p.tipo === "hotel") && segni.find((s) => s.tipo === p.tipo && s.titolo === p.titolo);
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

// In che giorno conviene mettere un posto: quello in cui sei già più vicino
// (alle attività del giorno, all'hotel della notte, o almeno alla città di quel giorno)
export function giornoVicino(punti: Punto[], giorni: string[], dove: { lat: number; lng: number }): string | null {
  // Distanza "a occhio": per scegliere il giorno più vicino non serve la formula esatta
  const lontano = (p: { lat: number; lng: number }) => (p.lat - dove.lat) ** 2 + ((p.lng - dove.lng) * Math.cos((dove.lat * Math.PI) / 180)) ** 2;
  let meglio: string | null = null;
  let minimo = Infinity;
  for (const g of giorni) {
    const { segni } = vista(punti, g);
    const citta = punti.filter((p) => p.tipo === "citta" && p.data <= g && g <= (p.fine ?? p.data));
    const vicini = segni.length ? segni : citta;
    for (const p of vicini) {
      if (lontano(p) < minimo) {
        minimo = lontano(p);
        meglio = g;
      }
    }
  }
  return meglio;
}

// Dove sei quel giorno, per i consigli: in mezzo alle attività con un luogo, se no l'hotel, se no la città
export function centroDelGiorno(punti: Punto[], giorno: string): { lat: number; lng: number; nome: string } | null {
  const { segni } = vista(punti, giorno);
  const attivita = segni.filter((s) => s.tipo === "attivita");
  if (attivita.length) {
    const media = (k: "lat" | "lng") => attivita.reduce((tot, s) => tot + s[k], 0) / attivita.length;
    return { lat: media("lat"), lng: media("lng"), nome: attivita.length === 1 ? attivita[0].titolo : "le attività del giorno" };
  }
  const posto = segni.find((s) => s.tipo === "hotel") ?? punti.find((p) => p.tipo === "citta" && p.data <= giorno && giorno <= (p.fine ?? p.data));
  return posto ? { lat: posto.lat, lng: posto.lng, nome: posto.titolo } : null;
}

// I posti che sullo schermo stanno a meno di `raggio` pixel finiscono nello stesso gruppo.
// Il primo di ogni gruppo ne fissa il centro (così i gruppi non "camminano" mentre si aggiungono posti)
export function gruppiVicini(punti: { x: number; y: number }[], raggio: number) {
  const gruppi: { x: number; y: number; chi: number[] }[] = [];
  punti.forEach((p, i) => {
    const g = gruppi.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < raggio);
    if (g) g.chi.push(i);
    else gruppi.push({ x: p.x, y: p.y, chi: [i] });
  });
  return gruppi.map((g) => g.chi);
}

// Il percorso: le città in ordine di data, ognuna con le sue notti, l'hotel, i giorni e le idee che ci stanno vicino
// (una città dove torni due volte sono due tappe; le idee vanno alla città più vicina)
export type Tappa = { citta: Punto; hotel: Punto | null; giorni: string[]; notti: number; idee: Punto[] };
export function tappe(punti: Punto[], giorni: string[]): Tappa[] {
  const citta = punti.filter((p) => p.tipo === "citta").sort((a, b) => a.data.localeCompare(b.data));
  const lontano = (a: Punto, b: Punto) => (a.lat - b.lat) ** 2 + ((a.lng - b.lng) * Math.cos((a.lat * Math.PI) / 180)) ** 2;
  const piuVicina = (p: Punto) => citta.reduce((v, c) => (lontano(p, c) < lontano(p, v) ? c : v)).titolo;
  const idee = citta.length ? punti.filter((p) => p.tipo === "idea") : [];
  return citta.map((c) => {
    const fine = c.fine ?? c.data;
    return {
      citta: c,
      // L'hotel che inizia durante la tappa (o lo stesso giorno, per una tappa di un giorno solo)
      hotel: punti.find((p) => p.tipo === "hotel" && p.data >= c.data && (p.data < fine || p.data === c.data)) ?? null,
      giorni: giorni.filter((g) => c.data <= g && g <= fine),
      notti: Math.round((Date.parse(fine) - Date.parse(c.data)) / 864e5),
      idee: idee.filter((p) => piuVicina(p) === c.titolo),
    };
  });
}
