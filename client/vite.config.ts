import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,   // raggiungibile anche dal telefono, nella stessa rete Wi-Fi
    proxy: { "/api": "http://localhost:3001" },
  },
});