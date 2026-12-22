// Un "no" del server, col messaggio da mostrare. stato 0 = niente rete
export class ErroreServer extends Error {
  stato: number;
  constructor(messaggio: string, stato: number) {
    super(messaggio);
    this.stato = stato;
  }
}
