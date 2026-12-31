import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { setDaily } from '../db/actions'
import { db } from '../db/db'
import { addDays, dayKey, fromDayKey, longDate, num } from '../domain/format'
import { totals } from '../domain/foods'
import { movingAverage } from '../domain/stats'
import type { Daily } from '../domain/types'
import { Header } from '../ui/bits'
import { useNow } from '../ui/device'
import { AddFood } from '../ui/AddFood'
import { DaySummary, FoodList } from '../ui/FoodDay'
import { go, useSessions, useSettings } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { NumberPad } from '../ui/NumberPad'
import { Sheet } from '../ui/Sheet'

type Key = Exclude<keyof Daily, 'date'>

const FIELDS: Record<Key, { title: string; unit: string; goal?: string; target?: number; step: number; quick: number[]; decimal: boolean; max: number; fallback: number }> = {
  weight: { title: 'Poids du corps', unit: 'kg', step: 0.1, quick: [], decimal: true, max: 400, fallback: 110 },
  steps: { title: 'Pas', unit: 'pas', goal: 'objectif 8 000', target: 8000, step: 500, quick: [1000, 2000], decimal: false, max: 200_000, fallback: 0 },
  protein: { title: 'Protéines', unit: 'g', goal: 'objectif 140-160 g', target: 140, step: 5, quick: [20, 30, 40], decimal: false, max: 1000, fallback: 0 },
  sleep: { title: 'Sommeil', unit: 'h', goal: '7 h minimum', target: 7, step: 0.25, quick: [], decimal: true, max: 24, fallback: 7 },
}

export function DailyLog() {
  const settings = useSettings()
  const sessions = useSessions()
  const today = dayKey(useNow(30_000))
  const [date, setDate] = useState(today)
  // App restée ouverte après minuit : on passe au nouveau jour au lieu d'écrire sur la veille.
  const shown = useRef(today)
  useEffect(() => {
    if (shown.current === today) return
    const old = shown.current
    shown.current = today
    setDate((d) => (d === old ? today : d))
  }, [today])
  const [edit, setEdit] = useState<Key | null>(null)
  const all = useLiveQuery(() => db.daily.toArray())
  const [adding, setAdding] = useState(false)
  const food = useLiveQuery(() => db.foodLog.where({ date }).sortBy('at'), [date])
  if (!all || !settings || !sessions || !food) return null

  const eaten = totals(food)
  const done = sessions.filter((s) => s.status === 'terminée' && dayKey(s.startedAt) === date)

  const day = all.find((d) => d.date === date)
  const avg = movingAverage(all.filter((d) => d.date <= date)).at(-1)
  const lastWeight = avg?.weight ?? FIELDS.weight.fallback
  const label = date === today ? "Aujourd'hui" : date === addDays(today, -1) ? 'Hier' : longDate(fromDayKey(date).getTime())

  return (
    <>
      <Header title="Journal" right={<button className="btn w-12 px-0 text-ink-2" aria-label="Réglages" onClick={() => go('/reglages')}><Icon name="settings" /></button>} />
      <div className="mb-2 flex items-center">
        <button className="btn w-12 px-0" aria-label="Jour précédent" onClick={() => setDate(addDays(date, -1))}><Icon name="back" /></button>
        <p className="flex-1 text-center font-bold first-letter:uppercase">{label}</p>
        <button className="btn w-12 px-0" aria-label="Jour suivant" disabled={date >= today} onClick={() => setDate(addDays(date, 1))}><Icon name="next" /></button>
      </div>
      <DaySummary kcal={eaten.kcal} target={settings.kcalTarget} onAdd={() => setAdding(true)} stats={[
        { label: 'Protéines', value: `${num(eaten.protein + (day?.protein ?? 0))} g`, note: 'sur 140 g' },
        { label: 'Pas', value: num(day?.steps ?? 0), note: 'sur 8 000' },
        { label: 'Séance', value: done.length ? done.map((s) => s.type).join(' + ') : '–', note: done.length ? 'terminée' : 'aucune' },
      ]} />
      <FoodList items={food} />
      <div className="grid gap-2">
        {(Object.keys(FIELDS) as Key[]).map((k) => {
          const f = FIELDS[k]
          const own = day?.[k] ?? null
          // Protéines : ce qui vient des aliments s'ajoute à ce qui est saisi ici.
          const v = k === 'protein' && food.length > 0 ? eaten.protein + (own ?? 0) : own
          return (
            <section key={k} className="card py-3">
              <button className="flex min-h-14 w-full items-center gap-3 text-left" onClick={() => setEdit(k)} aria-label={`${f.title} : ${v === null ? 'à saisir' : `${num(v)} ${f.unit}`}`}>
                <span className="flex-1"><span className="block font-semibold">{f.title}</span>
                  <span className="digits block text-sm text-ink-2">{k === 'weight' ? (avg ? `moyenne 7 jours : ${num(avg.avg, 1)} kg` : 'moyenne sur 7 jours dès la première pesée') : k === 'protein' && food.length > 0 ? `${num(eaten.protein)} g des aliments, ${num(own ?? 0)} g ajoutés ici` : f.goal}</span></span>
                {v === null
                  ? <span className="flex size-12 items-center justify-center rounded-xl bg-soft"><Icon name="plus" /></span>
                  : <span className="digits"><b className="wide text-3xl">{num(v)}</b> <span className="text-ink-2">{f.unit}</span></span>}
              </button>
              {f.target && (
                <div className="mt-1 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, ((v ?? 0) / f.target) * 100)}%` }} />
                </div>
              )}
              {f.quick.length > 0 && (
                <div className="mt-3 flex gap-2">
                  {f.quick.map((q) => <button key={q} className="btn flex-1 bg-bg px-2" onClick={() => setDaily(date, { [k]: Math.min(f.max, (own ?? 0) + q) })}>+{num(q)}{k === 'protein' ? ' g' : ''}</button>)}
                </div>
              )}
            </section>
          )
        })}
      </div>
      {adding && <AddFood date={date} onClose={() => setAdding(false)} />}
      {edit && (
        <Sheet title={FIELDS[edit].title} onClose={() => setEdit(null)}>
          {edit === 'protein' && food.length > 0 && <p className="mb-3 text-ink-2">Seulement ce que tu n'as pas noté comme aliment. Les {num(eaten.protein)} g de tes aliments sont déjà comptés.</p>}
          <NumberPad key={`${date}-${edit}`} value={day?.[edit] ?? null} {...FIELDS[edit]} fallback={edit === 'weight' ? lastWeight : FIELDS[edit].fallback}
            onChange={(v) => { void setDaily(date, { [edit]: v }) }} onDone={() => setEdit(null)} />
        </Sheet>
      )}
    </>
  )
}
