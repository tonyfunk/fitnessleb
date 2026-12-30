import { existsSync } from 'node:fs'
import { expect, it } from 'vitest'
import { CATALOG } from '../src/domain/catalog'
import { MUSCLES } from '../src/domain/muscles'

it('chaque exercice a ses muscles et ses croquis', () => {
  for (const e of CATALOG) {
    const m = MUSCLES[e.id]
    expect(m?.main.length, e.id).toBeGreaterThan(0)
    for (let i = 1; i <= m.poses; i++) expect(existsSync(`public/croquis/${e.id}-${i}.webp`), `${e.id}-${i}`).toBe(true)
  }
})
