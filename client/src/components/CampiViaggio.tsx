import type { useModulo } from "../lib/api";

type Campi = { name: string; start: string; end: string; code: string };

// I campi di un viaggio: gli stessi per crearlo (Home) e per modificarlo (pagina del viaggio)
function CampiViaggio({ modulo }: { modulo: ReturnType<typeof useModulo<Campi>> }) {
  const { valori, campo } = modulo;
  return (
    <>
      <label>
        Dove vai?
        <input {...campo("name")} required />
      </label>
      <label>
        Partenza
        <input type="date" {...campo("start")} required />
      </label>
      <label>
        Ritorno
        <input type="date" min={valori.start} {...campo("end")} required />
      </label>
      <label>
        Sigla (facoltativa)
        <input {...campo("code")} maxLength={4} placeholder="TYO" />
      </label>
    </>
  );
}

export default CampiViaggio;
