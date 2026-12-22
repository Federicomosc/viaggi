// Quali fotogrammi di un video vale la pena far leggere: le scritte spesso restano solo un paio di secondi.

// I secondi da guardare: uno al secondo, al massimo 60 (nei video lunghi si diradano)
export function momenti(durata: number) {
  const n = Math.min(60, Math.max(4, Math.ceil(durata)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * durata) / n);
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
