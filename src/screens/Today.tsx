import { useState, type ReactNode } from 'react'
import { newCycle, planSession, startSession, upcoming, updateSettings } from '../db/actions'
import { duration, range, shortDate } from '../domain/format'
import { suggestionText } from '../domain/guide'
import { phaseLabel, SESSIONS_PER_WEEK, targetRir, TOTAL_WEEKS } from '../domain/program'
import { Up } from '../ui/bits'
import { askPersistence, unlockAudio, useNow, useStatusBar } from '../ui/device'
import { go, useExercises, useSessions, useSettings } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { Disc, Wordmark } from '../ui/Logo'
import { SketchSheet, Thumb } from '../ui/Sketch'

export function Today() {
  const sessions = useSessions()
  const exercises = useExercises()
  const settings = useSettings()
  const now = useNow(30_000)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<string | null>(null)
  useStatusBar('--brand')
  if (!sessions || !exercises?.size || !settings) return null

  const running = sessions.find((s) => s.status === 'en cours')
  const next = upcoming(sessions, settings.cycle)
  const finishedCount = sessions.filter((s) => s.status === 'terminée').length
  const start = async () => {
    setBusy(true)
    unlockAudio()
    void askPersistence()
    try { go(`/seance/${await startSession()}`) } finally { setBusy(false) }
  }

  if (next.finished && !running) {
    return (
      <>
        <Hero done={TOTAL_WEEKS} title={<>Programme terminé</>}><p className="mt-3 pb-8 font-semibold">36 séances faites sur 36</p></Hero>
        <div className="card mt-3">
          <p className="mb-5 text-ink-2">Un nouveau cycle repart en semaine 1 avec 2 séries par exercice ; ton historique et tes charges sont conservés.</p>
          <button className="btn-main" onClick={() => newCycle()}>Lancer un nouveau cycle</button>
        </div>
      </>
    )
  }

  const type = running?.type ?? next.type
  const week = running?.week ?? next.week
  const number = running?.number ?? next.number
  const doneSets = running?.exercises.flatMap((e) => e.sets).filter((s) => s.done).length ?? 0
  const plan = running ? [] : planSession(number, sessions, exercises, now)
  const cover = running
    ? (running.exercises.find((e) => e.status === 'prévu' && e.sets.some((s) => !s.done)) ?? running.exercises[0])?.exerciseId
    : plan[0].exercise.id

  return (
    <>
      <Hero done={Math.floor((number - 1) / SESSIONS_PER_WEEK)} title={<>Séance <span className="block">{type}</span></>} cover={cover}>
        <p className="mt-3 max-w-[46%] pb-14 leading-snug font-semibold">
          Semaine {week} sur {TOTAL_WEEKS}
          <span className="block text-sm">{running
            ? <>Commencée {now - running.startedAt < 43_200_000 ? `il y a ${duration(now - running.startedAt)}` : `le ${shortDate(running.startedAt)}`}, {doneSets} {doneSets > 1 ? 'séries validées' : 'série validée'}</>
            : <>{phaseLabel(week)}, {targetRir(week).label} reps en réserve</>}</span>
        </p>
      </Hero>
      {finishedCount - settings.backupReminderFrom >= 6 && !running && (
        <div className="card mt-2 flex items-center gap-2 py-2 text-sm">
          <span className="flex-1">Tes données ne sont que sur ce téléphone. Pense à les exporter.</span>
          <button className="btn-soft px-3" onClick={() => go('/reglages')}>Exporter</button>
          <button className="btn w-12 px-0 text-ink-2" aria-label="Plus tard" onClick={() => updateSettings({ backupReminderFrom: finishedCount })}><Icon name="close" size={20} /></button>
        </div>
      )}
      <ul className="mt-1 divide-y divide-line px-3">
        {running
          ? running.exercises.filter((e) => e.status !== 'remplacé').map((e) => (
            <li key={e.id} className="flex min-h-13 items-center justify-between gap-3"><span className="font-semibold">{exercises.get(e.exerciseId)?.name}</span><span className="wide">{e.sets.filter((s) => s.done).length}/{e.sets.length}</span></li>
          ))
          : plan.map(({ exercise: ex, sets, suggestion: s }) => {
            const text = suggestionText(s.weight, s.reps, ex)
            return (
              <li key={ex.id}>
                <button className="flex min-h-14 w-full items-center gap-2 py-1 text-left" onClick={() => setShown(ex.id)}>
                  <span className="min-w-0 flex-1"><span className="block leading-tight font-semibold">{ex.name}</span>{ex.weighted && <span className="digits block text-sm text-ink-2">{sets} × {range(ex)}</span>}</span>
                  {s.kind === 'hausse' ? <Up><span className="wide text-lg">{text}</span></Up>
                    : s.weight === null && ex.weighted ? <span className="digits shrink-0 text-ink-2">{text}</span>
                      : <span className="wide shrink-0 text-lg">{text}</span>}
                </button>
              </li>
            )
          })}
      </ul>
      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] px-1 pt-3">
        {running
          ? <button className="btn-main wide min-h-18 text-xl" onClick={() => { unlockAudio(); go(`/seance/${running.id}`) }}>Reprendre la séance</button>
          : <button className="btn-main wide min-h-18 text-xl" onClick={start} disabled={busy}>Démarrer</button>}
      </div>
      {shown && <SketchSheet ex={exercises.get(shown)!} week={week} onClose={() => setShown(null)} />}
    </>
  )
}

/** Bandeau : le disque de fond se remplit d'une part par semaine finie. */
function Hero({ done, title, cover, children }: { done: number; title: ReactNode; cover?: string; children: ReactNode }) {
  return (
    <div className="hero">
      <Disc size={480} done={done} fill="var(--brand-3)" rest="var(--brand-2)" className="absolute top-2 -right-52" />
      <div className="relative">
        <div className="flex min-h-14 items-center justify-between pt-1">
          <Wordmark />
          <button className="btn -mr-3 w-12 rounded-full bg-brand px-0" aria-label="Réglages" onClick={() => go('/reglages')}><Icon name="settings" /></button>
        </div>
        <h1 className="wide mt-2 text-[clamp(40px,14.5vw,60px)] leading-[0.92]">{title}</h1>
        {children}
      </div>
      {cover && <span className="plate absolute right-4 bottom-4 size-[clamp(120px,41vw,164px)]"><Thumb id={cover} className="size-[82%]" /></span>}
    </div>
  )
}
