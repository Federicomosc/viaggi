// I file che partono dal telefono: le foto si rimpiccioliscono qui prima di partire, così stanno nei 4 MB
import { ErroreServer } from "./api";

const MASSIMO = 4 * 1024 * 1024;

// Una foto del telefono (anche HEIC) diventa un JPEG di al massimo 2000 pixel
async function rimpicciolisci(file: File): Promise<{ dati: Blob; nome: string }> {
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

// Il file pronto da mandare: rimpicciolito se è una foto, mai oltre i 4 MB
export async function prepara(file: File) {
  const pronto = await rimpicciolisci(file).catch(() => ({ dati: file as Blob, nome: file.name }));
  if (pronto.dati.size > MASSIMO) throw new ErroreServer("Il file è troppo grande: massimo 4 MB", 400);
  return pronto;
}
