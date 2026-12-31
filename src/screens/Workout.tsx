import { useEffect, useRef, useState, type ReactNode } from 'react'
import { finishSession, deleteSession, loadSessions, setValue, updateSession } from '../db/actions'
import { duration, range } from '../domain/format'
import { performancesOf } from '../domain/progression'
import type { SessionLog } from '../domain/types'
import { CheckRow, Header, NoteField } from '../ui/bits'
import { useNow, useStatusBar, useWakeLock } from '../ui/device'
import { statusText } from '../ui/ExerciseCard'
import { go, useExercises, useSession, useSettings } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { LiveExercise } from '../ui/LiveExercise'
import { RestMini, RestScreen } from '../ui/Rest'
import { RirChips } from '../ui/RirChips'
import { Confirm } from '../ui/Sheet'
import { Thumb } from '../ui/Sketch'

const isDone = (e: SessionLog['exercises'][number]) => e.status !== 'prévu' || e.sets.every((s) => s.done)

export function Workout({ id }: { id: number }) {
  const session = useSession(id)
  const exercises = useExercises()
  const settings = useSettings()
  const [past, setPast] = useState<SessionLog[]>([])
  // 'auto' : premier exercice à faire ; 'list' : toute la séance ; sinon un exercice choisi
  const [view, setView] = useState<number | 'auto' | 'list'>('auto')
  const [minimized, setMinimized] = useState<number | null>(null)
  const [confirm, setConfirm] = useState<'finish' | 'drop' | null>(null)
  const now = useNow(10_000)
  useWakeLock(session?.status === 'en cours')
  useStatusBar('--surface')

  useEffect(() => { void loadSessions().then((l) => setPast(l.filter((s) => s.id !== id))) }, [id])

  const current = session?.exercises.find((e) => !isDone(e))
  const shown = view === 'list' ? undefined : view === 'auto' ? current : session?.exercises.find((e) => e.id === view) ?? current

  // Dernière série validée sur un exercice choisi à la main : on reprend le fil.
  const previous = useRef<{ id?: number; done: boolean }>({ done: false })
  useEffect(() => {
    const done = !!shown && shown.status === 'prévu' && isDone(shown)
    if (typeof view === 'number' && done && previous.current.id === shown.id && !previous.current.done) setView('auto')
    previous.current = { id: shown?.id, done }
  }, [shown, view])

  const resting = !!settings?.timer && minimized !== settings.timer.setId
  useEffect(() => { window.scrollTo(0, 0) }, [shown?.id, resting])

  const gone = session === null || session?.status === 'terminée'
  useEffect(() => { if (gone && !confirm) go('/', true) }, [gone, confirm])

  if (!session || !exercises || !settings || gone) return null

  const { timer } = settings
  const planned = session.exercises.filter((e) => e.status !== 'remplacé')
  const sets = session.exercises.flatMap((e) => (e.status === 'prévu' ? e.sets : e.sets.filter((s) => s.done)))
  const done = sets.filter((s) => s.done).length
  const finish = async () => { await finishSession(id); go(`/fin/${id}`, true) }
  const drop = async () => { await deleteSession(id); go('/', true) }
  const elapsed = duration(now - session.startedAt)

  const dock = (action: ReactNode) => (
    <div className="fixed inset-x-0 bottom-0 z-10">
      <div className="mx-auto max-w-lg bg-surface px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        {timer && <RestMini timer={timer} onExpand={() => setMinimized(null)} />}
        {action}
      </div>
    </div>
  )

  if (timer && resting) return <RestScreen timer={timer} session={session} exercises={exercises} onMinimize={() => setMinimized(timer.setId)} />

  const shell = `-mx-2 min-h-dvh bg-surface px-4 pt-[env(safe-area-inset-top)] ${timer ? 'pb-52' : 'pb-36'}`
  const ex = shown && exercises.get(shown.exerciseId)

  if (shown && ex) {
    const at = planned.findIndex((e) => e.id === shown.id)
    return (
      <div className={shell}>
        <div className="flex min-h-14 items-center justify-between">
          <button className="btn -ml-3 gap-2 px-3" onClick={() => setView('list')} aria-label="Toute la séance">
            <Icon name="list" /><span className="digits font-normal text-ink-2">{at >= 0 ? <><b className="text-ink">{at + 1}</b> sur {planned.length}</> : 'Séance'}</span>
          </button>
          <span className="digits text-ink-2">{elapsed}</span>
        </div>
        <div className="mb-3 flex gap-1.5" role="img" aria-label={`${done} séries validées sur ${sets.length}`}>
          {planned.map((e) => (
            <span key={e.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
              <span className="block h-full rounded-full bg-accent transition-[width]" style={{ width: `${e.status !== 'prévu' ? 100 : (e.sets.filter((s) => s.done).length / e.sets.length) * 100}%` }} />
            </span>
          ))}
        </div>
        {done === 0 && !session.warmupDone && (
          <button role="checkbox" aria-checked={false} onClick={() => updateSession(id, { warmupDone: true })} className="mb-3 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line px-3 text-left text-sm">
            <span className="flex-1"><b>Échauffement</b><span className="block text-ink-2">8 min vélo ou rameur, puis 1 à 2 séries légères</span></span>
            <span className="size-7 rounded-lg border-2 border-ink-2" />
          </button>
        )}
        <LiveExercise key={shown.id} log={shown} exercise={ex} exercises={exercises} week={session.week} last={performancesOf(ex.id, past).at(-1)}
          onPain={() => setView(shown.id!)} onLeave={(next) => setView(next ?? 'auto')} dock={dock} />
      </div>
    )
  }

  // La toute dernière série n'est suivie d'aucun repos : on demande sa réserve ici.
  const lastSet = current ? undefined : session.exercises.flatMap((e) => e.sets).filter((s) => s.done && s.rir !== null).sort((a, b) => b.doneAt! - a.doneAt!)[0]
  const lastEx = lastSet && exercises.get(session.exercises.find((e) => e.id === lastSet.sessionExerciseId)!.exerciseId)
  const end = () => (done === sets.length && done > 0 ? finish() : setConfirm('finish'))

  return (
    <div className={shell}>
      <Header onBack={() => go('/')} title={`Séance ${session.type}`}
        right={<span className="digits text-right text-sm text-ink-2"><b className="text-base text-ink">{done}/{sets.length} séries</b><br />{elapsed}</span>} />
      {lastSet && lastEx && (
        <div className="mt-2 rounded-3xl bg-soft p-3">
          <p className="mb-2 font-bold">{lastEx.name}, série {lastSet.index + 1} : combien de reps en réserve ?</p>
          <RirChips value={lastSet.rir} onPick={(n) => setValue([lastSet.id!], 'rir', n)} />
        </div>
      )}
      <div className="divide-y divide-line">
        <CheckRow plain checked={session.warmupDone} onChange={(v) => updateSession(id, { warmupDone: v })} title="Échauffement" text="8 min vélo ou rameur, puis 1 à 2 séries légères par exercice" />
        {session.exercises.map((e) => {
          const x = exercises.get(e.exerciseId)
          const status = statusText(e)
          return x && (
            <button key={e.id} data-testid={`ex-${x.id}`} className="flex min-h-18 w-full items-center gap-3 py-2 text-left" onClick={() => setView(e.id!)}>
              <Thumb id={x.id} className="size-12" />
              <span className="min-w-0 flex-1"><span className={`block font-semibold ${status ? 'text-ink-2' : ''}`}>{x.name}</span><span className="block text-sm text-ink-2">{status ?? `${e.sets.length} × ${range(x)}`}</span></span>
              {!status && isDone(e) ? <span className="flex size-9 items-center justify-center rounded-xl bg-accent text-on-accent"><Icon name="check" size={20} width={3.4} /></span>
                : <span className={`wide ${e.id === current?.id ? 'rounded-lg bg-brand px-2 text-on-brand' : 'text-ink-2'}`}>{e.sets.filter((s) => s.done).length}/{e.sets.length}</span>}
            </button>
          )
        })}
        <CheckRow plain checked={session.cardioDone} onChange={(v) => updateSession(id, { cardioDone: v })} title="Cardio final" text={`${session.type === 'C' ? 'Facultatif en express : ' : ''}15 min de marche inclinée ou vélo, en pouvant encore parler`} />
      </div>
      <div className="mt-3 grid gap-2">
        <NoteField value={session.note} label="Note de séance" onSave={(v) => updateSession(id, { note: v })} />
        {current && <button className="btn-line min-h-14" onClick={end}>Terminer la séance</button>}
        <button className="btn text-ink-2" onClick={() => setConfirm('drop')}>Abandonner la séance</button>
      </div>
      {dock(current
        ? <button className="btn-main wide min-h-18 text-xl" onClick={() => setView('auto')}>Continuer</button>
        : <button className="btn-main wide min-h-18 text-xl" onClick={end}>Terminer la séance</button>)}

      {confirm === 'finish' && done > 0 && (
        <Confirm title="Terminer maintenant ?" text={`${sets.length - done} ${sets.length - done > 1 ? 'séries ne sont pas validées' : "série n'est pas validée"}. La séance compte quand même et le programme avance.`}
          action="Terminer la séance" cancel="Continuer" onConfirm={() => { setConfirm(null); void finish() }} onClose={() => setConfirm(null)} />
      )}
      {confirm && (confirm === 'drop' || done === 0) && (
        <Confirm title="Abandonner la séance ?" text={`${done ? `Les ${done} séries validées seront effacées. ` : "Aucune série n'est validée. "}Le programme n'avance pas : tu retrouveras cette séance la prochaine fois.`}
          action="Abandonner et effacer" cancel="Continuer la séance" onConfirm={() => { setConfirm(null); void drop() }} onClose={() => setConfirm(null)} />
      )}
    </div>
  )
}
