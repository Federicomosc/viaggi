import { Routes, Route } from "react-router";
import TripsPage from "./pages/TripsPage";
import TripDetailPage from "./pages/TripDetailPage";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<TripsPage />} />
      <Route path="/trips/:id" element={<TripDetailPage />} />
    </Routes>
  );
}

export default App;