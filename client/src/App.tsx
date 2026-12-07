import { Routes, Route, Navigate } from "react-router";
import TripsPage from "./pages/TripsPage";
import TripDetailPage from "./pages/TripDetailPage";
import Panoramica from "./schede/Panoramica";
import Activities from "./schede/Activities";
import Bookings from "./schede/Booking";
import Checklist from "./schede/Checklist";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<TripsPage />} />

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