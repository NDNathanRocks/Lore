import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { play, unlockAudio } from './lib/sound'
import './styles/index.css'

// One quiet tap for anything pressable. Elements with their own sound opt out with data-sound="own".
const PRESSABLE = 'button, a.btn, a.chip, .tab, .tab-capture, [role="tab"], summary, .icon-btn'
document.addEventListener(
  'pointerdown',
  (e) => {
    unlockAudio()
    const el = (e.target as Element | null)?.closest?.(PRESSABLE) as HTMLElement | null
    if (el && !el.closest('[data-sound="own"]') && !(el as HTMLButtonElement).disabled) play('tap')
  },
  { passive: true },
)
document.addEventListener('keydown', unlockAudio, { once: true })

// Warm up the AI layer once the first screen is up.
const idle = (cb: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(cb) : setTimeout(cb, 1500))
idle(() => void import('./lib/ai/tasks'))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)
