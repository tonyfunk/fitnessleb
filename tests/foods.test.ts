import 'fake-indexeddb/auto'
import Dexie from 'dexie'
import { beforeEach, describe, expect, it } from 'vitest'
import rows from '../src/data/ciqual.json'
import { resetAll, updateSettings, getSettings } from '../src/db/actions'
import { createBackup, restoreBackup } from '../src/db/backup'
import { AppDB, db } from '../src/db/db'
import * as f from '../src/db/food'
import { parseBackup } from '../src/domain/backup'
import { COMMON, fromCiqual, indexFoods, kcalTrend, normalize, plural, qtyText, recentItems, searchFoods, STARTERS, toItem, totals, type CiqualRow } from '../src/domain/foods'

const foods = fromCiqual(rows as unknown as CiqualRow[])
const index = indexFoods(foods)
const byKey = new Map(foods.map((x) => [x.key, x]))
const first = (q: string) => searchFoods(index, q)[0]?.name

describe('table Ciqual', () => {
  it('est complète et plausible', () => {
    expect(foods.length).toBe(3341)
    expect(byKey.size).toBe(foods.length)
    for (const x of foods) {
      expect(x.kcal, x.name).toBeGreaterThanOrEqual(0)
      expect(x.kcal, x.name).toBeLessThanOrEqual(900)
      expect(x.protein ?? 0, x.name).toBeLessThanOrEqual(100)
    }
  })
  it('contient tous les aliments courants', () => {
    for (const code of Object.keys(COMMON)) expect(byKey.has(`c${code}`), code).toBe(true)
    for (const key of STARTERS) expect(byKey.has(key), key).toBe(true)
  })
})

describe('recherche', () => {
  it('ignore accents, casse, pluriels et mots de liaison', () => {
    expect(normalize('Œuf à la Crème')).toBe('oeuf a la creme')
    expect(first('oeufs')).toBe('Œuf dur')
    expect(first('PATES')).toBe('Pâtes, cuites')
    expect(first('beurre de cacahuètes')).toBe('Beurre de cacahuète')
  })
  it.each([['banane', 'Banane'], ['pomme', 'Pomme'], ['riz', 'Riz blanc, cuit'], ['coca', 'Cola'], ['poulet', 'Blanc de poulet, grillé ou poêlé'], ['café', 'Café noir, sans sucre'], ['lait', 'Lait entier'],
    ['vin rouge', 'Vin rouge'], ['pain', 'Pain complet'], ['avocat', 'Avocat'], ['nutella', 'Pâte à tartiner'], ['pizza', 'Pizza'], ['fromage blanc', 'Fromage blanc 0 %'], ['pomme de terre', 'Pommes de terre, à l’eau'],
  ])('« %s » donne d’abord %s', (q, name) => expect(first(q)).toBe(name))
  it('ne propose rien pour un aliment absent ou une recherche vide', () => {
    expect(searchFoods(index, 'whey')).toEqual([])
    expect(searchFoods(index, ' ')).toEqual([])
  })
})

describe('calculs', () => {
  const egg = byKey.get('c22010')!
  const rice = byKey.get('c9104')!
  it('additionne portions et grammes', () => {
    // 2 œufs de 50 g à 134 kcal + 200 g de riz à 155 kcal
    expect(totals([toItem(egg, 2, egg.portions[0]), toItem(rice, 200, null)])).toEqual({ kcal: 444, protein: Math.round(egg.protein! + rice.protein! * 2) })
    expect(totals([])).toEqual({ kcal: 0, protein: 0 })
  })
  it('écrit les quantités en français', () => {
    expect(qtyText(toItem(egg, 2, egg.portions[0]))).toBe('2 œufs')
    expect(qtyText(toItem(egg, 1.5, egg.portions[0]))).toBe('1,5 œuf')
    expect(qtyText(toItem(byKey.get('c18018')!, 250, null))).toBe('250 ml')
    expect([plural('cuillère à soupe', 2), plural('noix', 3), plural('morceau', 2)]).toEqual(['cuillères à soupe', 'noix', 'morceaux'])
  })
  it('garde la dernière quantité de chaque aliment', () => {
    const log = [{ ...toItem(rice, 150, null), date: '2027-01-01', at: 1 }, { ...toItem(egg, 1, null), date: '2027-01-01', at: 2 }, { ...toItem(rice, 220, null), date: '2027-01-02', at: 3 }]
    expect(recentItems(log).map((r) => [r.food, r.qty])).toEqual([['c9104', 220], ['c22010', 1]])
  })
  it('moyenne sur 7 jours : jours notés seulement, sans la journée en cours', () => {
    const day = (date: string, grams: number) => ({ ...toItem({ ...rice, kcal: 100 }, grams, null), date, at: 0 })
    const t = kcalTrend([day('2027-01-01', 2000), day('2027-01-03', 3000), day('2027-01-08', 2500), day('2027-01-09', 100)], '2027-01-09')
    expect(t.map((x) => [x.date, x.kcal, x.avg])).toEqual([['2027-01-01', 2000, 2000], ['2027-01-03', 3000, 2500], ['2027-01-08', 2500, 2750]])
  })
})

