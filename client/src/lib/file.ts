// I file che partono dal telefono: le foto si rimpiccioliscono qui prima di partire, così stanno nei 4 MB
import { ErroreServer } from "./api";
import { momenti, piuDiversi, wav } from "./momenti";

const MASSIMO = 4 * 1024 * 1024;

// Un'immagine (o il fotogramma fermo di un video) come JPEG, col lato lungo di al massimo `lato` pixel
function jpeg(cosa: CanvasImageSource, larga: number, alta: number, lato: number, qualita: number) {
  const scala = Math.min(1, lato / Math.max(larga, alta));
  const tela = document.createElement("canvas");
  tela.width = Math.round(larga * scala);
  tela.height = Math.round(alta * scala);
  tela.getContext("2d")!.drawImage(cosa, 0, 0, tela.width, tela.height);
  return new Promise<Blob>((ok, no) => tela.toBlob((b) => (b ? ok(b) : no(new Error("foto"))), "image/jpeg", qualita));
}

// Una foto del telefono (anche HEIC) diventa un JPEG di al massimo 2000 pixel
async function rimpicciolisci(file: File): Promise<{ dati: Blob; nome: string }> {
  if (!file.type.startsWith("image/")) return { dati: file, nome: file.name };
  const foto = await createImageBitmap(file);
  const dati = await jpeg(foto, foto.width, foto.height, 2000, 0.85);
  return { dati, nome: file.name.replace(/\.[^.]*$/, "") + ".jpg" };
}

// Il file pronto da mandare: rimpicciolito se è una foto, mai oltre i 4 MB
export async function prepara(file: File) {
  const pronto = await rimpicciolisci(file).catch(() => ({ dati: file as Blob, nome: file.name }));
  if (pronto.dati.size > MASSIMO) throw new ErroreServer("Il file è troppo grande: massimo 4 MB", 400);
  return pronto;
}

// Un evento del video, o un errore se non arriva: un formato che il telefono non conosce può restare muto
const evento = (v: HTMLVideoElement, nome: string) => new Promise<void>((ok, no) => {
  const fine = setTimeout(() => no(new Error(nome)), 15_000);
  v.addEventListener(nome, () => { clearTimeout(fine); ok(); }, { once: true });
  v.addEventListener("error", () => { clearTimeout(fine); no(new Error("video")); }, { once: true });
});

const FOTOGRAMMI = 30;   // lo stesso limite di server/src/leggi.ts
const LATO = 800;   // le scritte sui video si leggono ancora
async function daVideo(file: File, posti: number): Promise<Blob[]> {
  const v = document.createElement("video");
  Object.assign(v, { muted: true, playsInline: true, preload: "auto", src: URL.createObjectURL(file) });
  try {
    const pronto = evento(v, "loadeddata");
    v.load();   // sull'iPhone senza questo non parte
    await pronto;
    if (!v.videoWidth || !Number.isFinite(v.duration)) throw new Error("video");
    const foto: Blob[] = [], impronte: Uint8ClampedArray[] = [];
    const mini = Object.assign(document.createElement("canvas"), { width: 24, height: 24 }).getContext("2d", { willReadFrequently: true })!;
    for (const t of momenti(v.duration)) {
      const arrivato = evento(v, "seeked");
      v.currentTime = t;
      await arrivato;
      foto.push(await jpeg(v, v.videoWidth, v.videoHeight, LATO, 0.65));
      mini.drawImage(v, 0, 0, 24, 24);
      impronte.push(mini.getImageData(0, 0, 24, 24).data);
    }
    return piuDiversi(impronte, posti).map((i) => foto[i]);
  } catch {
    throw new ErroreServer("Non riesco ad aprire questo video. Prova con un altro formato (MP4) o con qualche screenshot", 400);
  } finally {
    URL.revokeObjectURL(v.src);
    v.removeAttribute("src");
  }
}

// La voce del video, leggera: 8000 campioni al secondo bastano a capire le parole. null se il video è muto o il telefono non la sa aprire
// shortcut: solo i primi 90 secondi e video fino a 200 MB, per stare nei 4 MB coi fotogrammi; se servono reel più lunghi, mandarla in due volte
const HZ = 8000;
async function voceDi(file: File): Promise<Blob | null> {
  if (file.size > 200 * 1024 * 1024) return null;
  try {
    const suono = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await file.arrayBuffer());
    return new Blob([wav(suono.getChannelData(0).subarray(0, HZ * 90), HZ)]);
  } catch {
    return null;
  }
}

const base64 = (b: Blob) => new Promise<string>((ok, no) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1]);
  r.onerror = () => no(r.error);
  r.readAsDataURL(b);
});

// Video e screenshot → il corpo da mandare al server: al massimo 30 JPEG in base64, più la voce, la descrizione e il link.
// Il video non parte mai dal telefono, solo i fotogrammi e la voce (del primo video)
export async function fotogrammi(files: File[], descrizione: string, link: string) {
  let foto: Blob[] = [];
  const primo = files.find((f) => f.type.startsWith("video/")), voce = primo ? await voceDi(primo) : null;
  for (const [i, f] of files.entries()) {
    const posti = Math.floor((FOTOGRAMMI - foto.length) / (files.length - i));   // il posto si divide tra i file che restano
    if (posti < 1) break;
    if (f.type.startsWith("video/")) foto.push(...(await daVideo(f, posti)));
    else {
      const img = await createImageBitmap(f).catch(() => { throw new ErroreServer("Non riesco ad aprire questa foto", 400); });
      foto.push(await jpeg(img, img.width, img.height, 1400, 0.8));
    }
  }
  // Un video molto dettagliato può sforare i 4 MB (il base64 pesa un terzo in più): se ne lascia uno sì e uno no
  while (foto.length > 1 && foto.reduce((t, f) => t + f.size, voce?.size ?? 0) * 1.4 > MASSIMO) foto = foto.filter((_, i) => i % 2 === 0);
  const corpo = new Blob([JSON.stringify({ link, descrizione, foto: await Promise.all(foto.map(base64)), voce: voce ? await base64(voce) : undefined })], { type: "application/octet-stream" });
  return { corpo, muto: !!primo && !voce };
}
