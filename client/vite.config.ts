import { defineConfig } from 'vite'
import { pezzi } from './strumenti/pezzi.ts'

// https://vite.dev/config/
export default defineConfig({
  plugins: [pezzi()],
  server: {
    proxy: { "/api": "http://localhost:3001" },
  },
});
