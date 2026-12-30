import { planSession } from '../db/actions'
import { duration, kg, num } from '../domain/format'
import { TOTAL_SESSIONS } from '../domain/program'
import { recordsOf, volumeOf } from '../domain/stats'
import { Header, Stat } from '../ui/bits'
import { suggestionText } from '../ui/ExerciseCard'
import { go, useExercises, useSessions } from '../ui/hooks'
import { Icon } from '../ui/icons'

export function Recap({ id }: { id: number }) {
  const sessions = useSessions()
  const exercises = useExercises()
  const session = sessions?.find((s) => s.id === id)
  if (!sessions || !exercises || !session) return null

  const records = recordsOf(session, sessions, exercises)
  const upTo = sessions.filter((s) => s.startedAt <= session.startedAt)
  // Même séance (A ou B) deux numéros plus loin ; après la 36e, début du cycle suivant.
  const n = session.number + 2 > TOTAL_SESSIONS ? session.number + 2 - TOTAL_SESSIONS : session.number + 2
  const plan = planSession(n, upTo, exercises, (session.endedAt ?? session.startedAt) + 1)
  const sets = session.exercises.flatMap((e) => e.sets).filter((s) => s.done).length

  return (
    <div className="pt-[env(safe-area-inset-top)] pb-8">
      <Header title={`Séance ${session.type} terminée`} />
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Durée" value={duration((session.endedAt ?? session.startedAt) - session.startedAt)} />
        <Stat label="Séries validées" value={String(sets)} />
        <div className="col-span-2"><Stat label="Volume total" value={num(volumeOf(session, exercises), 0)} unit="kg" /></div>
      </div>
      {records.length > 0 && (
        <section className="card mt-2">
          <h2 className="font-bold">Records battus</h2>
          <ul className="divide-y divide-line">
            {records.map((r) => {
              const f = (v: number) => (r.kind === 'durée' ? `${num(v)} s` : r.kind === 'reps' ? `${num(v)} reps` : `${num(v, r.kind === 'charge' ? 2 : 1)} kg`)
              return (
                <li key={r.exerciseId + r.kind} className="flex items-center justify-between gap-3 py-2.5">
                  <span>{exercises.get(r.exerciseId)?.name}<span className="block text-sm text-ink-2">{r.kind}, avant : {f(r.previous)}</span></span>
                  <b className="digits flex shrink-0 items-center gap-1 text-lg text-accent"><Icon name="up" size={18} width={3} />{f(r.value)}</b>
                </li>
              )
            })}
          </ul>
        </section>
      )}
      <section className="card mt-2">
        <h2 className="font-bold">Prochaine séance {session.type}</h2>
        <ul className="divide-y divide-line">
          {plan.map(({ exercise: ex, suggestion: s }) => (
            <li key={ex.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="min-w-0">{ex.name}<span className="block text-sm text-ink-2">{s.reason}</span></span>
              <b className={`digits shrink-0 ${s.kind === 'hausse' ? 'text-accent' : ''}`}>{ex.weighted && s.weight !== null ? kg(s.weight) : suggestionText(s.weight, s.reps, ex)}</b>
            </li>
          ))}
        </ul>
      </section>
      <button className="btn-main mt-3" onClick={() => go('/', true)}>Terminé</button>
    </div>
  )
}
