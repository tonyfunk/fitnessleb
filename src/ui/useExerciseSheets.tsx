import { useState } from 'react'
import {
  addSet, followers, removeSet, replaceExercise, reportPain, resumeExercise, setValue, skipExercise, toggleSet, updateExerciseNote,
} from '../db/actions'
import { startOf, startText } from '../domain/guide'
import type { Exercise, ExerciseLog, WorkoutSet } from '../domain/types'
import { NoteField } from './bits'
import { Icon } from './icons'
import { NumberPad } from './NumberPad'
import { ReplaceList } from './ReplaceList'
import { RirChips } from './RirChips'
import { Confirm, Sheet } from './Sheet'
import { SketchSheet } from './Sketch'

export type Field = 'weight' | 'reps' | 'rir'

interface Options {
  log: ExerciseLog
  ex: Exercise
  exercises: Map<string, Exercise>
  week: number
  live: boolean
  /** Avant d'enregistrer une douleur : l'écran doit rester sur cet exercice pendant le choix */
  onPain?: () => void
  /** L'exercice est réglé (passé, arrêté ou remplacé) */
  onLeave?: (replacementId?: number) => void
}

/** Actions et feuilles modales d'un exercice, communes à la séance en cours et à l'historique. */
export function useExerciseSheets({ log, ex, exercises, week, live, onPain, onLeave }: Options) {
  const [edit, setEdit] = useState<{ id: number; field: Field; ids: number[] } | null>(null)
  const [panel, setPanel] = useState<'replace' | 'note' | 'pain' | 'sketch' | 'more' | null>(null)
  const [removing, setRemoving] = useState<number | null>(null)

  const start = live ? startOf(log, ex) : undefined
  const fields: Field[] = [...(ex.weighted ? ['weight' as const] : []), 'reps', ...(ex.unit !== 's' ? ['rir' as const] : [])]
  const close = () => setPanel(null)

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

  const pain = () => { onPain?.(); void reportPain(log.id!); setPanel('pain') }
  const skip = () => { close(); void skipExercise(log.id!); onLeave?.() }
  const replace = async (id: string) => { close(); onLeave?.(await replaceExercise(log.id!, id)) }

  const editing = edit && log.sets.find((s) => s.id === edit.id)
  const nextField = edit ? fields[fields.indexOf(edit.field) + 1] : undefined

  const sheets = (
    <>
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
              <p className="mb-2 text-ink-2">Combien de reps aurais-tu encore pu faire ?</p>
              <RirChips value={editing.rir} onPick={(n) => { void setValue([editing.id!], 'rir', n); setEdit(null) }} />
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

      {panel === 'sketch' && <SketchSheet ex={ex} week={week} onClose={close} />}

      {panel === 'more' && (
        <Sheet title={ex.name} onClose={close}>
          <div className="grid gap-2">
            <button className="btn-line min-h-14 justify-start" onClick={() => { close(); void addSet(log.id!) }}><Icon name="plus" /> Ajouter une série</button>
            <button className="btn-line min-h-14 justify-start" disabled={log.sets.length < 2} onClick={() => { close(); tryRemove(log.sets.at(-1)) }}><Icon name="minus" /> Supprimer la dernière série</button>
            <button className="btn-line min-h-14 justify-start" onClick={() => setPanel('note')}><Icon name="note" /> {log.note ? 'Modifier la note' : 'Ajouter une note'}</button>
            {log.status === 'prévu' && <button className="btn-line min-h-14 justify-start" onClick={skip}><Icon name="skip" /> Passer cet exercice</button>}
          </div>
        </Sheet>
      )}

      {panel === 'note' && (
        <Sheet title={`Note : ${ex.name}`} onClose={close}>
          <NoteField value={log.note} label="Réglage du siège, sensations…" onSave={(v) => updateExerciseNote(log.id!, v)} autoFocus />
          <button className="btn-main mt-3" onClick={close}>OK</button>
        </Sheet>
      )}

      {(panel === 'replace' || panel === 'pain') && (
        <Sheet title={panel === 'pain' ? 'Exercice arrêté' : `Remplacer ${ex.name}`} onClose={close}>
          {panel === 'pain' && <p className="mb-3 text-ink-2">La douleur est enregistrée. Choisis un remplacement s'il ne réveille pas la gêne, sinon passe à la suite.</p>}
          <ReplaceList ex={ex} exercises={exercises} onPick={replace} />
          {panel === 'pain' && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="btn-line text-sm" onClick={() => { void resumeExercise(log.id!); close() }}>Annuler, erreur</button>
              <button className="btn-soft text-sm" onClick={() => { close(); onLeave?.() }}>Sans remplacement</button>
            </div>
          )}
        </Sheet>
      )}

      {removing !== null && (
        <Confirm title="Supprimer cette série ?" text="Elle est déjà validée. Ses valeurs seront perdues." action="Supprimer la série"
          onConfirm={() => { void removeSet(removing); setRemoving(null) }} onClose={() => setRemoving(null)} />
      )}
    </>
  )

  return { openField, check, tryRemove, pain, skip, setPanel, start, sheets }
}
