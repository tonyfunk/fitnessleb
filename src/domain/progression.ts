import { DELOAD_WEEK } from './program'
import { daysBetween, kg, num, round2 } from './format'
import type { Exercise, SessionLog, Suggestion, WorkoutSet } from './types'

export const LAYOFF_DAYS = 14
export const MIN_RIR = 2

/** Une réalisation passée d'un exercice, tous rôles confondus (prévu ou remplaçant). */
export interface Performance {
  date: number
  week: number
  pain: boolean
  /** Objectif de reps/secondes proposé ce jour-là pour la première série */
  target: number | null
  /** Toutes les séries prévues, y compris celles qui n'ont pas été cochées */
  sets: Pick<WorkoutSet, 'weight' | 'reps' | 'rir' | 'done'>[]
}

/** Extrait l'historique d'un exercice, du plus ancien au plus récent. */
export function performancesOf(exerciseId: string, sessions: SessionLog[]): Performance[] {
  return sessions
    .filter((s) => s.status === 'terminée')
    .sort((a, b) => a.startedAt - b.startedAt)
    .flatMap((s) =>
      s.exercises
        .filter((e) => e.exerciseId === exerciseId && (e.pain || e.sets.some((x) => x.done)))
        .map((e) => ({
          date: s.startedAt, week: s.week, pain: e.pain,
          target: e.suggestion.reps[0] ?? null,
          sets: e.sets,
        })),
    )
}

/** -10 % ramené aux paliers réellement disponibles, au moins un palier. */
export function lighten(weight: number, step: number): number {
  if (step <= 0) return round2(weight * 0.9)
  if (weight <= step) return weight
  const steps = Math.max(1, Math.round((weight * 0.1) / step))
  return round2(weight - steps * step)
}

/** Vrai si plus de 14 jours sans aucune séance se sont écoulés entre `from` et `now`. */
export function hadLayoff(from: number, sessionDates: number[], now: number): boolean {
  const dates = [from, ...sessionDates.filter((d) => d > from && d < now), now].sort((a, b) => a - b)
  return dates.some((d, i) => i > 0 && daysBetween(dates[i - 1], d) > LAYOFF_DAYS)
}

/** Charge de travail : la plus lourde des séries validées. */
function workingWeight(sets: Performance['sets']): number | null {
  const w = sets.filter((s) => s.done && s.weight !== null).map((s) => s.weight!)
  return w.length ? Math.max(...w) : null
}

/** Complète ou coupe une liste de reps au nombre de séries voulu. */
function fit(values: number[], count: number, fallback: number): number[] {
  return Array.from({ length: count }, (_, i) => values[i] ?? values[values.length - 1] ?? fallback)
}

export interface SuggestInput {
  exercise: Exercise
  history: Performance[]
  /** Dates de toutes les séances terminées, pour repérer une longue pause */
  sessionDates: number[]
  week: number
  sets: number
  now: number
}

export function suggest({ exercise, history, sessionDates, week, sets, now }: SuggestInput): Suggestion {
  const same = (n: number) => Array.from({ length: sets }, () => n)
  const last = history.at(-1)
  // La semaine 10 ne sert jamais de référence ; une séance stoppée sans série validée non plus.
  const ref = history
    .filter((p) => p.week !== DELOAD_WEEK && p.sets.some((s) => s.done && (!exercise.weighted || s.weight !== null)))
    .at(-1)

  if (!last || !ref) {
    return {
      kind: 'première', weight: null, reps: same(exercise.repMin),
      reason: !last
        ? exercise.weighted ? 'Première fois : choisis une charge confortable.' : 'Première fois : commence en bas de la fourchette.'
        : 'Pas encore de référence hors semaine allégée ou douleur.',
    }
  }

  const layoff = hadLayoff(last.date, sessionDates, now)
  const done = ref.sets.filter((s) => s.done)
  const lastReps = fit(done.map((s) => Math.min(s.reps ?? exercise.repMin, exercise.repMax)), sets, exercise.repMin)

  if (!exercise.weighted) return suggestUnweighted({ exercise, last, ref, layoff, week, same, lastReps })

  const weight = workingWeight(ref.sets)!
  const light = lighten(weight, exercise.step)
  const lightText = light < weight ? `-10 % au palier près, ${kg(weight)} → ${kg(light)}.` : `${kg(weight)}, déjà au plus petit palier.`

  if (layoff) return { kind: 'reprise', weight: light, reps: lastReps, reason: `Plus de 14 jours de pause : ${lightText}` }
  if (week === DELOAD_WEEK) return { kind: 'allégée', weight: light, reps: lastReps, reason: `Semaine allégée : ${lightText}` }
  if (last.pain) return { kind: 'douleur', weight, reps: lastReps, reason: 'Douleur signalée la dernière fois : pas de hausse.' }

  const hold = (reason: string): Suggestion => ({ kind: 'maintien', weight, reps: lastReps, reason })
  const unit = exercise.repMax
  if (ref.sets.some((s) => !s.done)) return hold('Séries incomplètes la dernière fois : même charge.')
  if (ref.sets.some((s) => (s.reps ?? 0) < exercise.repMax)) return hold(`Même charge : vise ${unit} reps à chaque série.`)
  if (ref.sets.some((s) => s.weight !== weight)) return hold(`Charges variables la dernière fois : stabilise ${kg(weight)}.`)
  if (ref.sets.some((s) => (s.rir ?? 0) < MIN_RIR)) return hold('Moins de 2 reps en réserve la dernière fois : même charge.')

  return {
    kind: 'hausse', weight: round2(weight + exercise.step), reps: same(exercise.repMin),
    reason: `${unit} reps partout avec de la réserve : +${num(exercise.step)} kg.`,
  }
}

/** Sans poids, on progresse sur la durée (+5 s) ou les reps (+1), jusqu'au haut de la fourchette. */
function suggestUnweighted(p: {
  exercise: Exercise; last: Performance; ref: Performance; layoff: boolean; week: number
  same: (n: number) => number[]; lastReps: number[]
}): Suggestion {
  const { exercise: ex, last, ref, layoff, week, same, lastReps } = p
  const inc = ex.unit === 's' ? 5 : 1
  const u = ex.unit === 's' ? 's' : 'reps'
  const low = Math.min(...ref.sets.filter((s) => s.done).map((s) => s.reps ?? 0))
  const eased = same(Math.max(ex.repMin, Math.min(low, ex.repMax) - inc))
  if (layoff) return { kind: 'reprise', weight: null, reps: eased, reason: 'Plus de 14 jours de pause : on reprend un peu plus bas.' }
  if (week === DELOAD_WEEK) return { kind: 'allégée', weight: null, reps: eased, reason: 'Semaine allégée : un peu plus facile.' }
  if (last.pain) return { kind: 'douleur', weight: null, reps: lastReps, reason: 'Douleur signalée la dernière fois : pas de hausse.' }
  const target = ref.target ?? ex.repMin
  const success = ref.sets.every((s) => s.done && (s.reps ?? 0) >= target)
  if (!success) return { kind: 'maintien', weight: null, reps: same(Math.min(target, ex.repMax)), reason: 'Même objectif que la dernière fois.' }
  if (low >= ex.repMax) return { kind: 'maintien', weight: null, reps: same(ex.repMax), reason: `Haut de la fourchette atteint : reste à ${ex.repMax} ${u}.` }
  return { kind: 'hausse', weight: null, reps: same(Math.max(ex.repMin, Math.min(ex.repMax, low + inc))), reason: `Objectif atteint partout : +${inc} ${inc > 1 || u === 's' ? u : 'rep'}.` }
}
