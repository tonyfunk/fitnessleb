import 'fake-indexeddb/auto'
import { writeFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import * as a from '../src/db/actions'
import { createBackup, restoreBackup } from '../src/db/backup'
import { db } from '../src/db/db'
import { parseBackup } from '../src/domain/backup'
import { DAY, T0 } from './helpers'

beforeEach(() => a.resetAll())

/** Fait une séance entière, toutes séries validées au maximum avec 2 reps en réserve. */
async function doSession(at: number, start = 40, type?: 'A' | 'B' | 'C') {
  const id = await a.startSession(at, type)
  const s = (await a.loadSession(id))!
  const defs = new Map((await db.exercises.toArray()).map((e) => [e.id, e]))
  let t = at + 600_000
  for (const e of s.exercises) {
    const ex = defs.get(e.exerciseId)!
    for (const x of e.sets) {
      if (ex.weighted && x.weight === null) await a.setValue([x.id!], 'weight', start)
      if (ex.unit === 'reps') await a.setValue([x.id!], 'reps', ex.repMax)
      await a.toggleSet(x.id!, true, (t += 150_000))
    }
  }
  await a.finishSession(id, t + 900_000)
  return (await a.loadSession(id))!
}

describe('programme complet en base', () => {
  it('36 séances : alternance, semaines, séries, semaine 10, puis nouveau cycle', async () => {
    const logs = []
    for (let i = 0; i < 36; i++) logs.push(await doSession(T0 + Math.floor((i * 7) / 3) * DAY))
    expect(logs.map((l) => l.type).join('')).toBe('AB'.repeat(18))
    expect(logs.map((l) => l.week)).toEqual(logs.map((_, i) => Math.floor(i / 3) + 1))

    const press = logs.filter((l) => l.type === 'A').map((l) => ({ week: l.week, w: l.exercises[0].sets[0].weight, n: l.exercises[0].sets.length }))
    // Séances 1, 3, 5… : +5 kg à chaque fois, -10 % en semaine 10, puis reprise depuis la semaine 9
    expect(press.map((p) => p.n)).toEqual([2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 2, 4, 4, 4])
    const [w9, w10, w11] = [press.findLast((p) => p.week === 9)!, press.find((p) => p.week === 10)!, press.find((p) => p.week === 11)!]
    expect(w9.w).toBe(105)
    expect(w10.w).toBe(95)
    expect(w11.w).toBe(110)

    await expect(a.startSession(T0 + 90 * DAY)).rejects.toThrow('terminé')
    await a.newCycle()
    const id = await a.startSession(T0 + 85 * DAY)
    const next = (await a.loadSession(id))!
    expect(next).toMatchObject({ cycle: 2, number: 1, week: 1, type: 'A' })
    expect(next.exercises[0].sets[0].weight).toBe(125)
    await a.deleteSession(id)
    if (process.env.DUMP) {
      for (let i = 0; i < 60; i++) await a.setDaily(new Date(T0 + i * DAY).toISOString().slice(0, 10), { weight: Math.round((110 - i * 0.07 + Math.sin(i * 2.3) * 0.6) * 10) / 10, steps: 6000 + ((i * 731) % 4000), protein: 130 + (i % 30), sleep: 6.5 + (i % 5) / 4 })
      writeFileSync(process.env.DUMP, JSON.stringify(await createBackup()))
    }
  }, 30_000)

  it('démarrer deux fois ne crée qu’une séance', async () => {
    const [x, y] = await Promise.all([a.startSession(T0), a.startSession(T0)])
    expect(x).toBe(y)
    expect(await db.sessions.count()).toBe(1)
  })

  it('séance C express : compte dans le programme, fait progresser A, et l’alternance reprend', async () => {
    await doSession(T0)
    const c = await doSession(T0 + 2 * DAY, 40, 'C')
    expect(c).toMatchObject({ number: 2, type: 'C', week: 1 })
    expect(c.exercises.map((e) => e.sets[0].weight)).toEqual([45, 42, 45])
    expect(a.upcoming(await a.loadSessions(), 1)).toMatchObject({ number: 3, type: 'B', week: 1 })
    await doSession(T0 + 4 * DAY)
    const next = (await a.loadSession(await a.startSession(T0 + 7 * DAY)))!
    expect(next).toMatchObject({ number: 4, type: 'A', week: 2 })
    expect(next.exercises[0].sets[0].weight).toBe(50)
    expect(parseBackup(JSON.stringify(await createBackup())).data.sessions.map((s) => s.type)).toEqual(['A', 'C', 'B', 'A'])
  })

  it('choisir une séance ne remplace pas celle déjà en cours', async () => {
    const id = await a.startSession(T0)
    expect(await a.startSession(T0 + 1000, 'C')).toBe(id)
    expect((await a.loadSession(id))!.type).toBe('A')
  })

  it('abandonner ne fait pas avancer le programme', async () => {
    await doSession(T0)
    await a.deleteSession(await a.startSession(T0 + DAY))
    expect(a.upcoming(await a.loadSessions(), 1)).toMatchObject({ number: 2, type: 'B' })
    expect(await db.sets.where({ sessionId: 2 }).count()).toBe(0)
  })

  it('modifier l’historique recalcule la charge suivante', async () => {
    const s1 = await doSession(T0)
    await doSession(T0 + 2 * DAY)
    const plan = async () => a.planSession(3, 'A', await a.loadSessions(), new Map((await db.exercises.toArray()).map((e) => [e.id, e])), T0 + 4 * DAY)[0].suggestion.weight
    expect(await plan()).toBe(45)
    await a.setValue([s1.exercises[0].sets[1].id!], 'reps', 9)
    expect(await plan()).toBe(40)
  })

  it('remplacer après une série validée garde la série et reprend les restantes', async () => {
    const id = await a.startSession(T0)
    const e = (await a.loadSession(id))!.exercises[0]
    await a.toggleSet(e.sets[0].id!, true, T0)
    await a.reportPain(e.id!)
    await a.replaceExercise(e.id!, 'goblet-squat', T0)
    let s = (await a.loadSession(id))!
    expect(s.exercises.slice(0, 3).map((x) => [x.exerciseId, x.status, x.pain, x.sets.length])).toEqual([
      ['presse-cuisses', 'remplacé', true, 2], ['goblet-squat', 'prévu', false, 1], ['developpe-couche-halteres', 'prévu', false, 2],
    ])
    await a.undoReplace(e.id!)
    s = (await a.loadSession(id))!
    expect(s.exercises).toHaveLength(5)
    expect(s.exercises[0].status).toBe('douleur')
  })

  it('appuis simultanés sur + : aucun perdu', async () => {
    const id = await a.startSession(T0)
    const set = (await a.loadSession(id))!.exercises[0].sets[0]
    await Promise.all(Array.from({ length: 10 }, () => a.nudge([set.id!], 'weight', 2.5)))
    expect((await db.sets.get(set.id!))!.weight).toBe(25)
  })
})

describe('sauvegarde', () => {
  it('export puis import redonne exactement les mêmes données', async () => {
    await doSession(T0)
    await a.setDaily('2027-01-04', { weight: 110.2 })
    await db.exercises.update('presse-cuisses', { step: 2.5, restSec: 120 })
    const before = await createBackup(T0)
    before.data.settings[0].timer = null
    await a.resetAll()
    expect(await db.sessions.count()).toBe(0)
    await restoreBackup(parseBackup(JSON.stringify(before)))
    expect((await createBackup(T0)).data).toEqual(before.data)
  })

  it('refuse un fichier abîmé, sans rien toucher', async () => {
    await doSession(T0)
    const good = JSON.stringify(await createBackup(T0))
    const broken = (f: (d: ReturnType<typeof JSON.parse>) => void) => { const d = JSON.parse(good); f(d); return () => parseBackup(JSON.stringify(d)) }
    expect(() => parseBackup('{oups')).toThrow('JSON')
    expect(() => parseBackup('{}')).toThrow('pas une sauvegarde')
    expect(broken((d) => { delete d.data.sets })).toThrow('« sets » manque')
    expect(broken((d) => { d.data.sets[3].weight = 'lourd' })).toThrow('ligne 4')
    expect(broken((d) => { d.data.sessions = [] })).toThrow('aucune séance')
    expect(broken((d) => { d.data.sets[1].id = d.data.sets[0].id })).toThrow('doublons')
  })

  it('un import qui échoue en cours de route laisse les anciennes données', async () => {
    await doSession(T0)
    const b = await createBackup(T0)
    const bad = structuredClone(b)
    bad.data.sets.push({ ...bad.data.sets[0] })
    await expect(restoreBackup(bad)).rejects.toThrow()
    expect((await createBackup(T0)).data.sets).toEqual(b.data.sets)
  })
})
