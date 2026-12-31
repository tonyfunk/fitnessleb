import { describe, expect, it } from 'vitest'
import { nextNumber, nextType, setCount, targetRir, TEMPLATES, TOTAL_SESSIONS, weekOf } from '../src/domain/program'

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const setsFor = (type: 'A' | 'B' | 'C', week: number) => TEMPLATES[type].map((t, i) => setCount(type, week, i, t.sets))

describe('alternance A/B', () => {
  const follow = (types: string) => nextType([...types].map((t, i) => ({ number: i + 1, type: t as 'A' | 'B' | 'C' })))
  it('alterne A et B sur 36 séances quand on suit le programme', () => {
    let done = ''
    for (const _ of range(TOTAL_SESSIONS)) done += follow(done)
    expect(done).toBe('AB'.repeat(18))
  })
  it('repart de la dernière séance faite quand on a choisi autrement', () => {
    expect(follow('B')).toBe('A')
    expect(follow('AA')).toBe('B')
  })
  it('C est un joker : ni proposée, ni comptée dans l’alternance', () => {
    expect(follow('C')).toBe('A')
    expect(follow('AC')).toBe('B')
    expect(follow('ABCC')).toBe('A')
  })
  it("supprimer une ancienne séance ne casse pas l'alternance", () => {
    expect(nextNumber([1, 2, 4, 5])).toBe(6)
    expect(nextNumber([])).toBe(1)
  })
})

describe('semaines', () => {
  it('avance toutes les 3 séances', () => {
    expect(range(7).map(weekOf)).toEqual([1, 1, 1, 2, 2, 2, 3])
    expect([27, 28, 30, 31, 36].map(weekOf)).toEqual([9, 10, 10, 11, 12])
  })
  it('vise 3-4 reps en réserve en semaines 1-2, puis 2', () => {
    expect([1, 2, 3, 10, 12].map((w) => targetRir(w).prefill)).toEqual([3, 3, 2, 2, 2])
  })
})

describe('nombre de séries', () => {
  it('2 séries partout en semaines 1, 2 et 10', () => {
    for (const w of [1, 2, 10]) for (const t of ['A', 'B'] as const) expect(setsFor(t, w)).toEqual([2, 2, 2, 2, 2])
  })
  it('séries complètes en semaines 3 à 8', () => {
    for (const w of [3, 4, 5, 6, 7, 8]) {
      expect(setsFor('A', w)).toEqual([3, 3, 3, 2, 3])
      expect(setsFor('B', w)).toEqual([3, 3, 3, 3, 2])
    }
  })
  it('C garde 3 séries, même les semaines chargées', () => {
    for (const w of [3, 9, 11, 12]) expect(setsFor('C', w)).toEqual([3, 3, 3])
    for (const w of [1, 2, 10]) expect(setsFor('C', w)).toEqual([2, 2, 2])
  })
  it('+1 série sur les 3 premiers exercices en semaines 9, 11 et 12', () => {
    for (const w of [9, 11, 12]) {
      expect(setsFor('A', w)).toEqual([4, 4, 4, 2, 3])
      expect(setsFor('B', w)).toEqual([4, 4, 4, 3, 2])
    }
  })
})
