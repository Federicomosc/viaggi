// Una foto tonda: la tua di Google, o quella passata in `foto` (anche null = nessuna).
// Se non c'è (o non si carica), un cerchio con l'iniziale.
import { useState } from "react";
import { auth } from "../lib/firebase";
import "./Avatar.css";

function Avatar({ nome, size, foto: daMostrare }: { nome: string; size: number; foto?: string | null }) {
  const foto = daMostrare === undefined ? auth.currentUser?.photoURL : daMostrare;
  const [rotta, setRotta] = useState(false);   // true se la foto non si è caricata

  if (foto && !rotta) {
    // no-referrer: le foto di Google a volte non si caricano se sanno da che sito arrivi
    return (
      <img className="avatar" src={foto} alt="" width={size} height={size}
        referrerPolicy="no-referrer" onError={() => setRotta(true)} />
    );
  }
  return (
    <span className="avatar avatar-iniziale" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {nome.charAt(0).toUpperCase()}
    </span>
  );
}

export default Avatar;
