import { setValue, shiftTimer, toggleSet, updateSettings } from '../db/actions'
import { clock } from '../domain/format'
import { nextSetLabel, remaining } from '../domain/timer'
import type { Exercise, RestTimer, SessionLog } from '../domain/types'
import { useNow, useStatusBar } from './device'
import { Icon } from './icons'
import { RirChips } from './RirChips'

const stop = () => updateSettings({ timer: null })
const TICKS = Array.from({ length: 36 }, (_, i) => i)

/** Repos plein écran : chrono, série suivante, et réserve de la série qu'on vient de finir. */
export function RestScreen({ timer, session, exercises, onMinimize }: { timer: RestTimer; session: SessionLog; exercises: Map<string, Exercise>; onMinimize: () => void }) {
  const left = remaining(timer.endsAt, useNow(200))
  const over = left <= 0
  useStatusBar(over ? '--brand' : '--soft')
  const log = session.exercises.find((e) => e.sets.some((s) => s.id === timer.setId))
  const set = log?.sets.find((s) => s.id === timer.setId)
  const ex = log && exercises.get(log.exerciseId)
  const total = Math.max(ex?.restSec ?? 90, left)
  // Recalculé en direct : suit une correction faite pendant le repos.
  const [name, serie, value] = (nextSetLabel(session, exercises) ?? timer.label).split(' · ')
  const b = 'btn min-h-16 px-0 text-lg'
  const muted = over ? '' : 'text-ink-2'

  return (
    <div className={`fixed inset-0 z-20 overflow-y-auto ${over ? 'bg-brand text-on-brand' : 'bg-soft'}`} role="timer" aria-label="Repos">
      <div className="mx-auto flex min-h-full max-w-lg flex-col px-4 pt-[env(safe-area-inset-top)] pb-[max(16px,env(safe-area-inset-bottom))]">
        <div className="flex min-h-14 items-center justify-between">
          <button className="btn -ml-3 px-3" onClick={onMinimize}><Icon name="down" /> Réduire</button>
          {set && <button className={`btn -mr-3 px-3 ${muted}`} onClick={() => toggleSet(set.id!, true)}>Annuler la série</button>}
        </div>
        <div className="relative mx-auto my-auto aspect-square w-full max-w-[min(330px,40dvh)] shrink-0">
          <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden="true">
            {TICKS.map((i) => {
              const a = ((i * 10 - 85) * Math.PI) / 180
              const on = over || i < Math.ceil((left / total) * TICKS.length)
              return <line key={i} x1={100 + 80 * Math.cos(a)} y1={100 + 80 * Math.sin(a)} x2={100 + 95 * Math.cos(a)} y2={100 + 95 * Math.sin(a)} stroke="currentColor" strokeWidth="7" strokeLinecap="round" opacity={on ? 1 : 0.16} />
            })}
          </svg>
          <div className="flex size-full flex-col items-center justify-center">
            <span className={`wide leading-none ${over ? 'text-[clamp(40px,14vw,58px)]' : 'text-[clamp(52px,19vw,78px)]'}`} data-testid="timer">{over ? `+${clock(left)}` : clock(left)}</span>
            <span className={over ? 'font-bold' : muted}>{over ? 'Repos terminé' : 'de repos'}</span>
          </div>
        </div>
        <div className="my-3 text-center">
          <p className={muted}>Ensuite</p>
          <p className="text-lg font-bold">{name}, {serie}</p>
          <p className="wide text-3xl">{value?.startsWith('–') ? <span className="text-xl">charge à choisir</span> : value}</p>
        </div>
        {set && ex?.unit === 'reps' && (
          <div className="my-3 text-ink">
            <p className={`mb-2 font-bold ${over ? 'text-on-brand' : ''}`}>Série {set.index + 1} : combien de reps en réserve ?</p>
            <RirChips value={set.rir} onPick={(n) => setValue([set.id!], 'rir', n)} />
          </div>
        )}
        <div className={`mt-auto grid gap-2 pt-3 ${over ? '' : 'grid-cols-3'}`}>
          {!over && <button className={`${b} bg-surface`} onClick={() => shiftTimer(-15)}>−15 s</button>}
          {!over && <button className={`${b} bg-surface`} onClick={() => shiftTimer(15)}>+15 s</button>}
          <button className={over ? 'btn wide min-h-18 bg-on-brand text-xl text-brand' : `${b} bg-accent text-on-accent`} onClick={stop}>{over ? 'Série suivante' : 'Passer'}</button>
        </div>
      </div>
    </div>
  )
}

/** Repos réduit, au-dessus de l'action principale. */
export function RestMini({ timer, onExpand }: { timer: RestTimer; onExpand: () => void }) {
  const left = remaining(timer.endsAt, useNow(200))
  const over = left <= 0
  return (
    <div className={`mb-2 flex items-center rounded-2xl ${over ? 'bg-brand text-on-brand' : 'bg-soft'}`} role="timer" aria-label="Repos">
      <button className="flex min-h-14 flex-1 items-center gap-3 pl-4 text-left" onClick={onExpand} aria-label="Agrandir le repos">
        <span className="wide text-2xl" data-testid="timer">{over ? `+${clock(left)}` : clock(left)}</span>
        <span className="text-sm font-semibold">{over ? 'Repos terminé' : 'de repos'}</span>
      </button>
      <button className="btn min-h-14" onClick={stop}>{over ? 'Fermer' : 'Passer'}</button>
    </div>
  )
}
