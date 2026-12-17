import { lazy, Suspense, useEffect, useState } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth, utenteLocale } from "./lib/firebase";
import { carica } from "./lib/api";
import { applicaAspetto } from "./lib/aspetto";
import type { Profilo } from "./lib/types";
import AccountPage, { ProfiloMancante } from "./pages/AccountPage";
import LoginPage from "./pages/LoginPage";
import TripsPage from "./pages/TripsPage";
import TripDetailPage from "./pages/TripDetailPage";
import InvitoPage from "./pages/InvitoPage";
import Benvenuto from "./components/Benvenuto";
import Avvisi from "./components/Avvisi";
import Protezione from "./components/Protezione";
import Panoramica from "./schede/Panoramica";
import Activities from "./schede/Activities";
import Bookings from "./schede/Booking";
import Checklist from "./schede/Checklist";
import Spese from "./schede/Spese";
import ModuloSpesa from "./schede/ModuloSpesa";
import Altro, { PaginaDocumenti } from "./schede/Altro";
import PaginaCitta from "./components/PaginaCitta";
// La mappa (con la libreria della cartina) si scarica solo quando la apri: il resto dell'app parte prima
const Mappa = lazy(() => import("./schede/Mappa"));
import "./App.css";
import Sagome from "./components/Sagome";

function App() {
  const location = useLocation();
  // undefined = Firebase sta ancora controllando, null = non sei entrato
  // Con il login locale sei già dentro: niente Firebase da aspettare
  const [utente, setUtente] = useState<User | null | undefined>(utenteLocale ?? undefined);
  useEffect(() => (utenteLocale ? undefined : onAuthStateChanged(auth, setUtente)), []);   // restituisce la funzione per smettere di ascoltare

  // Il tuo profilo, chiesto al server appena entri. Vale più della copia
  // dell'aspetto nel browser (magari l'hai cambiato da un altro dispositivo).
  // La risposta di /api/me, con l'utente a cui appartiene.
  // Se l'utente cambia (o esce), la risposta vecchia non vale più: nessuno vede il profilo di un altro.
  const [risposta, setRisposta] = useState<{ uid: string; profilo: Profilo | null }>();
  // undefined = in arrivo, null = il server non ha risposto bene
  const profilo = utente && risposta?.uid === utente.uid ? risposta.profilo : undefined;

  useEffect(() => {
    if (!utente) return;
    let vecchia = false;   // diventa true se nel frattempo l'utente è cambiato: la risposta non vale più
    carica("/api/me")
      .then((p: Profilo) => {
        if (vecchia) return;
        if (!p.email) return setRisposta({ uid: utente.uid, profilo: null });   // il server ha detto di no
        setRisposta({ uid: utente.uid, profilo: p });
        applicaAspetto(p);
      })
      .catch(() => !vecchia && setRisposta({ uid: utente.uid, profilo: null }));   // niente rete, o il server è caduto
    return () => {
      vecchia = true;
    };
  }, [utente]);

  function cambiaProfilo(p: Profilo) {
    if (utente) setRisposta({ uid: utente.uid, profilo: p });
    applicaAspetto(p);
  }

  if (utente === undefined) return null;
  if (utente === null) return <LoginPage />;

  return (
    <>
      {/* La prima volta che entri: come funziona Kippu */}
      <Benvenuto />
      {/* Gli avvisi in basso e i pannelli "Sei sicuro?" (lib/avvisi.ts) */}
      <Avvisi />
      {/* Se una pagina si rompe: un riquadro con Ricarica invece della pagina nera (components/Protezione.tsx) */}
      <Protezione percorso={location.pathname} pagina>
      <Routes>
        <Route path="/" element={<TripsPage profilo={profilo ?? null} />} />
        <Route
          path="/account"
          element={
            profilo ? (
              // key: per un altro utente la pagina riparte da zero (anche i campi del modulo)
              <AccountPage key={profilo.email} profilo={profilo} onCambia={cambiaProfilo} />
            ) : (
              <ProfiloMancante inArrivo={profilo === undefined} />
            )
          }
        />

        {/* Il link d'invito. Se non sei entrato vedi il login, e dopo sei ancora qui */}
        <Route path="/invito/:codice" element={<InvitoPage />} />

        {/* La pagina del viaggio è una cornice: le schede vanno al suo interno */}
        <Route path="/trips/:id" element={<TripDetailPage />}>
          {/* /trips/5 da solo → vai alla Panoramica */}
          <Route index element={<Navigate to="panoramica" replace />} />
          <Route path="panoramica" element={<Panoramica />} />
          <Route path="programma" element={<Activities />} />
          <Route path="prenotazioni" element={<Bookings />} />
          <Route path="valigia" element={<Checklist />} />
          <Route path="spese" element={<Spese />} />
          <Route path="spese/nuova" element={<ModuloSpesa />} />
          <Route path="spese/:spesaId" element={<ModuloSpesa />} />
          <Route path="altro" element={<Altro />} />
          <Route path="mappa" element={<Suspense fallback={<Sagome righe={2} />}><Mappa /></Suspense>} />
          <Route path="altro/documenti" element={<PaginaDocumenti />} />
          <Route path="citta/:nome" element={<PaginaCitta />} />
        </Route>
      </Routes>
      </Protezione>
    </>
  );
}

export default App;