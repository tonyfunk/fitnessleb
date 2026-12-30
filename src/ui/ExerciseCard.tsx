import { resumeExercise, undoReplace } from '../db/actions'
import { num, range } from '../domain/format'
import type { Exercise, ExerciseLog } from '../domain/types'
import { Icon, type IconName } from './icons'
import { useExerciseSheets, type Field } from './useExerciseSheets'

interface Props {
  log: ExerciseLog
  exercise: Exercise
  exercises: Map<string, Exercise>
  week: number
  open: boolean
  onToggleOpen: () => void
}

/** Un exercice d'une séance passée, à consulter ou corriger. */
export function ExerciseCard({ log, exercise: ex, exercises, week, open, onToggleOpen }: Props) {
  const { openField, check, tryRemove, pain, skip, setPanel, sheets } = useExerciseSheets({ log, ex, exercises, week, live: false })
  const done = log.sets.filter((s) => s.done)
  const stopped = log.status !== 'prévu'
  const hasRir = ex.unit !== 's'

  return (
    <section className="rounded-3xl bg-surface" aria-label={ex.name} data-testid={`ex-${ex.id}`}>
      <button className="flex min-h-16 w-full items-center gap-3 px-4 py-2 text-left" onClick={onToggleOpen} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className={`block leading-tight font-bold ${stopped ? 'text-ink-2' : ''}`}>{ex.name}</span>
          <span className="block text-sm text-ink-2">{statusText(log) ?? <>{log.sets.length} × {range(ex)}{ex.hint && `, ${ex.hint}`}</>}</span>
        </span>
        <span className="digits font-semibold text-ink-2">{done.length}/{log.sets.length}</span>
        <span className={`text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`}><Icon name="down" size={20} /></span>
      </button>

      {open && (
        <div className="px-2 pb-3">
          <div className="grid gap-1.5" role="group" aria-label="Séries">
            <div className="set-row px-0 text-center text-xs font-semibold text-ink-2" aria-hidden="true">
              <span /><span>{ex.weighted ? 'Poids (kg)' : ''}</span><span>{ex.unit === 's' ? 'Secondes' : 'Reps'}</span><span>{hasRir ? 'Réserve' : ''}</span><span />
            </div>
            {log.sets.map((s, i) => {
              const cell = (f: Field, value: number | null, label: string) => (
                <button className="wide min-h-13 rounded-2xl bg-bg text-xl"
                  onClick={() => openField(s, f)} aria-label={`${label}, série ${i + 1} : ${value === null ? 'vide' : num(value)}`}>
                  {value === null ? '–' : num(value)}
                </button>
              )
              return (
                <div key={s.id} className="set-row" data-testid="set">
                  <span className="digits self-center text-center font-semibold text-ink-2">{i + 1}</span>
                  {ex.weighted ? cell('weight', s.weight, 'Poids') : <span />}
                  {cell('reps', s.reps, ex.unit === 's' ? 'Durée' : 'Reps')}
                  {hasRir ? cell('rir', s.rir, 'Reps en réserve') : <span />}
                  <button role="checkbox" aria-checked={s.done} aria-label={`Valider la série ${i + 1}`} onClick={() => check(s)}
                    className={`flex min-h-13 items-center justify-center rounded-2xl transition-transform active:scale-90 ${s.done ? 'bg-accent text-on-accent' : 'border-2 border-line text-line'}`}>
                    <Icon name="check" size={26} width={3} />
                  </button>
                </div>
              )
            })}
          </div>

          <button className="btn mt-2 w-full bg-bg" disabled={log.sets.length < 2} onClick={() => tryRemove(log.sets.at(-1))}><Icon name="minus" size={18} /> Supprimer la dernière série</button>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {log.status === 'remplacé'
              ? <Tool icon="back" label="Rétablir" onClick={() => undoReplace(log.id!)} />
              : stopped
                ? <Tool icon="back" label="Reprendre" onClick={() => resumeExercise(log.id!)} />
                : <Tool icon="skip" label="Passer" onClick={skip} />}
            <Tool icon="swap" label="Remplacer" disabled={log.status === 'remplacé'} onClick={() => setPanel('replace')} />
            <Tool icon="alert" label="Douleur" disabled={log.pain} onClick={pain} />
            <Tool icon="more" label="Plus" onClick={() => setPanel('more')} />
          </div>
          {log.note && <p className="mt-2 px-1 text-sm whitespace-pre-wrap text-ink-2">{log.note}</p>}
        </div>
      )}
      {sheets}
    </section>
  )
}

/** « Passé », « Arrêté : douleur »… ou null si l'exercice suit son cours. */
export function statusText(log: ExerciseLog): string | null {
  return log.pain ? 'Arrêté : douleur' : log.status === 'passé' ? 'Passé' : log.status === 'remplacé' ? 'Remplacé' : null
}

export function Tool({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-semibold text-ink-2 active:bg-bg" onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={22} width={icon === 'more' ? 4 : 2} />{label}
    </button>
  )
}
