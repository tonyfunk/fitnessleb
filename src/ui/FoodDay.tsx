import { useState } from 'react'
import { removeFood, saveMeal, updateFood } from '../db/food'
import { num } from '../domain/format'
import { kcalOf, qtyText, type FoodEntry } from '../domain/foods'
import { Icon } from './icons'
import { Quantity, type Amount } from './Quantity'
import { Sheet } from './Sheet'
import { asFood, useFoods } from './useFoods'

export function DaySummary({ kcal, target, stats, onAdd }: { kcal: number; target: number | null; stats: { label: string; value: string; note: string }[]; onAdd: () => void }) {
  const left = target ? target - kcal : 0
  return (
    <section className="mb-2 rounded-3xl bg-brand p-4 text-on-brand" aria-label="Bilan du jour">
      <div className="flex items-baseline justify-between gap-2">
        <p><span className="wide digits text-5xl" data-testid="kcal">{num(kcal)}</span> <span className="font-semibold">kcal</span></p>
        {target && <p className="digits text-right text-sm font-semibold">{left >= 0 ? `reste ${num(left)}` : `${num(-left)} de plus`}<br />objectif {num(target)}</p>}
      </div>
      {target && (
        <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-on-brand/15" aria-hidden="true">
          <div className="h-full rounded-full bg-on-brand" style={{ width: `${Math.min(100, (kcal / target) * 100)}%` }} />
        </div>
      )}
      <dl className="mt-3 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <div key={s.label}><dt className="text-sm">{s.label}</dt><dd className="wide digits text-xl">{s.value}</dd><dd className="digits text-sm">{s.note}</dd></div>
        ))}
      </dl>
      <button className="btn mt-3 min-h-14 w-full bg-on-brand text-lg text-brand" onClick={onAdd}><Icon name="plus" width={2.6} />Ajouter un aliment</button>
    </section>
  )
}

export function FoodList({ items }: { items: FoodEntry[] }) {
  const [editing, setEditing] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  if (!items.length) return null
  const entry = items.find((e) => e.id === editing)
  return (
    <section className="card mb-2 py-2" aria-label="Aliments du jour">
      <ul className="divide-y divide-line">
        {items.map((e) => (
          <li key={e.id}>
            <button className="flex min-h-14 w-full items-center gap-3 py-1.5 text-left" onClick={() => setEditing(e.id!)}>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{e.name}</span><span className="digits block text-sm text-ink-2">{qtyText(e)}</span></span>
              <span className="digits shrink-0"><b>{num(Math.round(kcalOf(e)))}</b> <span className="text-sm text-ink-2">kcal</span></span>
            </button>
          </li>
        ))}
      </ul>
      {items.length > 1 && <button className="btn w-full text-ink-2" onClick={() => setSaving(true)}>Enregistrer comme repas</button>}
      {entry && <EditEntry key={entry.id} entry={entry} onClose={() => setEditing(null)} />}
      {saving && <SaveMeal items={items} onClose={() => setSaving(false)} />}
    </section>
  )
}

function EditEntry({ entry, onClose }: { entry: FoodEntry; onClose: () => void }) {
  const foods = useFoods()
  const [value, setValue] = useState<Amount>({ qty: entry.qty, portion: entry.portion })
  // Valeurs copiées à la saisie, portions actuelles de l'aliment
  const food = { ...asFood(entry), portions: foods?.byKey.get(entry.food)?.portions ?? asFood(entry).portions }
  return (
    <Sheet title={entry.name} onClose={onClose}>
      <Quantity food={food} value={value} doneLabel="OK" onDone={onClose}
        // Champ vidé pendant la frappe : l'ancienne quantité reste en base.
        onChange={(a) => { setValue(a); if (a.qty > 0) void updateFood(entry.id!, a) }} />
      <button className="btn mt-2 w-full text-ink-2" onClick={() => { void removeFood([entry.id!]); onClose() }}>Supprimer</button>
    </Sheet>
  )
}

function SaveMeal({ items, onClose }: { items: FoodEntry[]; onClose: () => void }) {
  const [name, setName] = useState('')
  const [off, setOff] = useState<number[]>([])
  const kept = items.filter((e) => !off.includes(e.id!))
  return (
    <Sheet title="Enregistrer comme repas" onClose={onClose}>
      <form onSubmit={(ev) => {
        ev.preventDefault()
        if (!name.trim() || !kept.length) return
        void saveMeal({ name: name.trim(), items: kept.map(({ id: _i, date: _d, at: _a, ...item }) => item) })
        onClose()
      }}>
        <input className="field min-h-12" aria-label="Nom du repas" placeholder="Nom, par exemple Petit-déj" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        <ul className="my-3 divide-y divide-line">
          {items.map((e) => {
            const on = !off.includes(e.id!)
            return (
              <li key={e.id}>
                <button type="button" role="checkbox" aria-checked={on} className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => setOff(on ? [...off, e.id!] : off.filter((x) => x !== e.id))}>
                  <span className="flex-1">{e.name} <span className="digits text-sm text-ink-2">{qtyText(e)}</span></span>
                  <span className={`flex size-8 items-center justify-center rounded-xl border-2 ${on ? 'border-accent bg-accent text-on-accent' : 'border-line text-transparent'}`}><Icon name="check" size={18} width={3} /></span>
                </button>
              </li>
            )
          })}
        </ul>
        <button className="btn-main" disabled={!name.trim() || !kept.length}>Enregistrer</button>
      </form>
    </Sheet>
  )
}
