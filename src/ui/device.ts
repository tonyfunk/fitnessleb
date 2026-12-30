import { useEffect, useState } from 'react'

/* Son : le contexte audio doit être réveillé par un geste (iOS), y compris après verrouillage. */
let audio: AudioContext | null = null

export function unlockAudio() {
  try {
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch { /* pas de son disponible */ }
}

export function beep() {
  if (!audio || audio.state !== 'running') return
  const t = audio.currentTime
  for (const [i, f] of [880, 880, 1320].entries()) {
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.frequency.value = f
    osc.connect(gain).connect(audio.destination)
    const at = t + i * 0.22
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(0.5, at + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
    osc.start(at)
    osc.stop(at + 0.2)
  }
}

export function vibrate() {
  navigator.vibrate?.([200, 100, 200, 100, 400])
}

/** Garde l'écran allumé tant que `active` ; le verrou est repris au retour dans l'app. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const take = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const l = await navigator.wakeLock.request('screen')
        if (stopped) void l.release()
        else lock = l
      } catch { /* refusé, par exemple en économie d'énergie */ }
    }
    void take()
    document.addEventListener('visibilitychange', take)
    // Certains navigateurs exigent un geste : on réessaie au toucher.
    document.addEventListener('pointerup', take)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', take)
      document.removeEventListener('pointerup', take)
      void lock?.release()
    }
  }, [active])
}

/** Heure courante, rafraîchie régulièrement et dès le retour au premier plan. */
export function useNow(every = 1000, active = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, every)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [every, active])
  return now
}

export async function askPersistence(): Promise<boolean | null> {
  if (!navigator.storage?.persist) return null
  try { return (await navigator.storage.persisted()) || (await navigator.storage.persist()) } catch { return null }
}

/** Accorde la barre d'état du téléphone au haut de l'écran affiché. */
export function useStatusBar(color: '--brand' | '--surface' | '--soft', active = true) {
  useEffect(() => {
    if (!active) return
    const paint = (name: string) => document.querySelector('meta[name=theme-color]')
      ?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue(name).trim())
    paint(color)
    return () => paint('--bg')
  }, [color, active])
}
