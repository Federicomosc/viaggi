// I file che partono dal telefono: le foto si rimpiccioliscono qui prima di partire, così stanno nei 4 MB
// (li usano components/Allegati e components/LeggiPrenotazione)
import { inviaFile } from "./api";
import { avvisa } from "./avvisi";

const MASSIMO = 4 * 1024 * 1024;

// Una foto del telefono (anche HEIC) diventa un JPEG di al massimo 2000 pixel
export async function rimpicciolisci(file: File): Promise<{ dati: Blob; nome: string }> {
  if (!file.type.startsWith("image/")) return { dati: file, nome: file.name };
  const foto = await createImageBitmap(file);
  const scala = Math.min(1, 2000 / Math.max(foto.width, foto.height));
  const tela = document.createElement("canvas");
  tela.width = Math.round(foto.width * scala);
  tela.height = Math.round(foto.height * scala);
  tela.getContext("2d")!.drawImage(foto, 0, 0, tela.width, tela.height);
  const dati = await new Promise<Blob>((ok, no) => tela.toBlob((b) => (b ? ok(b) : no(new Error("foto"))), "image/jpeg", 0.85));
  return { dati, nome: file.name.replace(/\.[^.]*$/, "") + ".jpg" };
}

// Rimpicciolisce e invia un file; false se non è partito (troppo grande o errore)
export async function mandaFile(file: File, tripId: number, bookingId: number | null) {
  const { dati, nome } = await rimpicciolisci(file).catch(() => ({ dati: file as Blob, nome: file.name }));
  if (dati.size > MASSIMO) {
    avvisa("Il file è troppo grande: massimo 4 MB");
    return false;
  }
  const dove = `/api/trips/${tripId}/allegati?nome=${encodeURIComponent(nome)}${bookingId ? `&prenotazione=${bookingId}` : ""}`;
  return !!(await inviaFile(dove, dati));
}

