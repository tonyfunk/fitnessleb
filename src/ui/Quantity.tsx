import { num } from '../domain/format'
import { totals, toItem, type Food, type Portion } from '../domain/foods'
import { NumberPad } from './NumberPad'

export interface Amount { qty: number; portion: Portion | null }

export const defaultAmount = (food: Food): Amount => (food.portions[0] ? { qty: 1, portion: food.portions[0] } : { qty: 100, portion: null })

/** Portion ou grammes, puis pavé numérique. Les valeurs se recalculent à chaque touche. */
export function Quantity({ food, value, onChange, onDone, doneLabel }: { food: Food; value: Amount; onChange: (a: Amount) => void; onDone: () => void; doneLabel: string }) {
  const { kcal, protein } = totals([toItem(food, value.qty, value.portion)])
  const unit = food.drink ? 'ml' : 'g'
  const same = (a: Portion | null, b: Portion | null) => a?.[0] === b?.[0]
  // Une portion retirée depuis de l'aliment reste proposée tant que la saisie l'utilise.
  const portions = value.portion && !food.portions.some((p) => same(p, value.portion)) ? [value.portion, ...food.portions] : food.portions
  return (
    <>
      <p className="digits mb-3 text-ink-2"><b className="wide text-2xl text-ink">{num(kcal)} kcal</b>{food.protein !== null && ` · ${num(protein)} g de protéines`}</p>
      {portions.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {[...portions, null].map((p) => (
            <button key={p?.[0] ?? unit} aria-pressed={same(p, value.portion)} className={`btn min-w-14 ${same(p, value.portion) ? 'bg-ink text-bg' : 'bg-bg'}`}
              onClick={() => { if (!same(p, value.portion)) onChange(p ? { qty: 1, portion: p } : { qty: Math.round(value.qty * (value.portion?.[1] ?? 1)) || 100, portion: null }) }}>
              {p ? <>{p[0]} <span className="digits font-normal opacity-75">{num(p[1])} {unit}</span></> : unit}
            </button>
          ))}
        </div>
      )}
      <NumberPad key={value.portion?.[0] ?? unit} value={value.qty} unit={value.portion ? '×' : unit} step={value.portion ? 0.5 : 10} decimal max={value.portion ? 50 : 5000}
        onChange={(v) => onChange({ ...value, qty: v ?? 0 })} onDone={onDone} doneLabel={doneLabel} />
    </>
  )
}
