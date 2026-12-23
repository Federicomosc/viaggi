// Un guasto raccontato ai log senza quello che c'era dentro. Un errore del database riporta la riga rifiutata,
// uno del JSON tutta la richiesta: titoli, codici di prenotazione e nomi non devono finire su Vercel
export function guasto(err: unknown) {
  const e = (err ?? {}) as Partial<Error> & { code?: string; status?: number; severity?: string; body?: unknown; table?: string; constraint?: string };
  const racconta = e.severity !== undefined || e.body !== undefined;   // Postgres e il lettore del JSON
  return {
    tipo: e.name, codice: e.code ?? e.status, tabella: e.table, vincolo: e.constraint,
    messaggio: racconta ? undefined : e.message?.slice(0, 200),
    dove: e.stack?.split("\n").filter((r) => /^\s+at /.test(r)).slice(0, 6).map((r) => r.trim()),
  };
}
