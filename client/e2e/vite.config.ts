import { defineConfig } from "vite";

// Senza proxy: dalle prove non si arriva mai al server vero. La cartella a parte lascia in pace `npm run dev`, se è acceso
// envDir: false = i file .env del computer non si leggono: le prove usano solo valori inventati
export default defineConfig({ envDir: false, cacheDir: "node_modules/.vite-prove", build: { outDir: "test-results/app", emptyOutDir: true } });
