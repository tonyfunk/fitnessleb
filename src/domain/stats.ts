import { addDays, dayKey, fromDayKey, round2 } from './format'
import type { Daily, Exercise, SessionLog, WorkoutSet } from './types'

/** 1RM estimé, formule d'Epley, reps en réserve comprises. */
export function e1rm(weight: number, reps: number, rir: number | null): number {
  const total = reps + (rir ?? 0)
  if (weight <= 0 || reps <= 0) return 0
  return total <= 1 ? weight : weight * (1 + total / 30)
}

export const doneSets = (sets: WorkoutSet[]) => sets.filter((s) => s.done)

export function volumeOf(session: SessionLog, exercises: Map<string, Exercise>): number {
  let total = 0
  for (const e of session.exercises) {
    const ex = exercises.get(e.exerciseId)
    if (!ex?.weighted) continue
    for (const s of doneSets(e.sets)) total += (s.weight ?? 0) * (s.reps ?? 0) * ex.volumeFactor
  }
  return round2(total)
}

/** Fin réelle : si on a oublié de terminer, on retient la dernière série validée. */
export function effectiveEnd(session: SessionLog, now: number): number {
  const last = Math.max(session.startedAt, ...session.exercises.flatMap((e) => e.sets.map((s) => s.doneAt ?? 0)))
  return now - last > 3_600_000 ? last : now
}

export interface Best { weight: number; e1rm: number; reps: number }

export function bestOf(sets: WorkoutSet[]): Best {
  return doneSets(sets).reduce<Best>(
    (b, s) => ({
      weight: Math.max(b.weight, s.weight ?? 0),
      e1rm: Math.max(b.e1rm, e1rm(s.weight ?? 0, s.reps ?? 0, s.rir)),
      reps: Math.max(b.reps, s.reps ?? 0),
    }),
    { weight: 0, e1rm: 0, reps: 0 },
  )
}

export interface PersonalRecord { exerciseId: string; kind: 'charge' | '1RM estimé' | 'durée' | 'reps'; value: number; previous: number }

/** Records battus pendant `session` par rapport aux séances antérieures. Une première fois n'en est pas un. */
export function recordsOf(session: SessionLog, all: SessionLog[], exercises: Map<string, Exercise>): PersonalRecord[] {
  const before = all.filter((s) => s.status === 'terminée' && s.id !== session.id && s.startedAt < session.startedAt)
  const records: PersonalRecord[] = []
  for (const id of new Set(session.exercises.map((e) => e.exerciseId))) {
    const ex = exercises.get(id)
    const setsIn = (list: SessionLog[]) => list.flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets))
    const past = setsIn(before)
    if (!ex || !doneSets(past).length) continue
    const prev = bestOf(past)
    const cur = bestOf(setsIn([session]))
    if (!ex.weighted) {
      if (cur.reps > prev.reps) records.push({ exerciseId: id, kind: ex.unit === 's' ? 'durée' : 'reps', value: cur.reps, previous: prev.reps })
      continue
    }
    if (cur.weight > prev.weight) records.push({ exerciseId: id, kind: 'charge', value: cur.weight, previous: prev.weight })
    if (Math.round(cur.e1rm * 10) > Math.round(prev.e1rm * 10)) records.push({ exerciseId: id, kind: '1RM estimé', value: cur.e1rm, previous: prev.e1rm })
  }
  return records
}

export interface ProgressPoint { date: number; week: number; weight: number; e1rm: number; reps: number }

export function progressOf(exerciseId: string, sessions: SessionLog[]): ProgressPoint[] {
  return sessions
    .filter((s) => s.status === 'terminée')
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((s) => {
      const sets = s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets)
      return doneSets(sets).length ? [{ date: s.startedAt, week: s.week, ...bestOf(sets) }] : []
    })
}

/** Moyenne des pesées sur les 7 derniers jours calendaires, jour compris. */
export function movingAverage(daily: Daily[]): { date: string; weight: number; avg: number }[] {
  const pts = daily.filter((d) => d.weight !== null).sort((a, b) => a.date.localeCompare(b.date))
  return pts.map((p) => {
    const from = addDays(p.date, -6)
    const win = pts.filter((q) => q.date >= from && q.date <= p.date)
    return { date: p.date, weight: p.weight!, avg: win.reduce((t, q) => t + q.weight!, 0) / win.length }
  })
}

/** Lundi de la semaine calendaire */
export function mondayOf(key: string): string {
  const day = (fromDayKey(key).getDay() + 6) % 7
  return addDays(key, -day)
}

/** Séances terminées par semaine calendaire, sur les `weeks` dernières semaines. */
export function regularity(sessions: SessionLog[], now: number, weeks = 12): { monday: string; count: number }[] {
  const current = mondayOf(dayKey(now))
  const counts = new Map<string, number>()
  for (const s of sessions) {
    if (s.status !== 'terminée') continue
    const m = mondayOf(dayKey(s.startedAt))
    counts.set(m, (counts.get(m) ?? 0) + 1)
  }
  return Array.from({ length: weeks }, (_, i) => {
    const monday = addDays(current, (i - weeks + 1) * 7)
    return { monday, count: counts.get(monday) ?? 0 }
  })
}
