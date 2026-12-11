// Le icone dell'app, disegnate a linee su un foglio 24×24.
// Tutte con le stesse regole: tratto da 2, punte e spigoli arrotondati.
// Prendono il colore del testo che le contiene (currentColor).

export const PERCORSI = {
  volo: "M21 12 C21 11.2 20.2 10.5 19 10.5 H14 L9.5 3.5 H7.5 L10 10.5 H5.5 L4 8.5 H2.5 L3.5 12 L2.5 15.5 H4 L5.5 13.5 H10 L7.5 20.5 H9.5 L14 13.5 H19 C20.2 13.5 21 12.8 21 12 Z",
  hotel: "M3 5 V19 M3 15 H21 V19 M21 15 V12 A2 2 0 0 0 19 10 H10 V15 M5.5 12.5 A1.5 1.5 0 1 0 8.5 12.5 A1.5 1.5 0 1 0 5.5 12.5 Z",
  treno: "M8 3 H16 A3 3 0 0 1 19 6 V14 A3 3 0 0 1 16 17 H8 A3 3 0 0 1 5 14 V6 A3 3 0 0 1 8 3 Z M5 10 H19 M9 13.5 H9.01 M15 13.5 H15.01 M8 21 L10 17 M16 21 L14 17",
  altro: "M5 5 H19 A2 2 0 0 1 21 7 V9.5 A2.5 2.5 0 0 0 21 14.5 V17 A2 2 0 0 1 19 19 H5 A2 2 0 0 1 3 17 V14.5 A2.5 2.5 0 0 0 3 9.5 V7 A2 2 0 0 1 5 5 Z M15 5 V7 M15 11 V13 M15 17 V19",
  posizione: "M20 4 L4 11 L11 13 L13 20 Z",   // la freccia "dove sono" (come su Mappe)
  luogo: "M12 21 C12 21 19 15 19 9.5 A7 7 0 0 0 5 9.5 C5 15 12 21 12 21 Z M9.5 9.5 A2.5 2.5 0 1 0 14.5 9.5 A2.5 2.5 0 1 0 9.5 9.5 Z",
  visita: "M3 9 L12 4 L21 9 Z M6 12 V17 M10 12 V17 M14 12 V17 M18 12 V17 M4 20 H20",
  cibo: "M6 3 V8 A2 2 0 0 0 10 8 V3 M8 3 V21 M17 21 V3 C15 4.5 14 7 14 10 C14 12 15.5 13 17 13",
  ciotola: "M3 11 H21 C21 15.5 17 19 12 19 C7 19 3 15.5 3 11 Z M9 21 H15 M13 3 L11 8 M18 4 L14 8",
  shopping: "M6 7 H18 L19 21 H5 Z M9 10 V6 A3 3 0 0 1 15 6 V10",
  piedi: "M12.5 4 A1.5 1.5 0 1 0 15.5 4 A1.5 1.5 0 1 0 12.5 4 Z M10 21 L12 15 L15 17 V21 M12 15 L13 9 L9 11 V14 M13 9 L16 12 H19",
  calendario: "M5 5 H19 A2 2 0 0 1 21 7 V19 A2 2 0 0 1 19 21 H5 A2 2 0 0 1 3 19 V7 A2 2 0 0 1 5 5 Z M3 10 H21 M8 3 V7 M16 3 V7",
  valigia: "M6 7 H18 A2 2 0 0 1 20 9 V18 A2 2 0 0 1 18 20 H6 A2 2 0 0 1 4 18 V9 A2 2 0 0 1 6 7 Z M9 7 V4.5 A1 1 0 0 1 10 3.5 H14 A1 1 0 0 1 15 4.5 V7 M9 11 V16 M15 11 V16",
  invita: "M2.5 20 V19 A4.5 4.5 0 0 1 7 14.5 H11 A4.5 4.5 0 0 1 15.5 19 V20 M5.5 7 A3.5 3.5 0 1 0 12.5 7 A3.5 3.5 0 1 0 5.5 7 Z M19 8 V14 M16 11 H22",
  copia: "M11 9 H18 A2 2 0 0 1 20 11 V18 A2 2 0 0 1 18 20 H11 A2 2 0 0 1 9 18 V11 A2 2 0 0 1 11 9 Z M15 9 V6 A2 2 0 0 0 13 4 H6 A2 2 0 0 0 4 6 V13 A2 2 0 0 0 6 15 H9",
  fatto: "M5 12.5 L10 17 L19 7",
  link: "M10 13 A5 5 0 0 0 17.5 13.5 L20.5 10.5 A5 5 0 0 0 13.5 3.5 L11.8 5.2 M14 11 A5 5 0 0 0 6.5 10.5 L3.5 13.5 A5 5 0 0 0 10.5 20.5 L12.2 18.8",
  piu: "M12 5 V19 M5 12 H19",
  documento: "M7 3 H14 L19 8 V19 A2 2 0 0 1 17 21 H7 A2 2 0 0 1 5 19 V5 A2 2 0 0 1 7 3 Z M14 3 V8 H19 M9 13 H15 M9 17 H13",
  soldi: "M17.5 6.5 A7 7 0 1 0 17.5 17.5 M4.5 10 H13 M4.5 14 H13",
  chiudi: "M6 6 L18 18 M18 6 L6 18",
  indietro: "M15 5 L8 12 L15 19",
  avanti: "M9 5 L16 12 L9 19",
  casa: "M4 10.5 L12 4 L20 10.5 V19 A1 1 0 0 1 19 20 H5 A1 1 0 0 1 4 19 Z M10 20 V14 H14 V20",
  mappa: "M9 4 L3 6 V20 L9 18 L15 20 L21 18 V4 L15 6 Z M9 4 V18 M15 6 V20",
  griglia: "M4 4 H10 V10 H4 Z M14 4 H20 V10 H14 Z M4 14 H10 V20 H4 Z M14 14 H20 V20 H14 Z",
  menu: "M4 12 A1 1 0 1 0 6 12 A1 1 0 1 0 4 12 Z M11 12 A1 1 0 1 0 13 12 A1 1 0 1 0 11 12 Z M18 12 A1 1 0 1 0 20 12 A1 1 0 1 0 18 12 Z",
};

// I nomi delle icone: solo quelli che esistono qui sopra
export type NomeIcona = keyof typeof PERCORSI;

type Props = {
  nome: NomeIcona;
  size?: number;
};

function Icona({ nome, size = 20 }: Props) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d={PERCORSI[nome]}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default Icona;