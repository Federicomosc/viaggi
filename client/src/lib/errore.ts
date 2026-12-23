// Un "no" del server, col messaggio da mostrare. stato 0 = niente rete
export class ErroreServer extends Error {
  stato: number;
  conflitti?: Record<string, unknown>;   // con 409: i campi cambiati anche da un altro, come sono adesso
  constructor(messaggio: string, stato: number, conflitti?: Record<string, unknown>) {
    super(messaggio);
    this.stato = stato;
    this.conflitti = conflitti;
  }
}
