import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import './index.css'
import App from './App.tsx'
import { applicaAspetto, aspettoSalvato } from './lib/aspetto.ts'

// Subito, prima di disegnare: così non si vede un lampo dei colori predefiniti
applicaAspetto(aspettoSalvato())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)
