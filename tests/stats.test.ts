import { describe, expect, it } from 'vitest'
import { CATALOG } from '../src/domain/catalog'
import { toCsv } from '../src/domain/csv'
import { parseDecimal } from '../src/domain/format'
import { e1rm, effectiveEnd, movingAverage, recordsOf, regularity, volumeOf } from '../src/domain/stats'
import type { SessionLog } from '../src/domain/types'
import { DAY, T0 } from './helpers'

const exercises = new Map(CATALOG.map((e) => [e.id, e]))

function log(id: number, day: number, exerciseId: string, rows: [number | null, number, boolean?][], note = ''): SessionLog {
  const at = T0 + day * DAY
  return {
    id, cycle: 1, number: id, type: 'A', week: 1, status: 'terminée', startedAt: at, endedAt: at + 3_000_000,
    warmupDone: true, cardioDone: true, note: '',
    exercises: [{
      id, sessionId: id, exerciseId, order: 0, status: 'prévu', pain: false, note,
      suggestion: { kind: 'première', weight: null, reps: [], reason: '' },
      sets: rows.map(([weight, reps, done = true], index) => ({ id: id * 10 + index, sessionId: id, sessionExerciseId: id, index, weight, reps, rir: 2, done, doneAt: done ? at + 600_000 : null })),
    }],
  }
}

it('virgule et point décimaux', () => {
  expect([parseDecimal('42,5'), parseDecimal('42.5'), parseDecimal('42,'), parseDecimal(''), parseDecimal('4,2,1')]).toEqual([42.5, 42.5, 42, null, null])
})

describe('volume', () => {
  it('compte les deux haltères et ignore les séries non validées', () => {
    expect(volumeOf(log(1, 0, 'developpe-couche-halteres', [[20, 10], [20, 10, false]]), exercises)).toBe(400)
    expect(volumeOf(log(1, 0, 'presse-cuisses', [[100, 10]]), exercises)).toBe(1000)
    expect(volumeOf(log(1, 0, 'gainage', [[null, 30]]), exercises)).toBe(0)
  })
})

it('1RM estimé : Epley avec réserve', () => {
  expect(e1rm(100, 10, 0)).toBeCloseTo(133.33, 1)
  expect(e1rm(100, 8, 2)).toBeCloseTo(133.33, 1)
  expect(e1rm(100, 1, 0)).toBe(100)
})

it('records : jamais à la première fois, puis par rapport au passé seulement', () => {
  const a = log(1, 0, 'presse-cuisses', [[100, 10]])
  const b = log(2, 3, 'presse-cuisses', [[105, 10]])
  const c = log(3, 6, 'presse-cuisses', [[200, 10]])
  expect(recordsOf(a, [a, b, c], exercises)).toEqual([])
  expect(recordsOf(b, [a, b, c], exercises).map((r) => [r.kind, r.previous])).toEqual([['charge', 100], ['1RM estimé', 140]])
})

it('séance oubliée ouverte : la fin est la dernière série validée', () => {
  const s = log(1, 0, 'presse-cuisses', [[100, 10]])
  expect(effectiveEnd(s, T0 + 10 * 3_600_000)).toBe(T0 + 600_000)
  expect(effectiveEnd(s, T0 + 900_000)).toBe(T0 + 900_000)
})

it('moyenne 7 jours calendaires, jours manquants compris', () => {
  const d = (date: string, weight: number | null) => ({ date, weight, steps: null, protein: null, sleep: null })
  const r = movingAverage([d('2027-01-08', 108), d('2027-01-01', 110), d('2027-01-07', 109), d('2027-01-05', null)])
  expect(r.map((x) => x.avg)).toEqual([110, 109.5, 108.5])
})

it('régularité par semaine calendaire', () => {
  const r = regularity([log(1, 0, 'gainage', []), log(2, 6, 'gainage', []), log(3, 7, 'gainage', [])], T0 + 8 * DAY, 3)
  expect(r).toEqual([{ monday: '2026-12-28', count: 0 }, { monday: '2027-01-04', count: 2 }, { monday: '2027-01-11', count: 1 }])
})

it('CSV français, échappé', () => {
  const csv = toCsv([log(1, 0, 'presse-cuisses', [[82.5, 10]], '=SOMME(1);"ok"')], exercises)
  expect(csv).toContain('Presse à cuisses;prévu;non;1;82,5;10;;2;oui;"\'=SOMME(1);""ok""";')
})
