// Le due pagine prima dell'app: l'accesso (email o Google) e il link d'invito (/invito/<codice>).
import { creaAccount, entra, entraConEmail, erroreAccesso, recuperaPassword } from "./lib/firebase";
import { chiedi, PERCHE_FUORI } from "./lib/api";
import { INCERTE, spegniDaFuori } from "./lib/scollega";
import { MARCHIO } from "./marchio";
import type { ErroreServer } from "./lib/errore";

export const testo = (s: unknown) => String(s ?? "").replace(/[<>"'&]/g, (c) => `&#${c.charCodeAt(0)};`);
const app = () => document.querySelector("#app")!;
const LOGO = `<div class="logo" role="img" aria-label="Kippu">${MARCHIO}</div>`;

type Modo = "entra" | "crea" | "recupera";
const TITOLI = { entra: "Entra", crea: "Crea un account", recupera: "Password dimenticata" };
const BOTTONI = { entra: "Entra", crea: "Crea account", recupera: "Mandami la mail" };

// Mostra l'accesso; finisce quando sei dentro
export function accesso(): Promise<void> {
  const perche = sessionStorage.getItem(PERCHE_FUORI) ?? "";
  sessionStorage.removeItem(PERCHE_FUORI);   // detto una volta: ricaricando non torna
  return new Promise((dentro) => disegna("entra", perche, dentro));
}

function disegna(modo: Modo, avviso: string, dentro: () => void) {
  const campo = (nome: string, etichetta: string, resto: string) => `<label>${etichetta}<input name="${nome}" required ${resto}></label>`;
  const cambia = (m: Modo, t: string) => `<button type="button" class="textbtn" data-modo="${m}">${t}</button>`;
  const precedente = app().querySelector<HTMLInputElement>('.accesso [name="email"]')?.value;
  app().innerHTML = `<main class="accesso">${LOGO}<p>Programma, biglietti e documenti di viaggio.</p>
    <form><h1>${TITOLI[modo]}</h1>
      ${modo === "recupera" ? "<small>Inserisci la tua email per ricevere il link di reimpostazione.</small>" : ""}
      ${modo !== "crea" ? "" : location.pathname.startsWith("/invito/") ? "<small>Dopo l'accesso torni all'invito: lì decidi se entrare.</small>" : "<small>Per creare viaggi serve un invito. Se hai già il link, aprilo per continuare.</small>"}
      ${modo === "crea" ? campo("nome", "Come ti chiami?", 'autocomplete="name" maxlength="40"') : ""}
      ${campo("email", "Email", 'type="email" autocomplete="email"')}
      ${modo === "recupera" ? "" : campo("password", modo === "crea" ? "Password (almeno 6 caratteri)" : "Password", `type="password" autocomplete="${modo === "crea" ? "new-password" : "current-password"}" ${modo === "crea" ? 'minlength="6"' : ""}`)}
      <div role="alert"></div>${avviso ? `<div role="status">${testo(avviso)}</div>` : ""}
      ${localStorage.getItem(INCERTE) ? `<div role="status">Su questo dispositivo potrebbero ancora arrivare le notifiche di chi è uscito. Riprova con la rete, oppure togli il permesso a Kippu nelle impostazioni del browser o del telefono. <button type="button" class="textbtn" data-spegni>Riprova a disattivarle</button></div>` : ""}
      <button class="btn redbtn">${BOTTONI[modo]}</button>
      ${modo === "entra" ? cambia("recupera", "Password dimenticata?") + cambia("crea", "Non hai un account? Creane uno") : cambia("entra", "Torna all’accesso")}
    </form>
    <p class="oppure">oppure</p><button type="button" class="btn subtle" data-google>Entra con Google</button></main>`;

  const form = app().querySelector("form")!, bottone = form.querySelector<HTMLButtonElement>(".redbtn")!;
  const emailInput = form.querySelector<HTMLInputElement>('[name="email"]')!;
  if (precedente !== undefined) {
    emailInput.value = precedente;
    (form.querySelector<HTMLInputElement>('[name="nome"]') ?? emailInput).focus();
  }
  const google = app().querySelector<HTMLButtonElement>("[data-google]")!;
  function attesa(operazione = "") {
    form.setAttribute("aria-busy", String(!!operazione));
    app().querySelectorAll<HTMLButtonElement>(".accesso button").forEach(b => { b.disabled = !!operazione; });
    bottone.textContent = operazione && operazione !== "google" ? operazione : BOTTONI[modo];
    google.textContent = operazione === "google" ? "Accesso in corso…" : "Entra con Google";
  }
  const errore = (t: string) => (form.querySelector("[role=alert]")!.textContent = t);
  const spegni = form.querySelector<HTMLButtonElement>("[data-spegni]");
  if (spegni) spegni.onclick = async () => { spegni.disabled = true; disegna(modo, (await spegniDaFuori()) ? "Notifiche disattivate su questo dispositivo" : avviso, dentro); };
  form.querySelectorAll<HTMLElement>("[data-modo]").forEach((b) => (b.onclick = () => disegna(b.dataset.modo as Modo, "", dentro)));
  google.onclick = async () => {
    if (google.disabled) return;
    errore("");
    attesa("google");
    try {
      await entra();
      dentro();
    } catch (e) {
      attesa();
      // Chiudere la finestra di Google non è un errore da mostrare
      if ((e as { code?: string }).code !== "auth/popup-closed-by-user") errore("Non sono riuscito a farti entrare con Google. Riprova.");
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (bottone.disabled) return;
    const dati = new FormData(form), email = String(dati.get("email")), password = String(dati.get("password"));
    errore("");
    attesa(modo === "recupera" ? "Invio in corso…" : modo === "crea" ? "Creazione in corso…" : "Accesso in corso…");
    try {
      if (modo === "recupera") {
        await recuperaPassword(email);
        return disegna("entra", `Ti ho mandato una mail a ${email.trim()} per scegliere una nuova password. Guarda anche nella posta indesiderata.`, dentro);
      }
      if (modo === "entra") await entraConEmail(email, password);
      else {
        await creaAccount(String(dati.get("nome")), email, password);
        await salvaNome(String(dati.get("nome"))).catch(() => {});   // l'account c'è già: il nome si cambia anche dopo
      }
      dentro();
    } catch (err) {
      errore(erroreAccesso(err));
      attesa();
    }
  };
}

// Al primo accesso il server prende il nome dall'email: ci metto quello appena scritto
async function salvaNome(nome: string) {
  const [primo, ...resto] = nome.trim().split(/\s+/);
  await chiedi("/api/me", "PUT", { ...(await chiedi<object>("/api/me")), nome: primo, cognome: resto.join(" ") });
}

type Invito = { app?: false; trip: { id: number; name: string; start: string; end: string }; persone: { name: string }[]; ci_sei: boolean } | { app: true; ci_sei: boolean };   // app: l'invito a Kippu, senza un viaggio

// Il link d'invito: che viaggio è, chi c'è già, e il bottone per entrare. Finisce col viaggio da aprire (null = nessuno, si va alla Home)
export async function invito(codice: string): Promise<string | null> {
  const pagina = (dentro: string) => (app().innerHTML = `<main class="accesso">${LOGO}<form>${dentro}<div role="alert"></div></form></main>`);
  const premuto = () => new Promise<void>((ok) => (app().querySelector("form")!.onsubmit = (e) => { e.preventDefault(); ok(); }));
  let i: Invito;
  try {
    i = await chiedi<Invito>(`/api/inviti/${encodeURIComponent(codice)}`);
  } catch (e) {
    pagina(`<h1>Invito</h1><p>${testo((e as ErroreServer).message)}</p><button class="btn redbtn">Vai ai tuoi viaggi</button>`);
    await premuto();
    return null;
  }
  if (i.ci_sei) return i.app ? null : String(i.trip.id);
  const giorno = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
  if (i.app) pagina(`<small>Sei invitato a usare</small><h1>Kippu</h1><p>Crea i tuoi viaggi e invita chi vuoi. Nell'app, ogni viaggio lo vede solo chi ne fa parte.</p><button class="btn redbtn">Inizia</button>`);
  else pagina(`<small>Sei invitato a</small><h1>${testo(i.trip.name)}</h1><div>${giorno(i.trip.start)} – ${giorno(i.trip.end)}</div>
    <small>Ci sono già: ${testo(i.persone.map((p) => p.name).join(", "))}</small><button class="btn redbtn">Unisciti</button>`);
  for (;;) {
    await premuto();
    const invia = app().querySelector<HTMLButtonElement>("form button")!;
    const scritta = invia.textContent;
    invia.disabled = true;
    invia.textContent = "Accesso in corso…";
    try {
      const { trip_id } = await chiedi<{ trip_id: number | null }>(`/api/inviti/${encodeURIComponent(codice)}`, "POST", {});
      return trip_id === null ? null : String(trip_id);
    } catch (e) {
      invia.disabled = false;
      invia.textContent = scritta;
      app().querySelector("[role=alert]")!.textContent = (e as ErroreServer).message;
    }
  }
}
