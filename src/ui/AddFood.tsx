import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState, type ReactNode } from 'react'
import { addFood, deleteCustomFood, deleteMeal, removeFood, saveCustomFood, toggleFavorite } from '../db/food'
import { db } from '../db/db'
import { num, parseDecimal } from '../domain/format'
import { fromCustom, qtyText, recentItems, searchFoods, STARTERS, toItem, totals, type CustomFood, type Food, type FoodItem, type Meal } from '../domain/foods'
import { useSettings } from './hooks'
import { Icon } from './icons'
import { defaultAmount, Quantity, type Amount } from './Quantity'
import { Sheet } from './Sheet'
import { asFood, useFoods } from './useFoods'

type View = { at: 'list' } | { at: 'qty'; food: Food; value: Amount } | { at: 'form'; food?: CustomFood; name: string } | { at: 'meal'; meal: Meal }

export function AddFood({ date, onClose }: { date: string; onClose: () => void }) {
  const foods = useFoods()
  const favorites = useSettings()?.favorites
  const meals = useLiveQuery(() => db.meals.toArray())
  const log = useLiveQuery(() => db.foodLog.orderBy('id').reverse().limit(500).toArray())
  const [view, setView] = useState<View>({ at: 'list' })
  const [query, setQuery] = useState('')
  const [last, setLast] = useState<{ ids: number[]; text: string; kcal: number } | null>(null)

  const recents = useMemo(() => (log && foods ? recentItems(log, 200).map(foods.refresh) : []), [log, foods])
  // Ordre figé à l'ouverture : la liste ne doit pas bouger sous le doigt après un ajout.
  const order = useRef<{ favorites: string[]; recents: string[] }>(undefined)
  if (!order.current && foods && log && favorites) order.current = { favorites, recents: recents.map((r) => r.food) }
  const results = useMemo(() => (foods ? searchFoods(foods.index, query) : []), [foods, query])

  if (!foods || !meals || !log || !favorites || !order.current) return <Sheet tall title="Ajouter" onClose={onClose}><p className="py-8 text-center text-ink-2">Chargement de la liste…</p></Sheet>

  /** Dernière quantité utilisée, sinon une portion usuelle */
  const usual = (food: Food): FoodItem => recents.find((r) => r.food === food.key) ?? toItem(food, defaultAmount(food).qty, defaultAmount(food).portion)
  const add = async (items: FoodItem[], text: string) => {
    // Avant l'écriture : vider la recherche après effacerait ce qu'on a déjà commencé à taper.
    setQuery('')
    setView({ at: 'list' })
    setLast({ ids: await addFood(date, items), text, kcal: totals(items).kcal })
  }
  const open = (item: FoodItem) => setView({ at: 'qty', food: foods.byKey.get(item.food) ?? asFood(item), value: { qty: item.qty, portion: item.portion } })
  const back = () => setView({ at: 'list' })

  const row = (item: FoodItem) => (
    <Row key={item.food} name={item.name} detail={`${qtyText(item)} · ${num(totals([item]).kcal)} kcal`} onOpen={() => open(item)} onAdd={() => add([item], item.name)} />
  )
  const known = (keys: string[]) => keys.flatMap((k) => { const f = foods.byKey.get(k); const old = recents.find((r) => r.food === k); return f ? [usual(f)] : old ? [old] : [] })

  if (view.at === 'qty') {
    const { food, value } = view
    const fav = favorites.includes(food.key)
    const own = foods.custom.find((c) => `u${c.id}` === food.key)
    return (
      <Sheet key="qty" tall title={food.name} onClose={onClose}>
        <Quantity food={food} value={value} doneLabel="Ajouter" onChange={(v) => setView({ ...view, value: v })}
          onDone={() => { if (value.qty > 0) void add([toItem(food, value.qty, value.portion)], food.name) }} />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button className="btn-line" onClick={back}><Icon name="back" size={20} />Liste</button>
          <button className="btn-line" aria-pressed={fav} onClick={() => toggleFavorite(food.key)}><Icon name="star" size={20} fill={fav ? 'currentColor' : 'none'} />Favori</button>
        </div>
        <p className="digits mt-3 text-sm text-ink-2">{num(food.kcal)} kcal{food.protein !== null && ` et ${num(food.protein)} g de protéines`} pour 100 {food.drink ? 'ml' : 'g'}, {own ? 'valeurs saisies par toi' : 'valeurs moyennes'}.</p>
        {own && <button className="btn w-full text-ink-2" onClick={() => setView({ at: 'form', food: own, name: own.name })}>Modifier cet aliment</button>}
      </Sheet>
    )
  }

  if (view.at === 'form') {
    return (
      <Sheet key="form" tall title={view.food ? 'Modifier l’aliment' : 'Créer un aliment'} onClose={onClose}>
        <FoodForm food={view.food} name={view.name} onBack={back}
          onSave={async (f) => { const id = await saveCustomFood(f); const food = fromCustom({ ...f, id }); setView({ at: 'qty', food, value: defaultAmount(food) }) }}
          onDelete={view.food && (() => { void deleteCustomFood(view.food!.id!); back() })} />
      </Sheet>
    )
  }

  if (view.at === 'meal') {
    const items = view.meal.items.map(foods.refresh)
    return (
      <Sheet key="meal" title={view.meal.name} onClose={onClose}>
        <ul className="mb-3 divide-y divide-line">
          {items.map((i, n) => <li key={n} className="flex min-h-12 items-center justify-between gap-3">{i.name}<span className="digits shrink-0 text-ink-2">{qtyText(i)}</span></li>)}
        </ul>
        <button className="btn-main" onClick={() => add(items, view.meal.name)}>Ajouter · {num(totals(items).kcal)} kcal</button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <button className="btn-line" onClick={back}><Icon name="back" size={20} />Liste</button>
          <button className="btn-line" onClick={() => { void deleteMeal(view.meal.id!); back() }}>Supprimer</button>
        </div>
      </Sheet>
    )
  }

  const searching = query.trim().length > 1
  const first = order.current
  const recentKeys = first.recents.filter((k) => !first.favorites.includes(k)).slice(0, 25)
  const favs = known(first.favorites)
  const recent = known(recentKeys)
  const starters = first.recents.length < 8 ? known(STARTERS.filter((k) => !first.favorites.includes(k) && !recentKeys.includes(k))) : []
  return (
    <Sheet key="list" tall title="Ajouter" onClose={onClose}>
      <div className="sticky -top-4 z-10 -mx-4 bg-surface px-4 pt-1 pb-3">
        <input type="search" className="field min-h-13" aria-label="Chercher un aliment" placeholder="Chercher un aliment ou une boisson" value={query} onChange={(e) => { setQuery(e.target.value); e.target.closest('dialog')?.scrollTo(0, 0) }}
          autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search" onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
      </div>
      {searching ? (
        <>
          {results.length === 0 && <p className="py-4 text-center text-ink-2">Aucun aliment trouvé. Essaie un mot plus simple ou crée-le depuis son étiquette.</p>}
          <ul className="divide-y divide-line">{results.map((f) => row(usual(f)))}</ul>
        </>
      ) : (
        <>
          {meals.length > 0 && (
            <Group title="Mes repas">
              {meals.map((m) => {
                const items = m.items.map(foods.refresh)
                return <Row key={m.id} name={m.name} detail={`${items.length} aliment${items.length > 1 ? 's' : ''} · ${num(totals(items).kcal)} kcal`} onOpen={() => setView({ at: 'meal', meal: m })} onAdd={() => add(items, m.name)} />
              })}
            </Group>
          )}
          {favs.length > 0 && <Group title="Favoris">{favs.map(row)}</Group>}
          {recent.length > 0 && <Group title="Récents">{recent.map(row)}</Group>}
          {starters.length > 0 && <Group title="Aliments courants">{starters.map(row)}</Group>}
        </>
      )}
      <button className="btn-line mt-3 w-full" onClick={() => setView({ at: 'form', name: query.trim() })}><Icon name="plus" size={20} />Créer un aliment</button>
      {last && (
        <div className="sticky bottom-0 mt-3 flex items-center gap-2 rounded-2xl bg-ink p-2 pl-4 text-bg shadow-[0_4rem_0_2rem_var(--surface)]" role="status">
          <span className="digits min-w-0 flex-1 text-sm"><b>Ajouté · {num(last.kcal)} kcal</b><span className="block truncate">{last.text}</span></span>
          <button className="btn px-3" onClick={() => { void removeFood(last.ids); setLast(null) }}>Annuler</button>
          <button className="btn bg-brand px-3 text-on-brand" onClick={onClose}>Terminé</button>
        </div>
      )}
    </Sheet>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mb-3"><h3 className="text-sm font-semibold text-ink-2">{title}</h3><ul className="divide-y divide-line">{children}</ul></section>
)

/** Toucher le nom pour régler la quantité, « + » pour ajouter tel quel */
function Row({ name, detail, onOpen, onAdd }: { name: string; detail: string; onOpen: () => void; onAdd: () => void }) {
  return (
    <li className="flex items-center gap-2 py-1">
      <button className="min-h-14 min-w-0 flex-1 text-left" onClick={onOpen}><span className="block font-semibold">{name}</span><span className="digits block text-sm text-ink-2">{detail}</span></button>
      <button className="btn-soft size-12 shrink-0 px-0" aria-label={`Ajouter ${name}`} onClick={onAdd}><Icon name="plus" /></button>
    </li>
  )
}

function FoodForm({ food, name: initial, onSave, onBack, onDelete }: { food?: CustomFood; name: string; onSave: (f: CustomFood) => void; onBack: () => void; onDelete?: () => void }) {
  const text = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','))
  const [name, setName] = useState(initial)
  const [drink, setDrink] = useState(food?.drink ?? false)
  const [kcal, setKcal] = useState(text(food?.kcal))
  const [protein, setProtein] = useState(text(food?.protein))
  const [label, setLabel] = useState(food?.portion?.[0] ?? '')
  const [grams, setGrams] = useState(text(food?.portion?.[1]))
  const [error, setError] = useState('')
  const unit = drink ? 'ml' : 'g'

  const submit = () => {
    const k = parseDecimal(kcal)
    const p = protein.trim() ? parseDecimal(protein) : null
    const g = grams.trim() ? parseDecimal(grams) : null
    if (!name.trim()) return setError('Donne un nom à l’aliment.')
    if (k === null || k > 900) return setError('Les kcal pour 100 vont de 0 à 900. Vérifie que ce ne sont pas des kJ.')
    if (protein.trim() && (p === null || p > 100)) return setError('Les protéines pour 100 vont de 0 à 100 g.')
    if (grams.trim() && (!g || g > 5000)) return setError(`Le poids d’une portion va de 1 à 5 000 ${unit}.`)
    if (label.trim() && !g) return setError(`Indique combien de ${unit} fait une portion.`)
    onSave({ ...(food?.id ? { id: food.id } : {}), name: name.trim(), kcal: k, protein: p, drink, portion: g ? [label.trim() || 'portion', g] : null })
  }

  return (
    <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); submit() }}>
      <Field label="Nom" value={name} onChange={setName} />
      <div className="grid grid-cols-2 gap-2">
        {[false, true].map((d) => <button key={String(d)} type="button" aria-pressed={drink === d} className={`btn ${drink === d ? 'bg-ink text-bg' : 'bg-bg'}`} onClick={() => setDrink(d)}>{d ? 'Boisson' : 'Aliment'}</button>)}
      </div>
      <p className="text-sm text-ink-2">Recopie la colonne « pour 100 {unit} » de l'étiquette.</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="kcal" value={kcal} onChange={setKcal} decimal />
        <Field label="Protéines (g)" value={protein} onChange={setProtein} decimal />
      </div>
      <p className="text-sm text-ink-2">Portion, facultatif : par exemple « dose » de 30 {unit}.</p>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Nom de la portion" value={label} onChange={setLabel} />
        <Field label={`Poids (${unit})`} value={grams} onChange={setGrams} decimal />
      </div>
      {error && <p role="alert" className="font-semibold">{error}</p>}
      <button className="btn-main">Enregistrer</button>
      <div className={`grid gap-2 ${onDelete ? 'grid-cols-2' : ''}`}>
        <button type="button" className="btn-line" onClick={onBack}><Icon name="back" size={20} />Liste</button>
        {onDelete && <button type="button" className="btn-line" onClick={onDelete}>Supprimer</button>}
      </div>
    </form>
  )
}

const Field = ({ label, value, onChange, decimal }: { label: string; value: string; onChange: (v: string) => void; decimal?: boolean }) => (
  <label className="block min-h-12 text-sm font-semibold">{label}
    <input className="field mt-1 min-h-12 font-normal" value={value} maxLength={60} autoComplete="off" inputMode={decimal ? 'decimal' : undefined} onChange={(e) => onChange(e.target.value)} />
  </label>
)
