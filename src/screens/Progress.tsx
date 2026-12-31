import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db'
import { kcalTrend } from '../domain/foods'
import { dayKey, fromDayKey, kg, num, shortDate } from '../domain/format'
import { TEMPLATES } from '../domain/program'
import { movingAverage, progressOf, regularity } from '../domain/stats'
import { Header } from '../ui/bits'
import { LineChart, WeekBars } from '../ui/Charts'
import { useExercises, useSessions } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { Sheet } from '../ui/Sheet'

export function Progress() {
  const sessions = useSessions()
  const exercises = useExercises()
  const daily = useLiveQuery(() => db.daily.toArray())
  const foodLog = useLiveQuery(() => db.foodLog.toArray())
  const [picked, setPicked] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  if (!sessions || !exercises?.size || !daily || !foodLog) return null

  const finished = sessions.filter((s) => s.status === 'terminée')
  const program = [...TEMPLATES.A, ...TEMPLATES.B].map((t) => t.exerciseId)
  const used = new Set(finished.flatMap((s) => s.exercises.map((e) => e.exerciseId)))
  const options = [...program, ...[...used].filter((id) => !program.includes(id))]
  const id = picked ?? options.find((o) => progressOf(o, sessions).length > 0) ?? options[0]
  const ex = exercises.get(id)!
  const points = progressOf(id, sessions)
  const weights = movingAverage(daily).slice(-90)
  const kcals = kcalTrend(foodLog, dayKey(Date.now())).slice(-90)
  const weeks = regularity(sessions, Date.now()).map((w) => ({ ...w, label: shortDate(fromDayKey(w.monday).getTime()) }))
  const month = weeks.slice(-4).reduce((t, w) => t + w.count, 0)

  return (
    <>
      <Header title="Progrès" />
      <section className="card">
        <button className="btn-line mb-3 w-full justify-between" onClick={() => setChoosing(true)}>{ex.name}<Icon name="down" size={20} /></button>
        {points.length === 0
          ? <p className="py-8 text-center text-ink-2">La courbe apparaîtra après ta première séance avec cet exercice.</p>
          : ex.weighted
            ? <LineChart key={id} unit="kg" label={`Progression sur ${ex.name}`} dates={points.map((p) => p.date)} series={[
              { name: 'charge', color: 'accent', mark: 'line', values: points.map((p) => p.weight) },
              { name: '1RM estimé', color: 'ink', mark: 'line', values: points.map((p) => p.e1rm) },
            ]} />
            : <LineChart key={id} unit={ex.unit === 's' ? 's' : 'reps'} label={`Progression sur ${ex.name}`} dates={points.map((p) => p.date)} series={[
              { name: ex.unit === 's' ? 'durée max' : 'reps max', color: 'accent', mark: 'line', values: points.map((p) => p.reps) },
            ]} />}
      </section>

      <section className="card mt-2">
        <h2 className="mb-2 font-bold">Poids du corps</h2>
        {weights.length === 0
          ? <p className="py-8 text-center text-ink-2">Note ton poids dans Journal pour voir la tendance.</p>
          : <>
            <p className="mb-2"><span className="wide text-3xl">{num(weights.at(-1)!.avg, 1)}</span> <span className="text-ink-2">kg en moyenne sur 7 jours{weights.length > 1 && `, ${signed(weights.at(-1)!.avg - weights[0].avg)} depuis le ${shortDate(fromDayKey(weights[0].date).getTime())}`}</span></p>
            <LineChart unit="kg" label="Poids du corps et moyenne sur 7 jours" dates={weights.map((w) => fromDayKey(w.date).getTime())} series={[
              { name: 'moyenne 7 j', color: 'accent', mark: 'line', values: weights.map((w) => w.avg) },
              { name: 'pesée', color: 'ink', mark: 'dots', values: weights.map((w) => w.weight) },
            ]} />
          </>}
      </section>

      <section className="card mt-2">
        <h2 className="mb-2 font-bold">Calories</h2>
        {kcals.length === 0
          ? <p className="py-8 text-center text-ink-2">La courbe apparaîtra dès demain si tu notes ce que tu manges dans Journal.</p>
          : <>
            <p className="mb-2"><span className="wide text-3xl">{num(Math.round(kcals.at(-1)!.avg))}</span> <span className="text-ink-2">kcal en moyenne sur 7 jours, jours notés seulement</span></p>
            <LineChart unit="kcal" digits={0} label="Calories par jour et moyenne sur 7 jours" dates={kcals.map((k) => fromDayKey(k.date).getTime())} series={[
              { name: 'moyenne 7 j', color: 'accent', mark: 'line', values: kcals.map((k) => k.avg) },
              { name: 'jour', color: 'ink', mark: 'dots', values: kcals.map((k) => k.kcal) },
            ]} />
          </>}
      </section>

      <section className="card mt-2">
        <h2 className="font-bold">Régularité</h2>
        <p className="mb-2 text-ink-2">{finished.length} {finished.length > 1 ? 'séances' : 'séance'} au total{month > 0 && `, dont ${month} ces 4 dernières semaines`}</p>
        <WeekBars data={weeks} />
      </section>

      {choosing && (
        <Sheet title="Choisir un exercice" onClose={() => setChoosing(false)}>
          <div className="grid gap-2">
            {options.map((o) => {
              const last = progressOf(o, sessions).at(-1)
              return (
                <button key={o} className={`btn min-h-13 justify-between text-left ${o === id ? 'bg-soft' : 'bg-bg'}`} onClick={() => { setPicked(o); setChoosing(false) }}>
                  {exercises.get(o)?.name}<span className="digits font-normal text-ink-2">{last && exercises.get(o)?.weighted ? kg(last.weight) : ''}</span>
                </button>
              )
            })}
          </div>
        </Sheet>
      )}
    </>
  )
}

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${num(Math.abs(n), 1)} kg`
