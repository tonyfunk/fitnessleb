import { CATALOG } from '../src/domain/catalog'
import type { Performance } from '../src/domain/progression'

export const DAY = 86_400_000
export const T0 = new Date(2027, 0, 4, 18).getTime()
export const ex = (id: string) => CATALOG.find((e) => e.id === id)!

export function perf(day: number, rows: [number | null, number, number | null, boolean?][], over: Partial<Performance> = {}): Performance {
  return {
    date: T0 + day * DAY, week: 4, pain: false, target: null,
    sets: rows.map(([weight, reps, rir, done = true]) => ({ weight, reps, rir, done })),
    ...over,
  }
}