describe('en base', () => {
  beforeEach(() => resetAll())
  const rice = byKey.get('c9104')!

  it('ajoute, corrige et annule', async () => {
    const ids = await f.addFood('2027-01-05', [toItem(rice, 200, null), toItem(rice, 100, null)], 1000)
    await f.updateFood(ids[0], { qty: 150 })
    expect((await db.foodLog.toArray()).map((e) => [e.qty, e.at])).toEqual([[150, 1000], [100, 1001]])
    await f.removeFood(ids)
    expect(await db.foodLog.count()).toBe(0)
  })

  it('modifier un aliment ne change pas le passé', async () => {
    const id = (await f.saveCustomFood({ name: 'Whey', kcal: 380, protein: 78, drink: false, portion: ['dose', 30] }))!
    await f.addFood('2027-01-05', [{ food: `u${id}`, name: 'Whey', kcal: 380, protein: 78, drink: false, qty: 1, portion: ['dose', 30] }])
    await f.saveCustomFood({ id, name: 'Whey', kcal: 400, protein: 80, drink: false, portion: null })
    expect(await db.foods.count()).toBe(1)
    expect(totals(await db.foodLog.toArray())).toEqual({ kcal: 114, protein: 23 })
    await f.deleteCustomFood(id)
    expect(await db.foodLog.count()).toBe(1)
  })

  it('sauvegarde et restaure tout, et accepte une ancienne sauvegarde', async () => {
    await f.addFood('2027-01-05', [toItem(rice, 200, null)])
    await f.saveMeal({ name: 'Midi', items: [toItem(rice, 200, null)] })
    await f.saveCustomFood({ name: 'Skyr', kcal: 60, protein: 11, drink: false, portion: null })
    await f.toggleFavorite('c9104')
    await updateSettings({ kcalTarget: 2300 })
    const text = JSON.stringify(await createBackup())
    await resetAll()
    expect((await getSettings()).kcalTarget).toBe(2500)
    await restoreBackup(parseBackup(text))
    expect(await getSettings()).toMatchObject({ kcalTarget: 2300, favorites: ['c9104'] })
    expect([await db.foodLog.count(), await db.meals.count(), await db.foods.count()]).toEqual([1, 1, 1])

    const old = JSON.parse(text)
    old.version = 1
    for (const t of ['foods', 'meals', 'foodLog']) delete old.data[t]
    delete old.data.settings[0].kcalTarget
    delete old.data.settings[0].favorites
    await restoreBackup(parseBackup(JSON.stringify(old)))
    expect(await getSettings()).toMatchObject({ kcalTarget: 2500, favorites: [] })
    expect(await db.foodLog.count()).toBe(0)

    const broken = JSON.parse(text)
    broken.data.foodLog[0].qty = 'deux'
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('foodLog')
  })

  it('une base existante (version 1) garde toutes ses données', async () => {
    const v1 = new Dexie('migration')
    v1.version(1).stores({ sessions: '++id, status, startedAt', sessionExercises: '++id, sessionId, exerciseId', sets: '++id, sessionId, sessionExerciseId', exercises: 'id', daily: 'date', settings: 'id' })
    await v1.table('daily').add({ date: '2027-01-02', weight: 109.4, steps: 8000, protein: 120, sleep: 7 })
    await v1.table('sets').add({ sessionId: 1, sessionExerciseId: 1, index: 0, weight: 70, reps: 12, rir: 2, done: true, doneAt: 1 })
    await v1.table('settings').add({ id: 'app', cycle: 2, theme: 'sombre' })
    v1.close()
    const v2 = new AppDB('migration')
    expect(await v2.daily.toArray()).toMatchObject([{ weight: 109.4, protein: 120 }])
    expect(await v2.sets.toArray()).toMatchObject([{ weight: 70, reps: 12 }])
    expect(await v2.settings.get('app')).toMatchObject({ cycle: 2, theme: 'sombre' })
    expect(await v2.foodLog.count()).toBe(0)
    v2.close()
  })
})
