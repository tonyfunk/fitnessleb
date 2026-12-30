import { useState } from 'react'
import { num, parseDecimal, round2 } from '../domain/format'
import { Icon } from './icons'

export interface PadProps {
  value: number | null
  unit: string
  step: number
  decimal: boolean
  max: number
  /** Appelé à chaque frappe : la valeur est enregistrée immédiatement */
  onChange: (value: number | null) => void
  onDone: () => void
  doneLabel?: string
  /** Point de départ des boutons +/- quand le champ est vide */
  fallback?: number
}

const show = (v: number | null) => (v === null ? '' : num(v).replace(/[\s\u202f\u00a0]/g, ''))

export function NumberPad({ value, unit, step, decimal, max, onChange, onDone, doneLabel = 'OK', fallback = 0 }: PadProps) {
  const [text, setText] = useState(() => show(value))
  // Tant qu'on n'a rien tapé, la première touche remplace toute la valeur.
  const [fresh, setFresh] = useState(true)

  const apply = (next: string) => {
    const v = parseDecimal(next)
    if (next !== '' && (v === null || v > max || (next.split(',')[1]?.length ?? 0) > 2)) return
    setText(next)
    setFresh(false)
    onChange(v)
  }
  const press = (key: string) => {
    const base = fresh ? '' : text
    if (key === ',') { if (!base.includes(',')) apply((base || '0') + ',') } else apply(base === '0' ? key : base + key)
  }
  const bump = (d: number) => {
    const v = Math.min(max, Math.max(0, round2((parseDecimal(text) ?? fallback) + d)))
    setText(show(v))
    setFresh(true)
    onChange(v)
  }

  const key = 'btn min-h-14 bg-bg text-2xl digits px-0'
  return (
    <div>
      <div className="mb-3 grid grid-cols-[64px_1fr_64px] items-center gap-2">
        <button className="btn-soft min-h-16 px-0" onClick={() => bump(-step)} aria-label={`Moins ${num(step)}`}><Icon name="minus" size={28} width={2.5} /></button>
        <output className="text-center" aria-live="polite" data-testid="pad-value">
          <span className={`wide digits rounded-lg px-1 text-5xl ${fresh && text ? 'bg-soft' : ''}`}>{text || '–'}</span>
          <span className="ml-2 text-lg text-ink-2">{unit}</span>
        </output>
        <button className="btn-soft min-h-16 px-0" onClick={() => bump(step)} aria-label={`Plus ${num(step)}`}><Icon name="plus" size={28} width={2.5} /></button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {'123456789'.split('').map((k) => <button key={k} className={key} onClick={() => press(k)}>{k}</button>)}
        {decimal ? <button className={key} onClick={() => press(',')} aria-label="Virgule">,</button> : <span />}
        <button className={key} onClick={() => press('0')}>0</button>
        <button className={key} onClick={() => apply(fresh ? '' : text.slice(0, -1))} aria-label="Effacer"><Icon name="erase" /></button>
      </div>
      <button className="btn-main mt-3" onClick={onDone}>{doneLabel}</button>
    </div>
  )
}
