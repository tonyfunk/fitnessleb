import { useState } from 'react'
import { newCycle, planSession, startSession, upcoming, updateSettings } from '../db/actions'
import { duration, shortDate } from '../domain/format'
import { phaseLabel, SESSIONS_PER_WEEK, targetRir, TOTAL_SESSIONS, TOTAL_WEEKS } from '../domain/program'
import { Header } from '../ui/bits'
import { askPersistence, unlockAudio, useNow } from '../ui/device'
import { suggestionText } from '../ui/ExerciseCard'
import { go, useExercises, useSessions, useSettings } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { SketchSheet, Thumb } from '../ui/Sketch'

export function Today() {
  const sessions = useSessions()
  const exercises = useExercises()
  const settings = useSettings()
  const now = useNow(30_000)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<string | null>(null)
  if (!sessions || !exercises?.size || !settings) return null

  const running = sessions.find((s) => s.status === 'en cours')
  const next = upcoming(sessions, settings.cycle)
  const finishedCount = sessions.filter((s) => s.status === 'terminée').length
  const gear = <button className="btn w-12 px-0 text-ink-2" aria-label="Réglages" onClick={() => go('/reglages')}><Icon name="settings" /></button>

  const start = async () => {
    setBusy(true)
    unlockAudio()
    void askPersistence()
    try { go(`/seance/${await startSession()}`) } finally { setBusy(false) }
  }

  if (next.finished && !running) {
    return (
      <>
        <Header title="Aujourd'hui" right={gear} />
        <Progress done={TOTAL_SESSIONS} />
        <div className="card mt-2">
          <h2 className="wide text-3xl">Programme terminé</h2>
          <p className="mt-2 mb-5 text-ink-2">36 séances faites. Un nouveau cycle repart en semaine 1 avec 2 séries par exercice ; ton historique et tes charges sont conservés.</p>
          <button className="btn-main" onClick={() => newCycle()}>Lancer un nouveau cycle</button>
        </div>
      </>
    )
  }

  const type = running?.type ?? next.type
  const week = running?.week ?? next.week
  const number = running?.number ?? next.number
  const doneSets = running?.exercises.flatMap((e) => e.sets).filter((s) => s.done).length ?? 0

  return (
    <>
      <Header title="Aujourd'hui" right={gear} />
      <Progress done={number - 1} />
      {finishedCount - settings.backupReminderFrom >= 6 && !running && (
        <div className="card mt-2 flex items-center gap-2 py-2 text-sm">
          <span className="flex-1">Tes données ne sont que sur ce téléphone. Pense à les exporter.</span>
          <button className="btn-soft px-3" onClick={() => go('/reglages')}>Exporter</button>
          <button className="btn w-12 px-0 text-ink-2" aria-label="Plus tard" onClick={() => updateSettings({ backupReminderFrom: finishedCount })}><Icon name="close" size={20} /></button>
        </div>
      )}
      <div className="card mt-2">
        <div className="flex items-end justify-between">
          <h2 className="wide text-5xl leading-none">Séance {type}</h2>
          <span className="digits text-ink-2">n° {number}</span>
        </div>
        {running
          ? <p className="mt-2 text-ink-2">Commencée {now - running.startedAt < 43_200_000 ? `il y a ${duration(now - running.startedAt)}` : `le ${shortDate(running.startedAt)}`}, {doneSets} {doneSets > 1 ? 'séries validées' : 'série validée'}.</p>
          : <p className="mt-2 text-ink-2">{phaseLabel(week)}, {targetRir(week).label} reps en réserve</p>}
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {running
            ? running.exercises.filter((e) => e.status !== 'remplacé').map((e) => (
              <li key={e.id} className="flex justify-between gap-3 py-2.5"><span>{exercises.get(e.exerciseId)?.name}</span><span className="digits font-semibold">{e.sets.filter((s) => s.done).length}/{e.sets.length}</span></li>
            ))
            : planSession(number, sessions, exercises, now).map(({ exercise: ex, sets, suggestion: s }) => (
              <li key={ex.id}>
                <button className="flex min-h-14 w-full items-center gap-3 py-1 text-left" onClick={() => setShown(ex.id)}>
                <Thumb id={ex.id} className="size-12" />
                <span className="min-w-0 flex-1">{ex.name}{ex.weighted && <span className="digits text-ink-2">{`\u00a0×\u00a0${sets}`}</span>}</span>
                <span className={`digits flex shrink-0 items-center gap-1 font-semibold ${s.kind === 'hausse' ? 'text-accent' : s.weight === null && ex.weighted ? 'font-normal text-ink-2' : ''}`}>
                  {s.kind === 'hausse' && <Icon name="up" size={16} width={3} />}{suggestionText(s.weight, s.reps, ex)}
                </span>
                </button>
              </li>
            ))}
        </ul>
      </div>
      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] pt-3">
        {running
          ? <button className="btn-main min-h-18 text-xl shadow-lg" onClick={() => { unlockAudio(); go(`/seance/${running.id}`) }}>Reprendre la séance</button>
          : <button className="btn-main min-h-18 text-xl shadow-lg" onClick={start} disabled={busy}>Démarrer</button>}
      </div>
      {shown && <SketchSheet ex={exercises.get(shown)!} week={week} onClose={() => setShown(null)} />}
    </>
  )
}

/** Les 36 séances du programme, groupées par semaine. */
function Progress({ done }: { done: number }) {
  const week = Math.min(TOTAL_WEEKS, Math.floor(done / SESSIONS_PER_WEEK) + 1)
  return (
    <div className="px-1">
      <p className="mb-2"><b>Semaine {week}</b><span className="text-ink-2">/{TOTAL_WEEKS}</span></p>
      <div className="grid grid-cols-12 gap-1.5" role="img" aria-label={`${done} séances faites sur ${TOTAL_SESSIONS}`}>
        {Array.from({ length: TOTAL_WEEKS }, (_, w) => (
          <span key={w} className="grid grid-cols-3 gap-0.5">
            {[0, 1, 2].map((i) => {
              const n = w * 3 + i
              return <span key={i} className={`h-3 rounded-[2px] ${n < done ? 'bg-accent' : n === done ? 'bg-ink' : 'bg-line'}`} />
            })}
          </span>
        ))}
      </div>
    </div>
  )
}
