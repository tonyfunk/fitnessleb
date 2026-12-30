import { useEffect, useRef, useState } from 'react'
import { DailyLog } from './screens/DailyLog'
import { History, SessionDetail } from './screens/History'
import { Progress } from './screens/Progress'
import { Recap } from './screens/Recap'
import { SettingsScreen } from './screens/SettingsScreen'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'
import { beep, unlockAudio, useNow, vibrate } from './ui/device'
import { go, useRoute, useSettings } from './ui/hooks'
import { Icon, type IconName } from './ui/icons'
import { UpdateBar } from './ui/UpdateBar'

export function App() {
  const route = useRoute()
  const [, page, arg] = route.split('/')
  const id = Number(arg)
  return (
    <div className="mx-auto min-h-dvh max-w-lg px-2">
      <ErrorBanner />
      <RestAlarm />
      <Theme />
      {page === 'seance' ? <Workout id={id} />
        : page === 'fin' ? <Recap id={id} />
          : page === 'reglages' ? <SettingsScreen />
            : page === 'historique' && arg ? <SessionDetail id={id} />
              : <Main page={page} />}
    </div>
  )
}

const TABS: { path: string; label: string; icon: IconName }[] = [
  { path: '', label: "Aujourd'hui", icon: 'today' },
  { path: 'progres', label: 'Progrès', icon: 'chart' },
  { path: 'historique', label: 'Historique', icon: 'calendar' },
  { path: 'quotidien', label: 'Quotidien', icon: 'heart' },
]

function Main({ page }: { page: string }) {
  return (
    <>
      <main className={`${page ? 'pt-[env(safe-area-inset-top)]' : ''} pb-[calc(88px+env(safe-area-inset-bottom))]`}>
        <UpdateBar />
        {page === 'progres' ? <Progress /> : page === 'historique' ? <History /> : page === 'quotidien' ? <DailyLog /> : <Today />}
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]" aria-label="Écrans">
        <div className="mx-auto grid max-w-lg grid-cols-4">
          {TABS.map((t) => {
            const on = t.path === (page ?? '')
            return (
              <button key={t.path} aria-current={on ? 'page' : undefined} onClick={() => go(`/${t.path}`)}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-semibold ${on ? 'text-ink' : 'text-ink-2'}`}>
                <span className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${on ? 'bg-brand text-on-brand' : ''}`}><Icon name={t.icon} /></span>{t.label}
              </button>
            )
          })}
        </div>
      </nav>
    </>
  )
}

function Theme() {
  const theme = useSettings()?.theme
  useEffect(() => {
    if (!theme) return
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('theme', theme) } catch { /* facultatif */ }
    // Le thème se change dans les réglages ; les autres écrans fixent eux-mêmes la barre d'état.
    if (location.hash === '#/reglages') {
      const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg')
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', bg.trim())
    }
  }, [theme])
  return null
}

/** Une écriture qui échoue ne doit jamais passer inaperçue. */
function ErrorBanner() {
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const on = (e: PromiseRejectionEvent) => setError(e.reason instanceof Error ? e.reason.message : String(e.reason))
    window.addEventListener('unhandledrejection', on)
    return () => window.removeEventListener('unhandledrejection', on)
  }, [])
  if (!error) return null
  return (
    <div role="alert" className="fixed inset-x-2 top-[max(8px,env(safe-area-inset-top))] z-50 mx-auto max-w-lg rounded-2xl bg-ink p-4 text-bg">
      <b>Une action a échoué.</b> Vérifie que ta dernière saisie est bien affichée.
      <span className="block text-sm opacity-80">{error}</span>
      <button className="btn mt-2 w-full bg-bg text-ink" onClick={() => setError(null)}>Compris</button>
    </div>
  )
}

/** Sonne à la fin du repos, quel que soit l'écran affiché. */
function RestAlarm() {
  const settings = useSettings()
  const timer = settings?.timer
  const now = useNow(200, !!timer)
  const fired = useRef(0)
  useEffect(() => {
    document.addEventListener('pointerdown', unlockAudio)
    return () => document.removeEventListener('pointerdown', unlockAudio)
  }, [])
  useEffect(() => {
    if (!settings || !timer || now < timer.endsAt || fired.current === timer.endsAt) return
    fired.current = timer.endsAt
    // Pas de sonnerie en retard au déverrouillage ou au rechargement.
    if (now - timer.endsAt > 3000) return
    if (settings.sound) beep()
    if (settings.vibration) vibrate()
  }, [settings, timer, now])
  return null
}
