import { lazy, Suspense, useEffect, type CSSProperties } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router'
import { Celebrations } from './components/Celebrations'
import { TabBar, Toasts } from './components/ui'
import { useProfile } from './lib/hooks'
import { modeOf } from './lib/modes'
import Capture from './pages/Capture'
import Home from './pages/Home'
import Onboarding from './pages/Onboarding'

const Glance = lazy(() => import('./pages/Glance'))
const ImportPage = lazy(() => import('./pages/Import'))
const Me = lazy(() => import('./pages/Me'))
const Practice = lazy(() => import('./pages/Practice'))
const Flashcards = lazy(() => import('./pages/practice/Flashcards'))
const MockInterview = lazy(() => import('./pages/practice/MockInterview'))
const QuickDraw = lazy(() => import('./pages/practice/QuickDraw'))
const Research = lazy(() => import('./pages/Research'))
const Settings = lazy(() => import('./pages/Settings'))
const StoryDetail = lazy(() => import('./pages/StoryDetail'))
const Stories = lazy(() => import('./pages/Stories'))
const Prep = lazy(() => import('./pages/Prep'))
const PrepView = lazy(() => import('./pages/Prep').then((m) => ({ default: m.PrepView })))
const NO_NAV = ['/glance', '/practice/quickdraw', '/practice/mock', '/practice/cards']

export default function App() {
  const profile = useProfile()
  const loc = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])

  if (!profile) return null // first paint while IndexedDB opens (a few ms)
  const mode = modeOf(profile.mode)
  const style = { '--mode': mode.color, '--mode-ink': mode.ink } as CSSProperties

  if (!profile.onboarded && loc.pathname !== '/research')
    return (
      <div className="app no-nav" style={style}>
        <Onboarding />
        <Toasts />
        <Celebrations />
      </div>
    )

  const hideNav = NO_NAV.some((p) => loc.pathname.startsWith(p)) || /^\/prep\/.+/.test(loc.pathname)
  if (loc.pathname.startsWith('/glance'))
    return (
      <div style={style}>
        <Suspense fallback={null}>
          <Glance />
        </Suspense>
        <Toasts />
      </div>
    )

  return (
    <div className={`app${hideNav ? ' no-nav' : ''}`} style={style}>
      <Suspense fallback={null}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/capture" element={<Capture />} />
        <Route path="/import" element={<ImportPage />} />
        <Route path="/stories" element={<Stories />} />
        <Route path="/stories/:id" element={<StoryDetail />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/practice/quickdraw" element={<QuickDraw />} />
        <Route path="/practice/mock" element={<MockInterview />} />
        <Route path="/practice/cards" element={<Flashcards />} />
        <Route path="/prep" element={<Prep />} />
        <Route path="/prep/:id" element={<PrepView />} />
        <Route path="/me" element={<Me />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/research" element={<Research />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
      {!hideNav && <TabBar />}
      <Toasts />
      <Celebrations />
    </div>
  )
}
