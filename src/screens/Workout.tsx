import { useEffect, useRef, useState } from 'react'
import { finishSession, deleteSession, loadSessions, shiftTimer, updateSession, updateSettings } from '../db/actions'
import { clock, duration } from '../domain/format'
import { performancesOf } from '../domain/progression'
import { remaining } from '../domain/timer'
import type { RestTimer, SessionLog } from '../domain/types'
import { CheckRow, Header, NoteField } from '../ui/bits'
import { useNow, useWakeLock } from '../ui/device'
import { ExerciseCard } from '../ui/ExerciseCard'
import { go, useExercises, useSession, useSettings } from '../ui/hooks'
import { Confirm } from '../ui/Sheet'

const isDone = (e: SessionLog['exercises'][number]) => e.status !== 'prévu' || e.sets.every((s) => s.done)

export function Workout({ id }: { id: number }) {
  const session = useSession(id)
  const exercises = useExercises()
  const settings = useSettings()
  const [past, setPast] = useState<SessionLog[]>([])
  const [open, setOpen] = useState<number | null | 'auto'>('auto')
  const [confirm, setConfirm] = useState<'finish' | 'drop' | null>(null)
  const now = useNow(10_000)
  useWakeLock(session?.status === 'en cours')

  useEffect(() => { void loadSessions().then((l) => setPast(l.filter((s) => s.id !== id))) }, [id])

  const current = session?.exercises.find((e) => !isDone(e))?.id
  const previous = useRef<number | undefined>(undefined)
  // Exercice terminé : on passe au suivant et on le ramène à l'écran.
  useEffect(() => {
    if (!session) return
    if (previous.current !== undefined && previous.current !== current) {
      setOpen('auto')
      requestAnimationFrame(() => document.getElementById(`se-${current}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' }))
    }
    previous.current = current
  }, [current, session])

  const gone = session === null || session?.status === 'terminée'
  useEffect(() => { if (gone && !confirm) go('/', true) }, [gone, confirm])

  if (!session || !exercises || !settings || gone) return null

  const sets = session.exercises.flatMap((e) => (e.status === 'prévu' ? e.sets : e.sets.filter((s) => s.done)))
  const done = sets.filter((s) => s.done).length
  const finish = async () => { await finishSession(id); go(`/fin/${id}`, true) }
  const drop = async () => { await deleteSession(id); go('/', true) }

  return (
    <div className={settings.timer ? 'pb-44' : 'pb-8'}>
      <div className="sticky top-0 z-10 -mx-2 bg-bg px-2 pt-[env(safe-area-inset-top)]">
        <Header onBack={() => go('/')} title={`Séance ${session.type}`}
          right={<span className="digits pr-2 text-right text-sm text-ink-2"><b className="text-base text-ink">{done}/{sets.length} séries</b><br />{duration(now - session.startedAt)}</span>} />
        <div className="h-1 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${sets.length ? (done / sets.length) * 100 : 0}%` }} /></div>
      </div>

      <div className="grid gap-2 pt-2">
        <CheckRow checked={session.warmupDone} onChange={(v) => updateSession(id, { warmupDone: v })} title="Échauffement" text="8 min vélo ou rameur, puis 1 à 2 séries légères par exercice" />
        {session.exercises.map((e) => {
          const ex = exercises.get(e.exerciseId)
          if (!ex) return null
          const isOpen = open === 'auto' ? e.id === current : e.id === open
          return (
            <div key={e.id} id={`se-${e.id}`} className="scroll-mt-[calc(env(safe-area-inset-top)+72px)]">
              <ExerciseCard log={e} exercise={ex} exercises={exercises} week={session.week} live
                last={performancesOf(ex.id, past).at(-1)} open={isOpen} onToggleOpen={() => setOpen(isOpen ? null : e.id!)} />
            </div>
          )
        })}
        <CheckRow checked={session.cardioDone} onChange={(v) => updateSession(id, { cardioDone: v })} title="Cardio final" text="15 min de marche inclinée ou vélo, en pouvant encore parler" />
        <NoteField value={session.note} label="Note de séance" onSave={(v) => updateSession(id, { note: v })} />
        <button className="btn-main" onClick={() => (done === sets.length && done > 0 ? finish() : setConfirm('finish'))}>Terminer la séance</button>
        <button className="btn text-ink-2" onClick={() => setConfirm('drop')}>Abandonner la séance</button>
      </div>

      {settings.timer && <TimerBar timer={settings.timer} />}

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

function TimerBar({ timer }: { timer: RestTimer }) {
  const left = remaining(timer.endsAt, useNow(200))
  const over = left <= 0
  const b = 'btn min-h-14 px-0 text-lg'
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg px-2 pb-[max(8px,env(safe-area-inset-bottom))]" role="timer" aria-label="Repos">
      <div className={`rounded-3xl p-3 shadow-[0_8px_32px_rgb(8_11_20/0.28)] ${over ? 'bg-accent text-on-accent' : 'bg-ink text-bg'}`}>
        <div className="mb-2 flex items-center gap-3 px-1">
          <span className="wide digits text-4xl" data-testid="timer">{over ? `+${clock(left)}` : clock(left)}</span>
          <span className="min-w-0 flex-1 text-sm leading-tight"><b>{over ? 'Repos terminé' : 'Ensuite'}</b><br />{timer.label}</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button className={`${b} bg-[color-mix(in_srgb,currentColor_16%,transparent)]`} onClick={() => shiftTimer(-15)}>−15 s</button>
          <button className={`${b} bg-[color-mix(in_srgb,currentColor_16%,transparent)]`} onClick={() => shiftTimer(15)}>+15 s</button>
          <button className={`${b} ${over ? 'bg-on-accent text-accent' : 'bg-bg text-ink'}`} onClick={() => updateSettings({ timer: null })}>{over ? 'Fermer' : 'Passer'}</button>
        </div>
      </div>
    </div>
  )
}
