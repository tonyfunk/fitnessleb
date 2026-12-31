import type { CustomFood, FoodEntry, FoodItem, Meal } from '../domain/foods'
import { getSettings, updateSettings } from './actions'
import { db } from './db'

/** Ajoute un ou plusieurs aliments au jour donné ; renvoie leurs identifiants pour pouvoir annuler. */
export async function addFood(date: string, items: FoodItem[], now = Date.now()): Promise<number[]> {
  return db.transaction('rw', db.foodLog, async () => {
    const ids: number[] = []
    // Décalage d'une milliseconde : l'ordre d'un repas est conservé.
    for (const [i, item] of items.entries()) ids.push((await db.foodLog.add({ ...item, date, at: now + i }))!)
    return ids
  })
}

export const updateFood = (id: number, patch: Partial<Pick<FoodEntry, 'qty' | 'portion'>>) => db.foodLog.update(id, patch)
export const removeFood = (ids: number[]) => db.foodLog.bulkDelete(ids)

export const saveCustomFood = (food: CustomFood) => db.foods.put(food)
export const deleteCustomFood = (id: number) => db.foods.delete(id)

export const saveMeal = (meal: Meal) => db.meals.add(meal)
export const deleteMeal = (id: number) => db.meals.delete(id)

export async function toggleFavorite(key: string): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    const { favorites } = await getSettings()
    await updateSettings({ favorites: favorites.includes(key) ? favorites.filter((k) => k !== key) : [...favorites, key] })
  })
}
