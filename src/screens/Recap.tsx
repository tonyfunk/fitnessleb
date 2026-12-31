import { planSession, upcoming } from '../db/actions'
import { duration, num } from '../domain/format'
import { suggestionText } from '../domain/guide'
import { SESSIONS_PER_WEEK, TOTAL_SESSIONS } from '../domain/program'
import { recordsOf, volumeOf } from '../domain/stats'
import { Up } from '../ui/bits'
import { useStatusBar } from '../ui/device'
import { go, useExercises, useSessions } from '../ui/hooks'
import { Disc } from '../ui/Logo'
import { Thumb } from '../ui/Sketch'

export function Recap({ id }: { id: number }) {
  const sessions = useSessions()
  const exercises = useExercises()
  const session = sessions?.find((s) => s.id === id)
  useStatusBar('--brand')
  if (!sessions || !exercises || !session) return null

  // Un seul par exercice : la charge d'abord, sinon le 1RM estimé.
  const records = recordsOf(session, sessions, exercises).filter((r, i, all) => all.findIndex((x) => x.exerciseId === r.exerciseId) === i)
  const upTo = sessions.filter((s) => s.startedAt <= session.startedAt)
  // La même séance, deux numéros plus loin ; après une express, celle que le programme propose ensuite.
  const nextType = session.type === 'C' ? upcoming(upTo, session.cycle).type : session.type
  const later = session.number + (session.type === 'C' ? 1 : 2)
  // Après la 36e, début du cycle suivant.
  const n = later > TOTAL_SESSIONS ? later - TOTAL_SESSIONS : later
  const plan = planSession(n, nextType, upTo, exercises, (session.endedAt ?? session.startedAt) + 1)
  const sets = session.exercises.flatMap((e) => e.sets).filter((s) => s.done).length

  const min = Math.round(((session.endedAt ?? session.startedAt) - session.startedAt) / 60_000)
  const figures: [string, string][] = [
    min < 60 ? [String(min), min > 1 ? 'minutes' : 'minute'] : [duration(min * 60_000), 'de séance'],
    [String(sets), sets > 1 ? 'séries' : 'série'],
    [num(volumeOf(session, exercises), 0), 'kg soulevés'],
  ]

  return (
    <div className="pb-[calc(112px+env(safe-area-inset-bottom))]">
      <div className="hero">
        <Disc size={480} done={Math.floor(session.number / SESSIONS_PER_WEEK)} fill="var(--brand-3)" rest="var(--brand-2)" className="absolute -top-6 -right-64" />
        <div className="relative pb-6">
          <h1 className="wide pt-10 pb-14 text-[clamp(34px,11.5vw,46px)] leading-[0.95]">Séance {session.type} <span className="block">terminée</span></h1>
          <dl className="flex justify-between gap-3">
            {figures.map(([v, l]) => <div key={l} className="flex flex-col-reverse"><dt className="text-sm font-semibold">{l}</dt><dd className="wide text-[28px] leading-tight whitespace-nowrap">{v}</dd></div>)}
          </dl>
        </div>
      </div>
      <div className="px-3">
        {records.length > 0 && (
          <section className="mt-5">
            <h2 className="font-bold">{records.length} {records.length > 1 ? 'records' : 'record'}</h2>
            <ul className="divide-y divide-line">
              {records.map((r) => {
                const f = (v: number) => (r.kind === 'durée' ? `${num(v)} s` : r.kind === 'reps' ? `${num(v)} reps` : `${num(v, r.kind === 'charge' ? 2 : 1)} kg`)
                return (
                  <li key={r.exerciseId} className="flex min-h-16 items-center gap-3 py-2">
                    <span className="plate size-12"><Thumb id={r.exerciseId} className="size-[84%]" /></span>
                    <span className="min-w-0 flex-1 font-semibold">{exercises.get(r.exerciseId)?.name}<span className="block text-sm font-normal text-ink-2">{r.kind}, avant : {f(r.previous)}</span></span>
                    <Up><span className="wide text-lg">{f(r.value)}</span></Up>
                  </li>
                )
              })}
            </ul>
          </section>
        )}
        <section className="mt-5">
          <h2 className="font-bold">Prochaine séance {nextType}</h2>
          <ul className="divide-y divide-line">
            {plan.map(({ exercise: ex, suggestion: s }) => {
              const text = <span className="wide text-lg">{suggestionText(s.weight, s.reps, ex)}</span>
              return (
                <li key={ex.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span className="min-w-0 font-semibold">{ex.name}<span className="block text-sm font-normal text-ink-2">{s.reason}</span></span>
                  {s.kind === 'hausse' ? <Up>{text}</Up> : s.weight === null && ex.weighted ? <span className="shrink-0 text-ink-2">{suggestionText(s.weight, s.reps, ex)}</span> : <span className="shrink-0">{text}</span>}
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      <div className="fixed inset-x-0 bottom-0 z-10 mx-auto max-w-lg bg-bg px-3 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]">
        <button className="btn-main wide min-h-18 text-xl" onClick={() => go('/', true)}>Terminé</button>
      </div>
    </div>
  )
}
