import { describe, expect, it } from 'vitest'
import { hadLayoff, lighten, suggest, type Performance } from '../src/domain/progression'
import { DAY, ex, perf, T0 } from './helpers'

const press = ex('presse-cuisses') // 10-12, palier 5
const bench = ex('developpe-couche-halteres') // 8-12, palier 2
const plank = ex('gainage')
const run = (exercise = press, history: Performance[] = [], day = 7, over: { week?: number; sets?: number; dates?: number[] } = {}) =>
  suggest({
    exercise, history, week: over.week ?? 5, sets: over.sets ?? 3, now: T0 + day * DAY,
    sessionDates: over.dates ?? history.map((h) => h.date),
  })

describe('charges', () => {
  it('première fois : aucun poids', () => {
    expect(run()).toMatchObject({ kind: 'première', weight: null, reps: [10, 10, 10] })
  })
  it('monte d’un palier quand tout est au maximum avec 2 reps en réserve', () => {
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, 2], [100, 12, 3]])])).toMatchObject({ kind: 'hausse', weight: 105, reps: [10, 10, 10] })
    expect(run(bench, [perf(0, [[20, 12, 2], [20, 12, 2]])])).toMatchObject({ kind: 'hausse', weight: 22, reps: [8, 8, 8] })
  })
  it('garde la charge si une série est sous le maximum, et reprend les reps faites', () => {
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, 2], [100, 11, 2]])])).toMatchObject({ kind: 'maintien', weight: 100, reps: [12, 12, 11] })
  })
  it('garde la charge avec moins de 2 reps en réserve, ou réserve non renseignée', () => {
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, 1]])])).toMatchObject({ kind: 'maintien', weight: 100 })
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, null]])])).toMatchObject({ kind: 'maintien', weight: 100 })
  })
  it('garde la charge si une série prévue n’a pas été validée', () => {
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, 2, false]])])).toMatchObject({ kind: 'maintien', weight: 100 })
  })
  it('stabilise quand les charges varient d’une série à l’autre', () => {
    expect(run(press, [perf(0, [[90, 12, 3], [100, 12, 2]])])).toMatchObject({ kind: 'maintien', weight: 100 })
  })
  it('ne monte pas après une douleur, même si tout était réussi', () => {
    expect(run(press, [perf(0, [[100, 12, 2], [100, 12, 2]], { pain: true })])).toMatchObject({ kind: 'douleur', weight: 100 })
  })
  it('après un arrêt sans série validée, repart de la dernière vraie référence', () => {
    const h = [perf(0, [[100, 12, 2]]), perf(4, [[105, 10, 2, false]], { pain: true })]
    expect(run(press, h, 8)).toMatchObject({ kind: 'douleur', weight: 100 })
  })
})

describe('semaine 10', () => {
  const normal = perf(0, [[100, 12, 2], [100, 12, 2], [100, 12, 2]], { week: 9 })
  const deload = perf(4, [[90, 12, 4], [90, 12, 4]], { week: 10 })
  it('propose -10 %', () => {
    expect(run(press, [normal], 4, { week: 10, sets: 2 })).toMatchObject({ kind: 'allégée', weight: 90, reps: [12, 12] })
  })
  it('ne sert pas de référence : la semaine 11 repart de la semaine 9', () => {
    expect(run(press, [normal, deload], 8, { week: 11, sets: 4 })).toMatchObject({ kind: 'hausse', weight: 105 })
  })
  it('deux séances en semaine 10 ne cumulent pas les -10 %', () => {
    expect(run(press, [normal, deload], 8, { week: 10, sets: 2 }).weight).toBe(90)
  })
})

describe('longue pause', () => {
  const h = [perf(0, [[100, 12, 2], [100, 12, 2]])]
  it('14 jours pile : rien de spécial ; 15 jours : -10 %', () => {
    expect(run(press, h, 14)).toMatchObject({ kind: 'hausse', weight: 105 })
    expect(run(press, h, 15)).toMatchObject({ kind: 'reprise', weight: 90 })
  })
  it('s’applique aussi à la première séance B du retour, puis plus', () => {
    // A au jour 0, B au jour 2, pause, A au jour 22, B au jour 24
    const dates = [0, 2, 22].map((d) => T0 + d * DAY)
    const b = perf(2, [[60, 12, 2]])
    expect(run(press, [b], 24, { dates })).toMatchObject({ kind: 'reprise', weight: 55 })
    const back = perf(24, [[55, 12, 2]])
    expect(run(press, [b, back], 28, { dates: [...dates, back.date] })).toMatchObject({ kind: 'hausse', weight: 60 })
  })
  it('ne se cumule pas avec la semaine 10', () => {
    expect(run(press, h, 20, { week: 10 })).toMatchObject({ kind: 'reprise', weight: 90 })
  })
  it('des séances régulières sans cet exercice ne sont pas une pause', () => {
    expect(hadLayoff(T0, [T0 + 10 * DAY, T0 + 20 * DAY], T0 + 25 * DAY)).toBe(false)
  })
  it('compte en jours calendaires malgré le changement d’heure', () => {
    const a = new Date(2027, 2, 20, 20).getTime()
    expect(hadLayoff(a, [], new Date(2027, 3, 3, 21).getTime())).toBe(false)
    expect(hadLayoff(a, [], new Date(2027, 3, 4, 7).getTime())).toBe(true)
  })
})

describe('arrondi au palier', () => {
  it('reste sur des charges disponibles', () => {
    expect(lighten(100, 5)).toBe(90)
    expect(lighten(82.5, 2.5)).toBe(75)
    expect(lighten(22, 2)).toBe(20)
    expect(lighten(30, 5)).toBe(25)
    expect(lighten(2, 2)).toBe(2)
  })
})

describe('gainage', () => {
  const p = (reps: number[], target: number, over = {}) => perf(0, reps.map((r) => [null, r, null]), { target, ...over })
  it('+5 s quand l’objectif est atteint, plafonné à 40 s', () => {
    expect(run(plank)).toMatchObject({ kind: 'première', weight: null, reps: [20, 20, 20] })
    expect(run(plank, [p([20, 20], 20)]).reps).toEqual([25, 25, 25])
    expect(run(plank, [p([40, 40, 40], 40)])).toMatchObject({ kind: 'maintien', reps: [40, 40, 40] })
    expect(run(plank, [p([38, 38], 35)]).reps).toEqual([40, 40, 40])
  })
  it('garde l’objectif s’il est manqué', () => {
    expect(run(plank, [p([30, 25], 30)])).toMatchObject({ kind: 'maintien', reps: [30, 30, 30] })
  })
})
