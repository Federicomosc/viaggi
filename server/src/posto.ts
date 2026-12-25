export type Coordinate = { lat: number; lng: number };

// Le coordinate mandate dal client (un posto scelto dai suggerimenti): due numeri veri sulla Terra, o null
export function coordinate(lat: unknown, lng: unknown): Coordinate | null {
  const a = Number(lat), b = Number(lng);
  if (lat == null || lng == null || lat === "" || lng === "") return null;
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a) <= 90 && Math.abs(b) <= 180 ? { lat: a, lng: b } : null;
}

// La foto di un posto, solo se viene da Wikipedia (upload. o thumb.wikimedia.org) o da Hot Pepper (imgfp.hotp.jp):
// un indirizzo qualsiasi farebbe sapere a quel sito quando gli altri aprono il viaggio. Altrimenti null
export function fotoConsentita(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 500) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && /^((upload|thumb)\.wikimedia\.org|imgfp\.hotp\.jp)$/.test(u.hostname) ? v : null;
  } catch {
    return null;
  }
}
