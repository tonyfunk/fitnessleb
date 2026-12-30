import { useState } from 'react'
import type { Exercise } from '../domain/types'
import { Thumb } from './Sketch'

export function ReplaceList({ ex, exercises, onPick }: { ex: Exercise; exercises: Map<string, Exercise>; onPick: (id: string) => void }) {
  const [all, setAll] = useState(false)
  const best = ex.alternatives.map((id) => exercises.get(id)).filter((e) => e !== undefined)
  const others = [...exercises.values()].filter((e) => e.id !== ex.id && !ex.alternatives.includes(e.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const row = (e: Exercise) => (
    <button key={e.id} className="btn-line min-h-16 px-3 text-left" onClick={() => onPick(e.id)}>
      <Thumb id={e.id} className="size-13" />
      <span className="min-w-0 flex-1">{e.name}</span><span className="text-sm font-normal text-ink-2">{e.equipment}</span>
    </button>
  )
  return (
    <div className="grid gap-2">
      {best.map(row)}
      {all ? others.map(row) : <button className="btn text-ink-2" onClick={() => setAll(true)}>Voir tous les exercices</button>}
    </div>
  )
}
