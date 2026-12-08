// Le valute che si possono usare nelle spese, con i decimali (yen: niente centesimi).
// La stessa lista c'è nel client (client/src/lib/valute.ts): se ne cambi una, cambia anche l'altra.
export const VALUTE: Record<string, number> = {
  EUR: 2, USD: 2, GBP: 2, CHF: 2, JPY: 0, CNY: 2, KRW: 0, THB: 2, VND: 0, IDR: 0,
  SGD: 2, HKD: 2, TWD: 2, AUD: 2, NZD: 2, CAD: 2, MXN: 2, BRL: 2, ARS: 2, INR: 2,
  AED: 2, TRY: 2, EGP: 2, MAD: 2, ZAR: 2, SEK: 2, NOK: 2, DKK: 2, PLN: 2, CZK: 2,
  HUF: 0, ISK: 0,
};
