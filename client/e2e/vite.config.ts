import { defineConfig } from "vite";

// Senza proxy: dalle prove non si arriva mai al server vero. La cartella a parte lascia in pace `npm run dev`, se è acceso
export default defineConfig({ cacheDir: "node_modules/.vite-prove" });
