// =============================================================
//  CHI PUÒ TOGLIERE CHI DA UN VIAGGIO
//  Nel viaggio siete tutti uguali, tranne due cose che può fare solo il creatore:
//  eliminare il viaggio e togliere qualcuno. Gli altri possono uscire da soli.
//  (la usa routes/members.ts; i test stanno in permessi.test.ts)
// =============================================================

// Il messaggio di errore, oppure null se si può.
// togliTe: la persona da togliere sei tu (cioè vuoi uscire)
export function puoTogliere({ seiCreatore, togliTe }: { seiCreatore: boolean; togliTe: boolean }) {
  if (togliTe && seiCreatore) return "Il creatore può solo eliminare il viaggio";
  if (!togliTe && !seiCreatore) return "Solo chi ha creato il viaggio può togliere qualcuno";
  return null;
}
