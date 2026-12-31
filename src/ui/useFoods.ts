import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { db } from '../db/db'
import { fromCiqual, fromCustom, indexFoods, toItem, type CiqualRow, type Food, type FoodItem } from '../domain/foods'

let table: Promise<Food[]> | undefined
/** Table chargée à la première ouverture seulement, puis gardée en mémoire. */
function loadTable(): Promise<Food[]> {
  table ??= import('../data/ciqual.json').then((m) => fromCiqual(m.default as unknown as CiqualRow[]))
  table.catch(() => { table = undefined })
  return table
}

export function useFoods() {
  const [base, setBase] = useState<Food[]>()
  useEffect(() => { void loadTable().then(setBase) }, [])
  const custom = useLiveQuery(() => db.foods.toArray())
  return useMemo(() => {
    if (!base || !custom) return undefined
    const foods = [...custom.map(fromCustom), ...base]
    const byKey = new Map(foods.map((f) => [f.key, f]))
    return {
      index: indexFoods(foods),
      byKey,
      custom,
      /** Reprend une ancienne saisie avec les valeurs actuelles de l'aliment, s'il existe toujours. */
      refresh(item: FoodItem): FoodItem {
        const food = byKey.get(item.food)
        if (!food) return item
        return toItem(food, item.qty, item.portion && (food.portions.find((p) => p[0] === item.portion![0]) ?? item.portion))
      },
    }
  }, [base, custom])
}

export const asFood = (item: FoodItem): Food => ({
  key: item.food, name: item.name, kcal: item.kcal, protein: item.protein, drink: item.drink, portions: item.portion ? [item.portion] : [],
})
