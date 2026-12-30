import type { ReactNode } from 'react'
import { followers, nudge, resumeExercise, undoReplace } from '../db/actions'
import { num, range, setText, shortDate } from '../domain/format'
import { startText } from '../domain/guide'
import { targetRir } from '../domain/program'
import type { Performance } from '../domain/progression'
import type { Exercise, ExerciseLog } from '../domain/types'
import { statusText, Tool } from './ExerciseCard'
import { Icon } from './icons'
import { Thumb } from './Sketch'
import { useExerciseSheets } from './useExerciseSheets'

interface Props {
  log: ExerciseLog
  exercise: Exercise
  exercises: Map<string, Exercise>
  week: number
  last?: Performance
  onPain: () => void
  onLeave: (replacementId?: number) => void
  /** Barre fixe en bas d'écran, avec l'action principale */
  dock: (action: ReactNode) => ReactNode
}

/** L'exercice en cours, seul à l'écran : une série active avec de grandes commandes. */
export function LiveExercise({ log, exercise: ex, exercises, week, last, onPain, onLeave, dock }: Props) {
  const { openField, check, pain, setPanel, start, sheets } = useExerciseSheets({ log, ex, exercises, week, live: true, onPain, onLeave })
  const stopped = statusText(log)
  const active = stopped ? undefined : log.sets.find((s) => !s.done)
  const n = active ? log.sets.indexOf(active) + 1 : 0
  const unit = ex.unit === 's' ? 's' : 'reps'

  return (
    <section aria-label={ex.name} data-testid={`ex-${ex.id}`}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 pt-1">
          <h1 className={`wide leading-[1.02] ${ex.name.length > 18 ? 'text-2xl' : 'text-[31px]'}`}>{ex.name}</h1>
          {ex.hint && <p className="mt-1 text-sm text-ink-2">{ex.hint}</p>}
        </div>
        <button className="flex shrink-0 flex-col items-center text-xs font-bold" onClick={() => setPanel('sketch')} aria-label={`Aide : ${ex.name}`}>
          <span className="plate size-24 border border-line bg-[#fff]"><Thumb id={ex.id} className="size-[82%]" /></span>Aide
        </button>
      </div>

      <div className="mt-2 text-sm">
        {stopped ? <p className="font-semibold">{stopped}</p>
          : start ? <p className="rounded-2xl bg-soft px-3 py-2"><b>Repère : {startText(ex)}{ex.hint === 'par haltère' ? ' par haltère' : ''}.</b> Commence en bas et garde {targetRir(week).label} reps en réserve.</p>
            : log.suggestion.kind === 'hausse' ? <p className="flex w-fit items-start gap-1.5 rounded-2xl bg-brand px-3 py-2 font-semibold text-on-brand"><Icon name="up" size={18} width={3} />{log.suggestion.reason}</p>
              : <p className="text-ink-2">{log.suggestion.reason}</p>}
        {last && <p className="digits mt-1.5" data-testid="last-perf"><span className="text-ink-2">Le {shortDate(last.date)} : </span><b>{last.sets.filter((s) => s.done).map((s) => setText(s, ex)).join(' · ') || 'arrêté'}</b></p>}
      </div>

      <div className="mt-2" role="group" aria-label="Séries">
        {log.sets.map((s, i) => {
          if (s.id === active?.id) {
            return (
              <div key={s.id} className="my-1 rounded-[28px] bg-soft p-2.5" data-testid="set">
                <p className="mb-2 flex justify-between px-2 text-sm"><b>Série {i + 1}</b><span>objectif {range(ex)}</span></p>
                <div className="grid gap-2">
                  {ex.weighted && (
                    <Big value={s.weight} unit="kg" name="Poids" set={i + 1} step="poids" onOpen={() => openField(s, 'weight')}
                      onStep={(d) => nudge([s.id!, ...followers(log.sets, s)], 'weight', d * (ex.step || 1))} />
                  )}
                  <Big value={s.reps} unit={unit} name={ex.unit === 's' ? 'Durée' : 'Reps'} set={i + 1} step={ex.unit === 's' ? 'durée' : 'reps'} onOpen={() => openField(s, 'reps')}
                    onStep={(d) => nudge([s.id!], 'reps', d * (ex.unit === 's' ? 5 : 1))} />
                </div>
              </div>
            )
          }
          const text = setText(s, ex)
          return (
            <div key={s.id} className="flex items-center gap-1 py-1" data-testid="set">
              <button className="flex min-h-12 min-w-0 flex-1 items-center gap-3 pl-3 text-left" onClick={() => openField(s, ex.weighted ? 'weight' : 'reps')} aria-label={`Modifier la série ${i + 1} : ${text}`}>
                <span className="digits w-3 text-ink-2">{i + 1}</span>
                <span className={`wide flex-1 text-xl ${s.done ? '' : 'text-ink-2'}`}>{text}</span>
                {s.done && s.rir !== null && <span className="pr-2 text-sm text-ink-2">{s.rir === 5 ? '5+' : s.rir} en réserve</span>}
              </button>
              <button role="checkbox" aria-checked={s.done} aria-label={`Valider la série ${i + 1}`} onClick={() => check(s)}
                className={`flex size-12 items-center justify-center rounded-2xl transition-transform active:scale-90 ${s.done ? 'bg-accent text-on-accent' : 'border-2 border-line text-line'}`}>
                <Icon name="check" size={24} width={3.2} />
              </button>
            </div>
          )
        })}
      </div>

      <div className="mt-1 grid grid-cols-3 gap-1.5">
        {log.status === 'remplacé' ? <Tool icon="back" label="Rétablir" onClick={() => undoReplace(log.id!)} />
          : stopped ? <Tool icon="back" label="Reprendre" onClick={() => resumeExercise(log.id!)} />
            : <Tool icon="alert" label="Douleur" onClick={pain} />}
        <Tool icon="swap" label="Remplacer" disabled={log.status === 'remplacé'} onClick={() => setPanel('replace')} />
        <Tool icon="more" label="Plus" onClick={() => setPanel('more')} />
      </div>
      {log.note && <p className="mt-2 px-1 text-sm whitespace-pre-wrap text-ink-2">{log.note}</p>}

      {dock(active
        ? <button className="btn-main wide min-h-18 text-xl" onClick={() => check(active)}><Icon name="check" size={26} width={3.4} />Valider la série {n}</button>
        : <button className="btn-main wide min-h-18 text-xl" onClick={() => onLeave()}>Continuer</button>)}
      {sheets}
    </section>
  )
}

function Big({ value, unit, name, set, step, onOpen, onStep }: { value: number | null; unit: string; name: string; set: number; step: string; onOpen: () => void; onStep: (dir: 1 | -1) => unknown }) {
  const c = 'flex size-17 items-center justify-center rounded-3xl bg-surface transition-transform active:scale-95'
  const text = value === null ? '–' : num(value)
  return (
    <div className="grid grid-cols-[68px_1fr_68px] items-center">
      <button className={c} aria-label={`Moins de ${step}`} onClick={() => onStep(-1)}><Icon name="minus" size={26} width={3} /></button>
      <button className="flex min-h-17 min-w-0 items-baseline justify-center gap-1.5 self-stretch pt-1" onClick={onOpen} aria-label={`${name}, série ${set} : ${value === null ? 'vide' : text}`}>
        <span className={`wide leading-none ${text.length > 4 ? 'text-[42px]' : 'text-[56px]'}`}>{text}</span><span>{unit}</span>
      </button>
      <button className={c} aria-label={`Plus de ${step}`} onClick={() => onStep(1)}><Icon name="plus" size={26} width={3} /></button>
    </div>
  )
}
