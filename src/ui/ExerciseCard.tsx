import { useState } from 'react'
import {
  addSet, followers, nudge, removeSet, replaceExercise, reportPain, resumeExercise, setValue, skipExercise, toggleSet,
  undoReplace, updateExerciseNote,
} from '../db/actions'
import { kg, num, range, setText, shortDate } from '../domain/format'
import { GUIDES, startText } from '../domain/guide'
import { targetRir } from '../domain/program'
import type { Performance } from '../domain/progression'
import type { Exercise, ExerciseLog, WorkoutSet } from '../domain/types'
import { NoteField } from './bits'
import { Icon, type IconName } from './icons'
import { NumberPad } from './NumberPad'
import { Confirm, Sheet } from './Sheet'
import { SketchSheet, Thumb } from './Sketch'

type Field = 'weight' | 'reps' | 'rir'

interface Props {
  log: ExerciseLog
  exercise: Exercise
  exercises: Map<string, Exercise>
  week: number
  last?: Performance
  open: boolean
  onToggleOpen: () => void
  /** Séance en cours : chrono de repos et série active mise en avant */
  live: boolean
}

export function ExerciseCard({ log, exercise: ex, exercises, week, last, open, onToggleOpen, live }: Props) {
  const [edit, setEdit] = useState<{ id: number; field: Field; ids: number[] } | null>(null)
  const [panel, setPanel] = useState<'replace' | 'note' | 'pain' | 'sketch' | null>(null)
  const [removing, setRemoving] = useState<number | null>(null)

  const done = log.sets.filter((s) => s.done)
  const active = live ? log.sets.find((s) => !s.done) : undefined
  const stopped = log.status !== 'prévu'
  const hasRir = ex.unit !== 's'
  // Repère affiché tant que l'exercice n'a pas de référence ; jamais prérempli.
  const start = live && log.suggestion.kind === 'première' && ex.weighted ? GUIDES[ex.id]?.start : undefined
  const fields: Field[] = [...(ex.weighted ? ['weight' as const] : []), 'reps', ...(hasRir ? ['rir' as const] : [])]

  const openField = (set: WorkoutSet, field: Field) =>
    setEdit({ id: set.id!, field, ids: field === 'weight' ? [set.id!, ...followers(log.sets, set)] : [set.id!] })

  const check = (set: WorkoutSet) => {
    if (!set.done && ex.weighted && set.weight === null) return openField(set, 'weight')
    if (!set.done && set.reps === null) return openField(set, 'reps')
    void toggleSet(set.id!, live)
  }

  const tryRemove = (set?: WorkoutSet) => {
    if (!set || log.sets.length < 2) return
    if (set.done) setRemoving(set.id!)
    else void removeSet(set.id!)
  }

  const editing = edit && log.sets.find((s) => s.id === edit.id)
  const nextField = edit ? fields[fields.indexOf(edit.field) + 1] : undefined

  return (
    <section className="rounded-2xl bg-surface" aria-label={ex.name} data-testid={`ex-${ex.id}`}>
      <button className="flex min-h-16 w-full items-center gap-3 px-3 py-2 text-left" onClick={onToggleOpen} aria-expanded={open}>
        <span className="min-w-0 flex-1">
          <span className={`block text-lg leading-tight font-bold ${stopped ? 'text-ink-2' : ''}`}>{ex.name}</span>
          <span className="block text-sm text-ink-2">
            {log.pain ? 'Arrêté : douleur' : log.status === 'passé' ? 'Passé' : log.status === 'remplacé' ? 'Remplacé'
              : <>{log.sets.length} × {range(ex)}{ex.hint && ` · ${ex.hint}`}</>}
          </span>
        </span>
        {!stopped && done.length === log.sets.length
          ? <span className="text-accent"><Icon name="check" width={3} /></span>
          : <span className="digits font-semibold text-ink-2">{done.length}/{log.sets.length}</span>}
        <span className={`text-ink-2 transition-transform ${open ? 'rotate-180' : ''}`}><Icon name="down" size={20} /></span>
      </button>

      {open && (
        <div className="px-2 pb-3">
          {live && !stopped && (
            <div className="mb-2 flex items-center gap-2 px-1 text-sm">
              <div className="min-w-0 flex-1">
              <p className={`flex items-start gap-1.5 ${log.suggestion.kind === 'hausse' ? 'font-semibold text-accent' : 'text-ink-2'}`}>
                {log.suggestion.kind === 'hausse' && <Icon name="up" size={18} width={2.5} />}{start ? <span><b className="text-ink">Repère : {startText(ex)}{ex.hint === 'par haltère' ? ' par haltère' : ''}.</b> Commence en bas et garde {targetRir(week).label} reps en réserve.</span> : log.suggestion.reason}
              </p>
              <p className="digits mt-1" data-testid="last-perf">
                {last
                  ? <><span className="text-ink-2">Le {shortDate(last.date)} : </span><b>{last.sets.filter((s) => s.done).map((s) => setText(s, ex)).join(' · ') || 'arrêté'}</b></>
                  : <span className="text-ink-2">Aucune performance enregistrée.</span>}
              </p>
              </div>
              <button className="flex w-18 shrink-0 flex-col items-center rounded-xl border border-line p-1 text-xs font-semibold active:bg-bg" onClick={() => setPanel('sketch')} aria-label={`Aide : ${ex.name}`}>
                <Thumb id={ex.id} className="size-14" />Aide
              </button>
            </div>
          )}

          <div className="grid gap-1.5" role="group" aria-label="Séries">
            <div className="set-row px-0 text-center text-xs font-semibold text-ink-2" aria-hidden="true">
              <span /><span>{ex.weighted ? 'Poids (kg)' : ''}</span><span>{ex.unit === 's' ? 'Secondes' : 'Reps'}</span><span>{hasRir ? 'Réserve' : ''}</span><span />
            </div>
            {log.sets.map((s, i) => {
              const on = s.id === active?.id && !stopped
              const cell = (f: Field, value: number | null, label: string) => (
                <button className={`digits min-h-13 rounded-xl border-2 text-2xl font-bold ${on ? 'border-accent/40 bg-surface' : 'border-transparent bg-bg'} ${s.done ? 'text-ink-2' : ''}`}
                  onClick={() => openField(s, f)} aria-label={`${label}, série ${i + 1} : ${value === null ? 'vide' : num(value)}`}>
                  {value === null ? '–' : num(value)}
                </button>
              )
              return (
                <div key={s.id} className={on ? 'rounded-2xl bg-soft py-1.5' : ''} data-testid="set">
                  <div className="set-row">
                    <span className="digits self-center text-center text-lg font-semibold text-ink-2">{i + 1}</span>
                    {ex.weighted ? cell('weight', s.weight, 'Poids') : <span />}
                    {cell('reps', s.reps, ex.unit === 's' ? 'Durée' : 'Reps')}
                    {hasRir ? cell('rir', s.rir, 'Reps en réserve') : <span />}
                    <button role="checkbox" aria-checked={s.done} aria-label={`Valider la série ${i + 1}`} onClick={() => check(s)}
                      className={`flex min-h-13 items-center justify-center rounded-xl border-2 transition-transform active:scale-90 ${s.done ? 'border-accent bg-accent text-on-accent' : on ? 'border-accent bg-surface text-accent' : 'border-line bg-surface text-line'}`}>
                      <Icon name="check" size={28} width={3} />
                    </button>
                  </div>
                  {on && (
                    <div className="set-row mt-1.5">
                      <span />
                      {ex.weighted ? <Stepper label="poids" onStep={(d) => nudge([s.id!, ...followers(log.sets, s)], 'weight', d * (ex.step || 1))} /> : <span />}
                      <Stepper label={ex.unit === 's' ? 'durée' : 'reps'} onStep={(d) => nudge([s.id!], 'reps', d * (ex.unit === 's' ? 5 : 1))} />
                      <span className="col-span-2 self-center text-center text-xs leading-tight text-ink-2">{hasRir && <>objectif<br />{targetRir(week).label} en réserve</>}</span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button className="btn bg-bg" onClick={() => addSet(log.id!)}><Icon name="plus" size={18} /> Série</button>
            <button className="btn bg-bg" disabled={log.sets.length < 2} onClick={() => tryRemove(log.sets.at(-1))} aria-label="Supprimer la dernière série"><Icon name="minus" size={18} /> Série</button>
          </div>
          <div className="mt-1.5 grid grid-cols-4 gap-1.5">
            {log.status === 'remplacé'
              ? <Tool icon="back" label="Rétablir" onClick={() => undoReplace(log.id!)} />
              : stopped
                ? <Tool icon="back" label="Reprendre" onClick={() => resumeExercise(log.id!)} />
                : <Tool icon="skip" label="Passer" onClick={() => { void skipExercise(log.id!); if (live) onToggleOpen() }} />}
            <Tool icon="swap" label="Remplacer" disabled={log.status === 'remplacé'} onClick={() => setPanel('replace')} />
            <Tool icon="note" label={log.note ? 'Note ✓' : 'Note'} onClick={() => setPanel('note')} />
            <Tool icon="alert" label="Douleur" disabled={log.pain} onClick={() => { void reportPain(log.id!); setPanel('pain') }} />
          </div>
          {log.note && <p className="mt-2 px-1 text-sm whitespace-pre-wrap text-ink-2">{log.note}</p>}
        </div>
      )}

      {edit && editing && (
        <Sheet title={`${ex.name}, série ${log.sets.indexOf(editing) + 1}`} onClose={() => setEdit(null)}>
          <div className="mb-3 flex gap-1.5">
            {fields.map((f) => (
              <button key={f} className={`btn flex-1 px-2 ${f === edit.field ? 'bg-ink text-bg' : 'bg-bg'}`} aria-pressed={f === edit.field} onClick={() => openField(editing, f)}>
                {f === 'weight' ? 'Poids' : f === 'rir' ? 'Réserve' : ex.unit === 's' ? 'Durée' : 'Reps'}
              </button>
            ))}
          </div>
          {edit.field === 'weight' && start && (
            <button className="btn-soft mb-3 w-full justify-between text-sm" onClick={() => { void setValue(edit.ids, 'weight', start[0]); setEdit(null) }}>
              <span>Repère : {startText(ex)}</span><b>Essayer {start[0]} kg</b>
            </button>
          )}
          {edit.field === 'rir' ? (
            <>
              <p className="mb-2 text-center text-ink-2">Combien de reps aurais-tu encore pu faire ?</p>
              <div className="grid grid-cols-3 gap-2">
                {[0, 1, 2, 3, 4, 5].map((n) => (
                  <button key={n} aria-pressed={editing.rir === n} className={`btn digits min-h-18 text-3xl ${editing.rir === n ? 'bg-accent text-on-accent' : 'bg-bg'}`}
                    onClick={() => { void setValue([editing.id!], 'rir', n); setEdit(null) }}>{n === 5 ? '5+' : n}</button>
                ))}
              </div>
            </>
          ) : (
            <NumberPad key={`${edit.id}-${edit.field}`} value={editing[edit.field]}
              unit={edit.field === 'weight' ? 'kg' : ex.unit === 's' ? 's' : 'reps'}
              step={edit.field === 'weight' ? ex.step || 1 : ex.unit === 's' ? 5 : 1}
              decimal={edit.field === 'weight'} max={edit.field === 'weight' ? 999 : 600}
              onChange={(v) => { void setValue(edit.ids, edit.field, v) }} onDone={() => setEdit(null)} />
          )}
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="btn-line text-sm" disabled={log.sets.length < 2} onClick={() => { setEdit(null); tryRemove(editing) }}>Supprimer la série</button>
            {nextField && <button className="btn-soft" onClick={() => openField(editing, nextField)}>{nextField === 'reps' ? 'Reps' : 'Réserve'} <Icon name="next" size={18} /></button>}
          </div>
        </Sheet>
      )}

      {panel === 'sketch' && <SketchSheet ex={ex} week={week} onClose={() => setPanel(null)} />}

      {panel === 'note' && (
        <Sheet title={`Note : ${ex.name}`} onClose={() => setPanel(null)}>
          <NoteField value={log.note} label="Réglage du siège, sensations…" onSave={(v) => updateExerciseNote(log.id!, v)} autoFocus />
          <button className="btn-main mt-3" onClick={() => setPanel(null)}>OK</button>
        </Sheet>
      )}

      {(panel === 'replace' || panel === 'pain') && (
        <Sheet title={panel === 'pain' ? 'Exercice arrêté' : `Remplacer ${ex.name}`} onClose={() => setPanel(null)}>
          {panel === 'pain' && <p className="mb-3 text-ink-2">La douleur est enregistrée. Choisis un remplacement s'il ne réveille pas la gêne, sinon passe à la suite.</p>}
          <ReplaceList ex={ex} exercises={exercises} onPick={(id) => { setPanel(null); void replaceExercise(log.id!, id) }} />
          {panel === 'pain' && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-line text-sm" onClick={() => { void resumeExercise(log.id!); setPanel(null) }}>Annuler, erreur</button>
              <button className="btn-soft text-sm" onClick={() => setPanel(null)}>Sans remplacement</button>
            </div>
          )}
        </Sheet>
      )}

      {removing !== null && (
        <Confirm title="Supprimer cette série ?" text="Elle est déjà validée. Ses valeurs seront perdues." action="Supprimer la série"
          onConfirm={() => { void removeSet(removing); setRemoving(null) }} onClose={() => setRemoving(null)} />
      )}
    </section>
  )
}

function Stepper({ label, onStep }: { label: string; onStep: (dir: 1 | -1) => unknown }) {
  const c = 'flex min-h-12 items-center justify-center rounded-xl bg-surface active:bg-line'
  return (
    <span className="grid grid-cols-2 gap-1">
      <button className={c} aria-label={`Moins de ${label}`} onClick={() => onStep(-1)}><Icon name="minus" width={2.5} /></button>
      <button className={c} aria-label={`Plus de ${label}`} onClick={() => onStep(1)}><Icon name="plus" width={2.5} /></button>
    </span>
  )
}

function Tool({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl text-xs font-semibold text-ink-2 active:bg-bg" onClick={onClick} disabled={disabled}>
      <Icon name={icon} size={22} />{label}
    </button>
  )
}

function ReplaceList({ ex, exercises, onPick }: { ex: Exercise; exercises: Map<string, Exercise>; onPick: (id: string) => void }) {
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

export function suggestionText(weight: number | null, reps: number[], ex: Exercise): string {
  if (!ex.weighted) return `${reps.length} × ${reps[0]}${ex.unit === 's' ? ' s' : ''}`
  return weight === null ? (startText(ex) ? `env. ${startText(ex)}` : 'à choisir') : kg(weight)
}
