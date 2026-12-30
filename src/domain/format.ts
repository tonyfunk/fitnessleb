import type { Exercise } from './types'

/** « 42,5 » ou « 42.5 » → 42.5 ; texte vide ou invalide → null */
export function parseDecimal(text: string): number | null {
  const t = text.trim().replace(',', '.')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return null
  return Number(t)
}

export const round2 = (n: number) => Math.round(n * 100) / 100

export function num(n: number, digits = 2): string {
  return n.toLocaleString('fr-FR', { maximumFractionDigits: digits })
}

export const kg = (n: number) => `${num(n)} kg`

export function dayKey(ts: number): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Date locale à midi, à l'abri des changements d'heure */
export function fromDayKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 12)
}

export function addDays(key: string, n: number): string {
  const d = fromDayKey(key)
  d.setDate(d.getDate() + n)
  return dayKey(d.getTime())
}

/** Jours calendaires entre deux instants */
export function daysBetween(a: number, b: number): number {
  return Math.round((fromDayKey(dayKey(b)).getTime() - fromDayKey(dayKey(a)).getTime()) / 86_400_000)
}

export function longDate(ts: number): string {
  return new Date(ts).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
}

export function shortDate(ts: number): string {
  return new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export function clock(sec: number): string {
  const s = Math.abs(sec)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export function duration(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000))
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')}`
}

export function range(ex: Exercise): string {
  const r = ex.repMin === ex.repMax ? `${ex.repMin}` : `${ex.repMin}-${ex.repMax}`
  return ex.unit === 's' ? `${r} s` : `${r} reps`
}

export function setText(s: { weight: number | null; reps: number | null }, ex: Exercise): string {
  const r = ex.unit === 's' ? `${s.reps ?? '–'} s` : `${s.reps ?? '–'}`
  return ex.weighted ? `${s.weight === null ? '–' : num(s.weight)} × ${r}` : r
}
