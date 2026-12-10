import type { useModulo } from "../lib/api";
import CalendarioViaggio from "./CalendarioViaggio";

type Campi = { name: string; start: string; end: string; code: string };

// I campi di un viaggio: gli stessi per crearlo (Home) e per modificarlo (pagina del viaggio)
function CampiViaggio({ modulo }: { modulo: ReturnType<typeof useModulo<Campi>> }) {
  const { valori, setValori, campo } = modulo;
  return (
    <>
      <label>
        Dove vai?
        <input {...campo("name")} required />
      </label>
      {/* Partenza e ritorno nello stesso calendario */}
      <CalendarioViaggio start={valori.start} end={valori.end} onCambia={(start, end) => setValori({ ...valori, start, end })} />
      <label>
        Sigla (facoltativa)
        <input {...campo("code")} maxLength={4} placeholder="TYO" />
      </label>
    </>
  );
}

export default CampiViaggio;
