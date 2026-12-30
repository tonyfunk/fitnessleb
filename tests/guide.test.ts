import { expect, it } from 'vitest'
import { CATALOG } from '../src/domain/catalog'
import { GUIDES } from '../src/domain/guide'
import { suggest } from '../src/domain/progression'

it('chaque exercice a ses conseils et, avec charge, un repère sur les paliers', () => {
  for (const e of CATALOG) {
    const g = GUIDES[e.id]
    expect(g?.tips.length, e.id).toBe(3)
    expect(!!g.start, e.id).toBe(e.weighted)
    if (g.start) for (const w of g.start) expect(w % e.step, e.id).toBe(0)
    else expect(g.note, e.id).toBeTruthy()
  }
})

it('le repère ne devient jamais une charge préremplie', () => {
  for (const exercise of CATALOG) {
    expect(suggest({ exercise, history: [], sessionDates: [], week: 1, sets: 2, now: 0 }).weight).toBeNull()
  }
})
