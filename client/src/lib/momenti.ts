// Quali fotogrammi di un video vale la pena far leggere: le scritte spesso restano solo un paio di secondi.

// I secondi da guardare: uno al secondo, al massimo 60 (nei video lunghi si diradano)
export function momenti(durata: number) {
  const n = Math.min(60, Math.max(4, Math.ceil(durata)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * durata) / n);
}

// Il suono come file WAV: un canale, 16 bit. I campioni vanno da -1 a 1
export function wav(campioni: Float32Array, hz: number) {
  const v = new DataView(new ArrayBuffer(44 + campioni.length * 2)), scrivi = (dove: number, t: string) => [...t].forEach((c, i) => v.setUint8(dove + i, c.charCodeAt(0)));
  scrivi(0, "RIFF"); v.setUint32(4, 36 + campioni.length * 2, true); scrivi(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, hz, true); v.setUint32(28, hz * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  scrivi(36, "data"); v.setUint32(40, campioni.length * 2, true);
  campioni.forEach((c, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, c)) * 32767, true));
  return v.buffer;
}

// Quali tenere: il primo e quelli più diversi dal fotogramma prima, nell'ordine del video.
// impronte: gli stessi fotogrammi piccolissimi, come numeri (i pixel)
export function piuDiversi(impronte: ArrayLike<number>[], quanti: number) {
  const salto = impronte.map((a, i) => {
    if (!i) return Infinity;
    let d = 0;
    for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - impronte[i - 1][k]);
    return d;
  });
  return salto.map((_, i) => i).sort((a, b) => salto[b] - salto[a]).slice(0, quanti).sort((a, b) => a - b);
}
