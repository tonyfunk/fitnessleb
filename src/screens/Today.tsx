import { useRef, useState, type ReactNode } from 'react'
import { newCycle, planSession, startSession, upcoming, updateSettings } from '../db/actions'
import { duration, range, shortDate } from '../domain/format'
import { suggestionText } from '../domain/guide'
import { phaseLabel, SESSIONS_PER_WEEK, targetRir, TOTAL_WEEKS } from '../domain/program'
import type { SessionType } from '../domain/types'
import { Up } from '../ui/bits'
import { askPersistence, unlockAudio, useNow, useStatusBar } from '../ui/device'
import { go, useExercises, useSessions, useSettings } from '../ui/hooks'
import { Icon } from '../ui/icons'
import { Disc, Wordmark } from '../ui/Logo'
import { SketchSheet, Thumb } from '../ui/Sketch'
import { useSwipe } from '../ui/useSwipe'

const TYPES: SessionType[] = ['A', 'B', 'C']

export function Today() {
  const sessions = useSessions()
  const exercises = useExercises()
  const settings = useSettings()
  const now = useNow(30_000)
  const [busy, setBusy] = useState(false)
  const [shown, setShown] = useState<string | null>(null)
  // Choix provisoire : rien n'est enregistré tant qu'on n'a pas démarré.
  const [picked, setPicked] = useState<SessionType | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const at = useRef(0)
  const swipe = useSwipe((dir) => setPicked(TYPES[at.current + dir]), (dir) => at.current + dir in TYPES)
  useStatusBar('--brand')
  if (!sessions || !exercises?.size || !settings) return null

  const running = sessions.find((s) => s.status === 'en cours')
  const next = upcoming(sessions, settings.cycle)
  const finishedCount = sessions.filter((s) => s.status === 'terminée').length
  const type = running?.type ?? picked ?? next.type
  at.current = TYPES.indexOf(type)
  const pick = (t: SessionType) => {
    root.current?.style.setProperty('--from', `${Math.sign(TYPES.indexOf(t) - at.current) * 60}px`)
    setPicked(t)
  }
  const start = async () => {
    setBusy(true)
    unlockAudio()
    void askPersistence()
    try { go(`/seance/${await startSession(Date.now(), type)}`) } finally { setBusy(false) }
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

  const week = running?.week ?? next.week
  const number = running?.number ?? next.number
  const doneSets = running?.exercises.flatMap((e) => e.sets).filter((s) => s.done).length ?? 0
  const plan = running ? [] : planSession(number, type, sessions, exercises, now)
  const cover = running
    ? (running.exercises.find((e) => e.status === 'prévu' && e.sets.some((s) => !s.done)) ?? running.exercises[0])?.exerciseId
    : plan[type === 'C' ? 1 : 0].exercise.id

  return (
    <div ref={root} className="-mx-2 touch-pan-y overflow-x-clip px-2" {...(running ? {} : swipe)}>
      <Hero slide={type} done={Math.floor((number - 1) / SESSIONS_PER_WEEK)} title={<>Séance <span className="block">{type}</span></>} cover={cover} tabs={!running && <Tabs value={type} planned={next.type} onPick={pick} />}>
        <p className={`mt-3 max-w-[46%] leading-snug font-semibold ${running ? 'pb-14' : 'min-h-21'}`}>
          {!running && <span className="block">{type === next.type ? 'Prévue' : type === 'C' ? 'Express, 30 min' : `À la place de ${next.type}`}</span>}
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
      <ul key={type} className="swipe mt-1 divide-y divide-line px-3">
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
          : <button className="btn-main wide min-h-18 text-xl" onClick={start} disabled={busy}>{type === next.type ? 'Démarrer' : `Démarrer la séance ${type}`}</button>}
      </div>
      {shown && <SketchSheet ex={exercises.get(shown)!} week={week} onClose={() => setShown(null)} />}
    </div>
  )
}

/** Choix de la séance, à défaut de glisser. Un point marque celle qui est prévue. */
function Tabs({ value, planned, onPick }: { value: SessionType; planned: SessionType; onPick: (t: SessionType) => void }) {
  return (
    <div className="relative mt-2 mb-4 flex w-fit rounded-2xl bg-brand-3" role="group" aria-label="Choisir la séance">
      {TYPES.map((t) => (
        <button key={t} aria-pressed={t === value} aria-label={`Séance ${t}${t === 'C' ? ' express' : ''}${t === planned ? ', prévue' : ''}`} onClick={() => onPick(t)}
          className={`wide relative flex size-12 items-center justify-center rounded-2xl text-lg ${t === value ? 'bg-on-brand text-brand' : ''}`}>
          {t}{t === planned && <span className="absolute bottom-1.5 size-1 rounded-full bg-current" />}
        </button>
      ))}
    </div>
  )
}

/** Bandeau : le disque de fond se remplit d'une part par semaine finie. */
function Hero({ done, title, cover, slide, tabs, children }: { slide?: string; tabs?: ReactNode; done: number; title: ReactNode; cover?: string; children: ReactNode }) {
  return (
    <div className="hero">
      <Disc size={480} done={done} fill="var(--brand-3)" rest="var(--brand-2)" className="absolute top-2 -right-52" />
      <div className="relative">
        <div className="flex min-h-14 items-center justify-between pt-1">
          <Wordmark />
          <button className="btn -mr-3 w-12 rounded-full bg-brand px-0" aria-label="Réglages" onClick={() => go('/reglages')}><Icon name="settings" /></button>
        </div>
        <div key={slide} className={slide ? 'swipe' : ''}>
          <h1 className="wide mt-2 text-[clamp(40px,14.5vw,60px)] leading-[0.92]">{title}</h1>
          {children}
        </div>
        {tabs}
        {cover && <div key={`${slide}-c`} className="swipe pointer-events-none absolute -right-1 bottom-4"><span className="plate size-[clamp(120px,41vw,164px)]"><Thumb id={cover} className="size-[82%]" /></span></div>}
      </div>
    </div>
  )
}
