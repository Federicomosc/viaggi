// Il logo di Kippu: la K nera con la gamba rossa,
// lo "strappo" del biglietto.

type Props = {
  size?: number;   // il ? vuol dire "facoltativo"
};

function Logo({ size = 28 }: Props) {   // se non mi dai size, uso 28
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      {/* l'asta verticale */}
      <rect x="18" y="12" width="18" height="76" rx="3" fill="var(--nero)" />
      {/* il braccio in alto */}
      {/* il braccio: una fascia diagonale che parte dall'asta */}
      <polygon points="36,42.15 64,12 88,12 36,68" fill="var(--nero)" />
      {/* la gamba: parte esattamente dal bordo del braccio */}
      <polygon points="48.2,54.85 62.15,39.83 88,88 66,88" fill="var(--rosso)" />
    </svg>
  );
}

export default Logo;