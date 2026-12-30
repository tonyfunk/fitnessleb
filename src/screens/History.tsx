import { useState } from 'react'
import { deleteSession, updateSession } from '../db/actions'
import { addDays, dayKey, duration, fromDayKey, longDate, num } from '../domain/format'
import { mondayOf, volumeOf } from '../domain/stats'
import { CheckRow, Header, NoteField, Stat } from '../ui/bits'
import { ExerciseCard } from '../ui/ExerciseCard'
import { go, useExercises, useSession, useSessions } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { Confirm } from '../ui/Sheet'

export function History() {
  const sessions = useSessions()
  const exercises = useExercises()
  const [offset, setOffset] = useState(0)
  if (!sessions || !exercises) return null

  const today = dayKey(Date.now())
  const base = fromDayKey(today)
  const month = new Date(base.getFullYear(), base.getMonth() + offset, 1, 12)
  const start = mondayOf(dayKey(month.getTime()))
  const inMonth = (key: string) => fromDayKey(key).getMonth() === month.getMonth()
  const cells = Array.from({ length: 42 }, (_, i) => addDays(start, i))
  while (cells.length > 28 && !cells.slice(-7).some(inMonth)) cells.splice(-7)

  const finished = sessions.filter((s) => s.status === 'terminée')
  const byDay = new Map(finished.map((s) => [dayKey(s.startedAt), s]))
  const list = finished.filter((s) => { const d = new Date(s.startedAt); return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear() }).reverse()

  return (
    <>
      <Header title="Historique" />
      <section className="card px-2">
        <div className="mb-1 flex items-center">
          <button className="btn w-12 px-0" aria-label="Mois précédent" onClick={() => setOffset(offset - 1)}><Icon name="back" /></button>
          <h2 className="flex-1 text-center font-bold first-letter:uppercase">{month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</h2>
          <button className="btn w-12 px-0" aria-label="Mois suivant" disabled={offset >= 0} onClick={() => setOffset(offset + 1)}><Icon name="next" /></button>
        </div>
        <div className="grid grid-cols-7 gap-0.5 text-center">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => <span key={i} className="text-xs font-semibold text-ink-2" aria-hidden="true">{d}</span>)}
          {cells.map((key) => {
            const s = byDay.get(key)
            const day = fromDayKey(key).getDate()
            if (!inMonth(key)) return <span key={key} />
            return s
              ? <button key={key} className="digits flex min-h-12 flex-col items-center justify-center rounded-xl bg-accent leading-tight font-bold text-on-accent" onClick={() => go(`/historique/${s.id}`)} aria-label={`Séance ${s.type} du ${longDate(s.startedAt)}`}>{day}<span className="text-xs font-semibold">{s.type}</span></button>
              : <span key={key} className={`digits flex min-h-12 items-center justify-center rounded-xl ${key === today ? 'border-2 border-ink font-bold' : 'text-ink-2'}`}>{day}</span>
          })}
        </div>
      </section>
      <div className="mt-2 grid gap-2">
        {list.length === 0 && <p className="card py-8 text-center text-ink-2">Aucune séance ce mois-ci.</p>}
        {list.map((s) => (
          <button key={s.id} className="card flex items-center gap-3 py-3 text-left" onClick={() => go(`/historique/${s.id}`)}>
            <span className="wide flex size-12 items-center justify-center rounded-xl bg-soft text-xl">{s.type}</span>
            <span className="flex-1"><span className="block font-semibold first-letter:uppercase">{longDate(s.startedAt)}</span>
              <span className="digits block text-sm text-ink-2">Semaine {s.week}, {duration((s.endedAt ?? s.startedAt) - s.startedAt)}, {num(volumeOf(s, exercises), 0)} kg</span></span>
            <span className="text-ink-2"><Icon name="next" size={20} /></span>
          </button>
        ))}
      </div>
    </>
  )
}

export function SessionDetail({ id }: { id: number }) {
  const session = useSession(id)
  const exercises = useExercises()
  const [open, setOpen] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)
  if (session === null) return <Header title="Séance introuvable" onBack={() => go('/historique', true)} />
  if (!session || !exercises) return null
  return (
    <div className="pt-[env(safe-area-inset-top)] pb-8">
      <Header title={`Séance ${session.type}`} onBack={() => go('/historique')} />
      <p className="mb-2 px-1 text-ink-2"><span className="inline-block first-letter:uppercase">{longDate(session.startedAt)}</span>, semaine {session.week}. Touche un exercice pour le corriger ; les prochaines charges en tiennent compte.</p>
      <div className="grid gap-2">
        <div className="grid grid-cols-2 gap-2">
          <Stat label="Durée" value={duration((session.endedAt ?? session.startedAt) - session.startedAt)} />
          <Stat label="Volume" value={num(volumeOf(session, exercises), 0)} unit="kg" />
        </div>
        {session.exercises.map((e) => {
          const ex = exercises.get(e.exerciseId)
          return ex && <ExerciseCard key={e.id} log={e} exercise={ex} exercises={exercises} week={session.week} live={false} open={open === e.id} onToggleOpen={() => setOpen(open === e.id ? null : e.id!)} />
        })}
        <CheckRow checked={session.warmupDone} onChange={(v) => updateSession(id, { warmupDone: v })} title="Échauffement" text="Vélo ou rameur et séries légères" />
        <CheckRow checked={session.cardioDone} onChange={(v) => updateSession(id, { cardioDone: v })} title="Cardio final" text="Marche inclinée ou vélo" />
        <NoteField value={session.note} label="Note de séance" onSave={(v) => updateSession(id, { note: v })} />
        <button className="btn text-ink-2" onClick={() => setDeleting(true)}>Supprimer cette séance</button>
      </div>
      {deleting && <Confirm title="Supprimer cette séance ?" text="Ses séries et ses notes seront effacées définitivement. Si c'est la dernière du programme, elle sera à refaire." action="Supprimer la séance"
        onConfirm={async () => { await deleteSession(id); go('/historique', true) }} onClose={() => setDeleting(false)} />}
    </div>
  )
}
