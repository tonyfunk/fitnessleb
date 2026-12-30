import { setText } from './format'
import type { Exercise, SessionLog } from './types'

/** Secondes restantes d'après l'heure réelle ; négatif une fois le repos dépassé. */
export function remaining(endsAt: number, now: number): number {
  return Math.ceil((endsAt - now) / 1000)
}

/** Ce qui vient après le repos, ou null si toutes les séries sont faites. */
export function nextSetLabel(session: SessionLog, exercises: Map<string, Exercise>): string | null {
  for (const e of session.exercises) {
    if (e.status !== 'prévu') continue
    const i = e.sets.findIndex((s) => !s.done)
    const ex = exercises.get(e.exerciseId)
    if (i >= 0 && ex) return `${ex.name} · série ${i + 1} · ${setText(e.sets[i], ex)}`
  }
  return null
}
