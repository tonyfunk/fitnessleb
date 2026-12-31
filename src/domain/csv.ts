import { dayKey, num } from './format'
import { gramsOf, kcalOf, proteinOf, type FoodEntry } from './foods'
import type { Exercise, SessionLog } from './types'

const HEADER = ['date', 'cycle', 'séance', 'type', 'semaine', 'exercice', 'statut', 'douleur', 'série', 'poids_kg', 'reps', 'durée_s', 'reps_en_réserve', 'validée', 'note_exercice', 'note_séance']

function cell(v: string | number | null): string {
  if (typeof v === 'number') return num(v).replace(/[\s\u202f\u00a0]/g, '')
  // Neutralise les formules à l'ouverture dans un tableur
  const s = /^[=+\-@\t\r]/.test(v ?? '') ? `'${v}` : (v ?? '')
  return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** CSV au format français : séparateur « ; », virgule décimale, BOM pour Excel et Numbers. */
export function toCsv(sessions: SessionLog[], exercises: Map<string, Exercise>): string {
  const rows = sessions.flatMap((s) =>
    s.exercises.flatMap((e) => {
      const ex = exercises.get(e.exerciseId)
      const sec = ex?.unit === 's'
      return e.sets.map((x, i) => [
        dayKey(s.startedAt), s.cycle, s.number, s.type, s.week, ex?.name ?? e.exerciseId, e.status, e.pain ? 'oui' : 'non',
        i + 1, x.weight, sec ? null : x.reps, sec ? x.reps : null, x.rir, x.done ? 'oui' : 'non', e.note, s.note,
      ])
    }),
  )
  return sheet([HEADER, ...rows])
}

const sheet = (rows: (string | number | null)[][]) => '\ufeff' + rows.map((r) => r.map(cell).join(';')).join('\r\n')

export function foodCsv(log: FoodEntry[]): string {
  const rows = [...log].sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
    .map((e) => [e.date, e.name, gramsOf(e), e.drink ? 'ml' : 'g', Math.round(kcalOf(e)), e.protein === null ? null : Math.round(proteinOf(e) * 10) / 10])
  return sheet([['date', 'aliment', 'quantité', 'unité', 'kcal', 'protéines_g'], ...rows])
}
