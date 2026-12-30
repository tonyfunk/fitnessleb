import { useEffect, useRef, useState } from 'react'
import { Recap } from './screens/Recap'
import { Today } from './screens/Today'
import { Workout } from './screens/Workout'
import { beep, unlockAudio, useNow, vibrate } from './ui/device'
import { useRoute, useSettings } from './ui/hooks'

export function App() {
  const route = useRoute()
  const [, page, arg] = route.split('/')
  const id = Number(arg)
  return (
    <div className="mx-auto min-h-dvh max-w-lg px-2">
      <ErrorBanner />
      <RestAlarm />
      {page === 'seance' ? <Workout id={id} /> : page === 'fin' ? <Recap id={id} /> : <Main page={page} />}
    </div>
  )
}

function Main(_: { page: string }) {
  return <main className="pt-[env(safe-area-inset-top)] pb-28"><Today /></main>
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
