import { useEffect, useState } from "react";
import { Routes, Route, Navigate } from "react-router";
import { onAuthStateChanged, type User } from "firebase/auth";
import { auth } from "./lib/firebase";
import { carica } from "./lib/api";
import { applicaAspetto } from "./lib/aspetto";
import type { Profilo } from "./lib/types";
import AccountPage from "./pages/AccountPage";
import LoginPage from "./pages/LoginPage";
import TripsPage from "./pages/TripsPage";
import TripDetailPage from "./pages/TripDetailPage";
import Panoramica from "./schede/Panoramica";
import Activities from "./schede/Activities";
import Bookings from "./schede/Booking";
import Checklist from "./schede/Checklist";
import "./App.css";

function App() {
  // undefined = Firebase sta ancora controllando, null = non sei entrato
  const [utente, setUtente] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setUtente), []);   // restituisce la funzione per smettere di ascoltare

  // Il tuo profilo, chiesto al server appena entri. Vale più della copia
  // dell'aspetto nel browser (magari l'hai cambiato da un altro dispositivo).
  const [profilo, setProfilo] = useState<Profilo | null>(null);
  useEffect(() => {
    if (!utente) return;
    carica("/api/me").then((p: Profilo) => {
      if (!p.email) return;              // il server ha detto di no: api.ts ti ha già fatto uscire
      setProfilo(p);
      applicaAspetto(p);
    });
  }, [utente]);

  function cambiaProfilo(p: Profilo) {
    setProfilo(p);
    applicaAspetto(p);
  }

  if (utente === undefined) return null;
  if (utente === null) return <LoginPage />;

  return (
    <Routes>
      <Route path="/" element={<TripsPage profilo={profilo} />} />
      <Route path="/account" element={profilo && <AccountPage profilo={profilo} onCambia={cambiaProfilo} />} />

      {/* La pagina del viaggio è una cornice: le schede vanno al suo interno */}
      <Route path="/trips/:id" element={<TripDetailPage />}>
        {/* /trips/5 da solo → vai alla Panoramica */}
        <Route index element={<Navigate to="panoramica" replace />} />
        <Route path="panoramica" element={<Panoramica />} />
        <Route path="programma" element={<Activities />} />
        <Route path="prenotazioni" element={<Bookings />} />
        <Route path="valigia" element={<Checklist />} />
      </Route>
    </Routes>
  );
}

export default App;