// Un "no" del server, col messaggio da mostrare. stato 0 = niente rete
export class ErroreServer extends Error {
  stato: number;
  conflitti?: Record<string, unknown>;   // con 409: i campi cambiati anche da un altro, come sono adesso
  riga?: number;                         // con 409 su una riga nuova: c'è già, con questo id e un contenuto diverso
  dopo?: number;                         // il server chiede di aspettare tanti secondi (Retry-After)
  fuori?: boolean;                       // Kippu dice che questo viaggio non c'è più o non è più tuo (X-Kippu: fuori, server/src/crea.ts)
  constructor(messaggio: string, stato: number, conflitti?: Record<string, unknown>, altro: { riga?: number; dopo?: number; fuori?: boolean } = {}) {
    super(messaggio);
    this.stato = stato;
    this.conflitti = conflitti;
    this.riga = altro.riga;
    this.dopo = altro.dopo;
    this.fuori = altro.fuori;
  }
}
