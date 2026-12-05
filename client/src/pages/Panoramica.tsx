import { useOutletContext } from "react-router";
import type { Trip } from "../types";

// La scheda Panoramica. Per ora è un segnaposto:
// la riempiamo nella tappa 7.
function Panoramica() {
  const trip = useOutletContext<Trip>();   // il viaggio arriva dalla cornice

  return (
    <>
      <h2>Panoramica</h2>
      <p>Qui arriveranno il prossimo biglietto, il percorso e le cose da sistemare di {trip.name}.</p>
    </>
  );
}

export default Panoramica;