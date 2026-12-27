import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from '@/App'
import { ThemeProvider } from '@/components/theme-provider'
import { cacheWorldMap } from '@/map/offline'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)

cacheWorldMap().catch((error: unknown) => console.warn('Could not cache the offline map', error))
